import fs from "node:fs";
import path from "node:path";
import type { Options, SDKResultMessage } from "@anthropic-ai/claude-agent-sdk";
import { newMeter, runAgent, type QueryFn } from "./agent.js";
import { EventSink, makeRedactor } from "./events.js";
import { budgetSplit, readLedgerTotal, startFreshLedger } from "./ledger.js";
import type { Store } from "./store.js";
import type { Manifest, Reel, Run, Version } from "./types.js";
import {
  createTar,
  extractTar,
  installSkill,
  makePaths,
  prepareWorkspace,
  workspaceStateFiles,
  writeGeminiKey,
  type Paths,
} from "./workspace.js";

export type WorkerConfig = {
  reelId: string;
  runId: string;
  appRoot: string; // image root; the repo is <appRoot>/repo
  workRoot: string; // /work
  home: string;
  gcpProject: string;
  model: string;
  execution: string | null; // Cloud Run execution name, if known
  eventIntervalMs: number;
  liveSpendMs: number;
  deadlineMs: number; // stop the agent after this long, leaving time to deliver and save state
  env: NodeJS.ProcessEnv;
};

export type WorkerResult = "done" | "failed" | "skipped";

const round2 = (x: number) => Math.round(x * 100) / 100;
const floor2 = (x: number) => Math.floor(x * 100) / 100;

export function log(severity: "INFO" | "WARNING" | "ERROR", msg: string, extra: Record<string, unknown> = {}) {
  const line = JSON.stringify({ severity, msg, ...extra });
  if (severity === "INFO") console.log(line);
  else console.error(line);
}

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

async function retry<T>(what: string, fn: () => Promise<T>, tries = 4): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      log("WARNING", `${what} failed (attempt ${i + 1})`, { error: errMsg(e) });
      await new Promise((r) => setTimeout(r, 500 * 2 ** i));
    }
  }
  throw last;
}

function updateRun(reel: Reel, runId: string, patch: Partial<Run>): Run[] {
  return reel.runs.map((r) => (r.id === runId ? { ...r, ...patch } : r));
}

/** Where we remember the session's cumulative Claude cost, to turn a resumed session's total into this run's cost. */
function sessionCostFile(p: Paths) {
  return path.join(p.scratch, ".studio", "claude-session.json");
}

/** A manifest path must point at a file inside /work. Relative paths are relative to the repo (the agent's cwd). */
function deliverable(p: Paths, v: string | null | undefined): string | null {
  if (!v || typeof v !== "string") return null;
  const abs = path.resolve(p.repo, v);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return null;
  const real = fs.realpathSync(abs);
  const work = fs.realpathSync(p.work);
  return real.startsWith(work + path.sep) ? real : null;
}

function resultFailure(result: SDKResultMessage | null): string | null {
  if (!result) return "The agent stopped without a result.";
  if (result.subtype === "success" && !result.is_error) return null;
  const reasons: Record<string, string> = {
    error_max_budget_usd: "Claude's budget for this run ran out.",
    error_max_turns: "The agent reached its turn limit.",
    error_during_execution: "The agent hit an error.",
  };
  const errs = "errors" in result && Array.isArray(result.errors) ? result.errors.join("; ") : "";
  return [reasons[result.subtype] ?? `The agent ended with ${result.subtype}.`, errs].filter(Boolean).join(" ");
}

export async function runWorker(cfg: WorkerConfig, store: Store, queryFn: QueryFn): Promise<WorkerResult> {
  const { reelId, runId } = cfg;
  const reel0 = await retry("load reel", () => store.getReel(reelId));
  if (!reel0) throw new Error(`reel ${reelId} not found`);
  const run = reel0.runs.find((r) => r.id === runId);
  if (!run) throw new Error(`run ${runId} not found on reel ${reelId}`);
  if (run.status === "done" || run.status === "failed") {
    log("WARNING", `run ${runId} is already ${run.status}; nothing to do`);
    return "skipped";
  }

  const redact = makeRedactor(cfg.env);
  const sink = new EventSink(store, reelId, runId, redact, cfg.eventIntervalMs);
  const paths = makePaths(cfg.appRoot, cfg.workRoot, cfg.home);
  const ledgerFile = path.join(paths.scratch, "spend.json");

  // §4.1
  const startedAt = Date.now();
  const reel = await retry("mark running", () =>
    store.mutateReel(reelId, (r) => ({
      runs: updateRun(r, runId, { status: "running", startedAt, execution: run.execution ?? cfg.execution }),
      status: "running",
      activeRunId: runId,
      updatedAt: startedAt,
    })),
  );
  sink.emit("status", run.kind === "create" ? "Started making the reel." : "Started on the change request.");
  log("INFO", "run started", { reelId, runId, kind: run.kind });

  const startSpentUsd = Number(reel.spentUsd ?? 0);
  let claudeRun = 0;
  let ledgerActive = false;
  let stateReady = false; // only save state once the workspace holds everything the saved state had
  let failure: string | null = null;
  let version: Version | null = null;
  let manifest: Manifest | null = null;
  let liveTimer: NodeJS.Timeout | null = null;
  let deadline: NodeJS.Timeout | null = null;
  const abort = new AbortController();
  const onTerm = () => {
    sink.emit("error", "The job was asked to stop; wrapping up.");
    abort.abort();
  };
  process.once("SIGTERM", onTerm);

  // background reel updates (phase, session id, live spend), serialized; failures are logged, never fatal
  let bg: Promise<unknown> = Promise.resolve();
  const later = (what: string, fn: (r: Reel) => Partial<Reel>) => {
    bg = bg.then(() => store.mutateReel(reelId, fn)).catch((e) => log("WARNING", `${what} failed`, { error: errMsg(e) }));
  };

  try {
    // §4.4 budget (checked first: a refused run must not touch the saved state)
    const { remaining, spendCap, maxBudgetUsd } = budgetSplit(Number(reel.capUsd ?? 25), startSpentUsd);
    if (remaining < 1) throw new Error("budget used up");
    if (run.kind === "revise" && !reel.sessionId) throw new Error("no session to resume (the first run never started)");

    // §4.2 workspace
    sink.emit("status", "Preparing the workspace.");
    await prepareWorkspace(paths);
    if (run.kind === "revise") {
      const stateDir = path.join(paths.work, ".state");
      fs.mkdirSync(stateDir, { recursive: true });
      const ws = path.join(stateDir, "workspace.tar.gz");
      const cl = path.join(stateDir, "claude.tar.gz");
      if (await retry("download workspace", () => store.download(`reels/${reelId}/state/workspace.tar.gz`, ws))) {
        await extractTar(ws, paths.work);
      } else {
        sink.emit("error", "The saved workspace was not found; starting from the template.");
      }
      if (await retry("download session", () => store.download(`reels/${reelId}/state/claude.tar.gz`, cl))) {
        await extractTar(cl, path.join(paths.home, ".claude"));
      } else {
        sink.emit("error", "The saved session was not found; the agent may not remember the earlier run.");
      }
      fs.rmSync(stateDir, { recursive: true, force: true });
    }
    stateReady = true;
    // a manifest left by an earlier run must not be taken for this run's delivery
    const manifestPath = path.join(paths.out, "manifest.json");
    if (fs.existsSync(manifestPath)) fs.renameSync(manifestPath, path.join(paths.out, `manifest.before-${runId}.json`));
    installSkill(paths.repo);

    // §4.3 secrets
    if (!writeGeminiKey(paths.home, cfg.env.GEMINI_API_KEY)) log("WARNING", "GEMINI_API_KEY is not set");

    // §4.4 ledger
    startFreshLedger(ledgerFile, runId);
    ledgerActive = true;
    liveTimer = setInterval(() => {
      const ext = readLedgerTotal(ledgerFile);
      later("live spend", () => ({ spentUsd: round2(startSpentUsd + ext), updatedAt: Date.now() }));
    }, cfg.liveSpendMs);

    // Claude cost so far in this session (a resumed session's total_cost_usd includes earlier runs)
    let priorSessionTotal = 0;
    if (run.kind === "revise") {
      try {
        const j = JSON.parse(fs.readFileSync(sessionCostFile(paths), "utf8")) as { sessionId: string; totalCostUsd: number };
        priorSessionTotal = j.sessionId === reel.sessionId ? Number(j.totalCostUsd) || 0 : Number(reel.spent?.claude ?? 0);
      } catch {
        priorSessionTotal = Number(reel.spent?.claude ?? 0);
      }
    }

    // §4.5 the agent
    const instructions = fs.readFileSync(path.join(paths.appRepo, "studio", "worker", "agent-instructions.md"), "utf8");
    const prompt =
      run.kind === "create"
        ? `New reel idea from the editor: ${run.prompt}`
        : `Change request from the editor for the current reel: ${run.prompt}`;
    const options: Options = {
      model: cfg.model,
      cwd: paths.repo,
      systemPrompt: { type: "preset", preset: "claude_code", append: instructions },
      settingSources: ["project"],
      permissionMode: "bypassPermissions",
      allowDangerouslySkipPermissions: true,
      disallowedTools: ["AskUserQuestion"],
      maxBudgetUsd: floor2(maxBudgetUsd),
      maxTurns: 400,
      abortController: abort,
      env: {
        ...cfg.env,
        HOME: paths.home,
        SPEND_LEDGER: ledgerFile,
        SPEND_CAP: floor2(spendCap).toFixed(2),
        GCP_PROJECT: cfg.gcpProject,
        TTS_PROJECT: cfg.gcpProject,
        GEMINI_PROJECT: cfg.env.GEMINI_PROJECT ?? cfg.gcpProject,
        DISABLE_AUTOUPDATER: "1",
        CLAUDE_AGENT_SDK_CLIENT_APP: "reel-studio-worker/1.0",
      },
      stderr: (d: string) => process.stderr.write(redact(d)),
      ...(run.kind === "revise" && reel.sessionId ? { resume: reel.sessionId } : {}),
    };
    sink.emit(
      "status",
      `Budget for this run: Claude $${floor2(maxBudgetUsd).toFixed(2)}, tools $${floor2(spendCap).toFixed(2)} ` +
        `(reel $${round2(startSpentUsd).toFixed(2)} of $${Number(reel.capUsd ?? 25).toFixed(2)} spent).`,
    );
    deadline = setTimeout(() => {
      sink.emit("error", "Time limit reached; stopping the agent.");
      abort.abort();
    }, cfg.deadlineMs);

    let result: SDKResultMessage | null = null;
    let agentError: string | null = null;
    const meter = newMeter(); // fallback Claude cost when the run ends without a result message
    try {
      const outcome = await runAgent(queryFn, prompt, options, {
        onSession: (sid) => later("save session", () => ({ sessionId: sid, updatedAt: Date.now() })),
        onPhase: (ph) => {
          sink.emit("phase", ph);
          later("save phase", () => ({ phase: ph, updatedAt: Date.now() }));
        },
        onSay: (t) => sink.emit("say", t),
        onTool: (t) => sink.emit("tool", t),
      }, meter);
      result = outcome.result;
      if (outcome.sessionId) {
        fs.mkdirSync(path.dirname(sessionCostFile(paths)), { recursive: true });
        fs.writeFileSync(
          sessionCostFile(paths),
          JSON.stringify({ sessionId: outcome.sessionId, totalCostUsd: result?.total_cost_usd ?? priorSessionTotal }),
        );
      }
    } catch (e) {
      agentError = abort.signal.aborted ? "The agent was stopped (time limit or shutdown)." : `Agent error: ${errMsg(e)}`;
      log("ERROR", "agent failed", { error: redact(errMsg(e)) });
    }
    if (result) {
      const total = Number(result.total_cost_usd) || 0;
      claudeRun = total >= priorSessionTotal ? total - priorSessionTotal : total;
    } else {
      // no result (crash, abort, time limit): charge the usage estimate so the cap is never undercounted
      claudeRun = round2(meter.usd);
      if (claudeRun > 0) sink.emit("cost", `No final cost from Claude; charged the usage estimate $${claudeRun.toFixed(2)}.`);
    }

    // §4.7 deliverables
    if (fs.existsSync(manifestPath)) {
      try {
        manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as Manifest;
      } catch (e) {
        log("WARNING", "manifest is not valid JSON", { error: errMsg(e) });
      }
    }
    const video = deliverable(paths, manifest?.video);
    if (manifest && video) {
      sink.emit("status", "Uploading the new version.");
      const current = (await store.getReel(reelId)) ?? reel;
      const n = (current.versions?.length ?? 0) + 1;
      const base = `reels/${reelId}/v${n}`;
      await retry("upload video", () => store.upload(video, `${base}/video.mp4`, "video/mp4"));
      const upload = deliverable(paths, manifest.uploadVideo);
      if (upload) await retry("upload copy", () => store.upload(upload, `${base}/upload.mp4`, "video/mp4"));
      const cover = deliverable(paths, manifest.cover);
      if (cover) await retry("upload cover", () => store.upload(cover, `${base}/cover.jpg`, "image/jpeg"));
      version = {
        n,
        runId,
        createdAt: Date.now(),
        video: `${base}/video.mp4`,
        uploadVideo: upload ? `${base}/upload.mp4` : null,
        cover: cover ? `${base}/cover.jpg` : null,
        notes: manifest.notes ? String(manifest.notes).slice(0, 2000) : null,
      };
      if (agentError) sink.emit("error", agentError);
    } else {
      failure =
        agentError ??
        (manifest
          ? `No video was delivered.${manifest.notes ? " " + String(manifest.notes) : ""}`
          : resultFailure(result) ?? "The agent finished without writing /work/out/manifest.json.");
    }
  } catch (e) {
    failure = errMsg(e);
    log("ERROR", "run failed", { error: redact(failure) });
  } finally {
    process.removeListener("SIGTERM", onTerm);
    if (liveTimer) clearInterval(liveTimer);
    if (deadline) clearTimeout(deadline);
  }

  // §4.7 always: state, spend, run/reel status, activeRunId, final event
  const externalRun = ledgerActive ? readLedgerTotal(ledgerFile) : 0;
  if (stateReady) {
    try {
      sink.emit("status", "Saving the workspace.");
      await saveState(paths, store, reelId);
    } catch (e) {
      log("ERROR", "saving state failed", { error: errMsg(e) });
      sink.emit("error", `Saving the workspace failed: ${errMsg(e)}`);
    }
  }
  await bg;

  const ok = !!version && !failure;
  const endedAt = Date.now();
  const runCost = round2(claudeRun + externalRun);
  const final = await retry("finish run", () =>
    store.mutateReel(reelId, (r) => {
      const spent = {
        claude: round2(Number(r.spent?.claude ?? 0) + claudeRun),
        external: round2(Number(r.spent?.external ?? 0) + externalRun),
      };
      const patch: Partial<Reel> = {
        runs: updateRun(r, runId, {
          status: ok ? "done" : "failed",
          endedAt,
          costUsd: runCost,
          error: ok ? null : redact(failure ?? "failed").slice(0, 2000),
        }),
        status: ok ? "done" : "failed",
        phase: null,
        spent,
        spentUsd: round2(spent.claude + spent.external),
        activeRunId: r.activeRunId === runId || r.activeRunId == null ? null : r.activeRunId,
        updatedAt: endedAt,
      };
      if (ok && version) {
        patch.versions = [...(r.versions ?? []).filter((v) => v.runId !== runId), version];
        if (manifest?.script) patch.script = String(manifest.script);
        if (manifest?.caption) patch.caption = String(manifest.caption);
        if (manifest?.title) patch.title = String(manifest.title).slice(0, 80);
      }
      return patch;
    }),
  );

  sink.emit(
    "cost",
    `This run: Claude $${claudeRun.toFixed(2)} + tools $${externalRun.toFixed(2)} = $${runCost.toFixed(2)}. ` +
      `Reel total $${final.spentUsd.toFixed(2)} of $${Number(final.capUsd ?? 25).toFixed(2)}.`,
  );
  if (ok) sink.emit("done", `Version ${version!.n} is ready.${version!.notes ? " " + version!.notes : ""}`);
  else sink.emit("error", `Run failed: ${failure}`);
  await sink.flush(false);
  log("INFO", "run finished", { reelId, runId, ok, claudeRun, externalRun });
  return ok ? "done" : "failed";
}

/** §2: state/workspace.tar.gz (changed repo files + scratch + out) and state/claude.tar.gz (~/.claude/projects). */
export async function saveState(p: Paths, store: Store, reelId: string) {
  const tmp = fs.mkdtempSync(path.join(p.work, ".save-"));
  try {
    const ws = path.join(tmp, "workspace.tar.gz");
    await createTar(p.work, workspaceStateFiles(p), ws);
    await retry("upload workspace", () => store.upload(ws, `reels/${reelId}/state/workspace.tar.gz`, "application/gzip"));
    const claudeDir = path.join(p.home, ".claude");
    if (fs.existsSync(path.join(claudeDir, "projects"))) {
      const cl = path.join(tmp, "claude.tar.gz");
      await createTar(claudeDir, ["projects"], cl);
      await retry("upload session", () => store.upload(cl, `reels/${reelId}/state/claude.tar.gz`, "application/gzip"));
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
