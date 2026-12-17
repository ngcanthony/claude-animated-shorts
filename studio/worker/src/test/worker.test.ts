// Dry run of the whole worker flow: local Store, mock agent (MOCK_AGENT=1), temp dirs instead of /app and /work.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { main } from "../main.js";
import { LocalStore } from "../localStore.js";
import { withSkillFrontmatter } from "../workspace.js";
import { budgetSplit } from "../ledger.js";
import type { Reel, Run } from "../types.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const workerDir = path.resolve(here, "..", ".."); // studio/worker
const root = fs.mkdtempSync(path.join(os.tmpdir(), "reel-worker-test-"));
const appRoot = path.join(root, "app");
const workRoot = path.join(root, "work");
const home = path.join(root, "home");
const store = new LocalStore(path.join(root, "store"));
const GEMINI = "AIzaFAKEgeminiKEY0123456789abcdef";
const ANTHROPIC = "sk-ant-api03-FAKEFAKEFAKEFAKE";
const REEL = "abcdefghijkl";

function writeOld(p: string, content: string) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
  const t = new Date("2024-01-01T00:00:00Z");
  fs.utimesSync(p, t, t);
}

// fake image: /app/repo
const repo = path.join(appRoot, "repo");
writeOld(path.join(repo, "SKILL.md"), "---\nname: painted-fitness-explainer\ndescription: Make reels.\n---\n\n# Skill\nBody\n");
writeOld(path.join(repo, "studio/worker/agent-instructions.md"), fs.readFileSync(path.join(workerDir, "agent-instructions.md"), "utf8"));
writeOld(path.join(repo, "templates/explainer/src/Root.tsx"), "export {};\n");
writeOld(path.join(repo, "templates/explainer/node_modules/pkg/index.js"), "module.exports = 1;\n");
writeOld(path.join(repo, "templates/explainer/out/old.mp4"), "old render");

function env(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  return {
    PATH: process.env.PATH,
    REEL_ID: REEL,
    STORE: "local",
    MOCK_AGENT: "1",
    MOCK_AGENT_DELAY_MS: "300",
    APP_ROOT: appRoot,
    WORK_ROOT: workRoot,
    HOME: home,
    GCP_PROJECT: "test-project",
    GEMINI_API_KEY: GEMINI,
    ANTHROPIC_API_KEY: ANTHROPIC,
    EVENT_INTERVAL_MS: "1500",
    LIVE_SPEND_MS: "500",
    ...extra,
  };
}

/** A fresh container: no /work, no ~/.claude. */
function freshContainer() {
  fs.rmSync(workRoot, { recursive: true, force: true });
  fs.rmSync(home, { recursive: true, force: true });
  fs.mkdirSync(home, { recursive: true });
}

function newRun(id: string, kind: Run["kind"], prompt: string): Run {
  return { id, kind, prompt, by: "ed@example.com", status: "queued", createdAt: Date.now(), startedAt: null, endedAt: null, costUsd: null, execution: "exec-" + id, error: null };
}

/** What the website does when starting a run. */
async function queueRun(run: Run) {
  await store.mutateReel(REEL, (r) => ({ runs: [...r.runs, run], activeRunId: run.id, status: "queued" }));
}

function tarList(objectPath: string): string[] {
  return execFileSync("tar", ["-tzf", store.objectPath(objectPath)], { encoding: "utf8" }).split("\n").filter(Boolean);
}

const runOf = (r: Reel, id: string) => r.runs.find((x) => x.id === id)!;

test("skill frontmatter and budget split", () => {
  assert.match(withSkillFrontmatter("---\nname: x\ndescription: d\n---\nbody"), /^---\nname: fitness-shorts\ndescription: d\n---\nbody$/);
  assert.match(withSkillFrontmatter("# no fm"), /^---\nname: fitness-shorts\ndescription: .+\n---\n\n# no fm$/);
  const b = budgetSplit(25, 0);
  assert.equal(b.spendCap, 8);
  assert.equal(b.maxBudgetUsd, 16.5);
  const c = budgetSplit(25, 20);
  assert.equal(Math.round(c.spendCap * 100) / 100, 1.75);
  assert.equal(Math.round(c.maxBudgetUsd * 100) / 100, 2.75);
});

test("create run: full flow", async () => {
  freshContainer();
  const now = Date.now();
  store.putReel({
    id: REEL, title: "Squats: knees past toes?", ownerEmail: "ed@example.com", createdAt: now, updatedAt: now,
    status: "queued", phase: null, capUsd: 25, spentUsd: 0, spent: { claude: 0, external: 0 }, sessionId: null,
    activeRunId: "run0000001", runs: [newRun("run0000001", "create", "Squats: knees past toes?")], versions: [],
    script: null, caption: null,
  });
  const res = await main(env({ RUN_ID: "run0000001" }), store);
  assert.equal(res, "done");

  const reel = (await store.getReel(REEL))!;
  const run = runOf(reel, "run0000001");
  assert.equal(run.status, "done");
  assert.ok(run.startedAt && run.endedAt);
  assert.equal(run.costUsd, 1.83); // 1.23 claude + 0.60 ledger
  assert.equal(reel.status, "done");
  assert.equal(reel.activeRunId, null);
  assert.ok(reel.sessionId);
  assert.deepEqual(reel.spent, { claude: 1.23, external: 0.6 });
  assert.equal(reel.spentUsd, 1.83);
  assert.equal(reel.title, "Squat school");
  assert.equal(reel.caption, "Knees past toes? Fine.\n#squat");
  assert.equal(reel.versions.length, 1);
  const v = reel.versions[0];
  assert.deepEqual([v.n, v.runId, v.video, v.uploadVideo, v.cover], [1, "run0000001", `reels/${REEL}/v1/video.mp4`, `reels/${REEL}/v1/upload.mp4`, `reels/${REEL}/v1/cover.jpg`]);
  for (const p of [v.video, v.uploadVideo!, v.cover!]) assert.ok(fs.existsSync(store.objectPath(p)), p);

  // workspace setup
  const skill = fs.readFileSync(path.join(workRoot, "repo/.claude/skills/fitness-shorts/SKILL.md"), "utf8");
  assert.match(skill, /^---\nname: fitness-shorts\n/);
  const keyFile = path.join(home, ".config/gemini/api_key");
  assert.equal(fs.readFileSync(keyFile, "utf8").trim(), GEMINI);
  assert.equal(fs.statSync(keyFile).mode & 0o777, 0o600);

  // events
  const events = store.readEvents(REEL);
  const types = new Set(events.map((e) => e.type));
  for (const t of ["status", "phase", "say", "tool", "cost", "done"]) assert.ok(types.has(t as never), `missing ${t} event`);
  assert.deepEqual(events.filter((e) => e.type === "phase").map((e) => e.text), ["Script", "Fact-check", "Narration", "Rendering", "Finishing"]);
  assert.ok(events.some((e) => e.type === "tool" && e.text === "Bash: Render the full video"));
  assert.ok(events.some((e) => e.type === "tool" && e.text === "Write: templates/explainer/src/mockStory.ts"));
  assert.ok(events.some((e) => e.type === "tool" && e.text === "Subagent: Fact-check script"));
  assert.ok(!events.some((e) => e.type === "say" && /PHASE:/.test(e.text)));
  const all = JSON.stringify(events);
  assert.ok(!all.includes(GEMINI) && !all.includes(ANTHROPIC), "a secret leaked into events");
  assert.ok(events.every((e) => e.text.length <= 600 && e.runId === "run0000001"));
  for (let i = 1; i < events.length; i++) assert.ok(events[i].ts > events[i - 1].ts, "ts strictly increasing");
  // batching: at most one write per ~1.5 s
  const w = store.eventWrites;
  assert.ok(w.length >= 2 && w.length < events.length, `writes ${w.length} events ${events.length}`);
  for (let i = 1; i < w.length; i++) assert.ok(w[i].at - w[i - 1].at >= 1400, `writes ${i - 1}/${i} only ${w[i].at - w[i - 1].at} ms apart`);

  // state
  const ws = tarList(`reels/${REEL}/state/workspace.tar.gz`);
  assert.ok(ws.includes("repo/templates/explainer/src/mockStory.ts"));
  assert.ok(ws.includes("repo/templates/explainer/out/silent.mp4"), "last render kept for patch_render");
  assert.ok(!ws.includes("repo/templates/explainer/out/still.png"), "render stills dropped");
  assert.ok(!ws.some((f) => f.includes("node_modules")));
  assert.ok(!ws.includes("repo/templates/explainer/src/Root.tsx"), "unchanged file included");
  assert.ok(!ws.includes("repo/templates/explainer/out/old.mp4"), "unchanged render included");
  assert.ok(ws.includes("scratch/spend.json"));
  assert.ok(ws.includes("scratch/takes/take1.txt"));
  assert.ok(ws.includes("out/manifest.json") && ws.includes("out/video.mp4"));
  const cl = tarList(`reels/${REEL}/state/claude.tar.gz`);
  assert.ok(cl.some((f) => f.startsWith("projects/") && f.endsWith(`${reel.sessionId}.jsonl`)));
});

test("revise run: resumes the session, restores the workspace, charges only this run", async () => {
  freshContainer();
  const before = (await store.getReel(REEL))!;
  await queueRun(newRun("run0000002", "revise", "Make the hook punchier"));
  const res = await main(env({ RUN_ID: "run0000002" }), store);
  assert.equal(res, "done");
  const reel = (await store.getReel(REEL))!;
  assert.equal(reel.sessionId, before.sessionId, "same session resumed");
  assert.equal(runOf(reel, "run0000002").status, "done");
  assert.equal(runOf(reel, "run0000002").costUsd, 1.1); // 0.50 claude (2.23 - 1.73... cumulative delta) + 0.60 ledger
  assert.deepEqual(reel.spent, { claude: 1.73, external: 1.2 });
  assert.equal(reel.versions.length, 2);
  assert.equal(reel.versions[1].video, `reels/${REEL}/v2/video.mp4`);
  assert.equal(fs.readFileSync(store.objectPath(reel.versions[1].video), "utf8"), "video-Change request from the editor for the current reel: Make the hook punchier");
  assert.equal(reel.activeRunId, null);
  // the earlier manifest was moved aside and the earlier ledger archived, not double counted
  assert.ok(fs.existsSync(path.join(workRoot, "out/manifest.before-run0000002.json")));
  assert.ok(fs.existsSync(path.join(workRoot, "scratch/spend.before-run0000002.json")));
  // files from run 1 survive into the next state (restored files count as changed)
  const ws = tarList(`reels/${REEL}/state/workspace.tar.gz`);
  assert.ok(ws.includes("repo/templates/explainer/src/mockStory.ts"));
  assert.ok(ws.includes("scratch/takes/take1.txt"));
});

test("revise run without a video: run failed, reel failed, state still saved", async () => {
  freshContainer();
  const stateBefore = fs.statSync(store.objectPath(`reels/${REEL}/state/workspace.tar.gz`)).mtimeMs;
  await queueRun(newRun("run0000003", "revise", "Add a second exercise"));
  const res = await main(env({ RUN_ID: "run0000003", MOCK_AGENT_SCENARIO: "nomanifest" }), store);
  assert.equal(res, "failed");
  const reel = (await store.getReel(REEL))!;
  const run = runOf(reel, "run0000003");
  assert.equal(run.status, "failed");
  assert.match(run.error ?? "", /budget/i);
  assert.equal(reel.status, "failed");
  assert.equal(reel.activeRunId, null);
  assert.equal(reel.versions.length, 2);
  assert.deepEqual(reel.spent, { claude: 2.13, external: 1.8 });
  assert.ok(fs.statSync(store.objectPath(`reels/${REEL}/state/workspace.tar.gz`)).mtimeMs > stateBefore, "state saved");
  const ev = store.readEvents(REEL).filter((e) => e.runId === "run0000003");
  assert.ok(ev.some((e) => e.type === "error" && /Run failed/.test(e.text)));
});

test("agent crash: run failed with the message", async () => {
  freshContainer();
  await queueRun(newRun("run0000004", "revise", "Change the colour"));
  const res = await main(env({ RUN_ID: "run0000004", MOCK_AGENT_SCENARIO: "throw" }), store);
  assert.equal(res, "failed");
  const reel = (await store.getReel(REEL))!;
  assert.match(runOf(reel, "run0000004").error ?? "", /mock agent crashed/);
  // no result message: the usage estimate is charged ($0.06 for the one message), never $0
  assert.equal(runOf(reel, "run0000004").costUsd, 0.06);
  assert.equal(reel.activeRunId, null);
  assert.equal(reel.status, "failed");
});

test("budget used up: refused before touching the saved state", async () => {
  freshContainer();
  await store.mutateReel(REEL, () => ({ spentUsd: 24.5 }));
  const stateBefore = fs.statSync(store.objectPath(`reels/${REEL}/state/workspace.tar.gz`)).mtimeMs;
  await queueRun(newRun("run0000005", "revise", "One more change"));
  const res = await main(env({ RUN_ID: "run0000005" }), store);
  assert.equal(res, "failed");
  const reel = (await store.getReel(REEL))!;
  assert.equal(runOf(reel, "run0000005").error, "budget used up");
  assert.equal(runOf(reel, "run0000005").costUsd, 0);
  assert.equal(reel.activeRunId, null);
  assert.equal(fs.statSync(store.objectPath(`reels/${REEL}/state/workspace.tar.gz`)).mtimeMs, stateBefore);
  assert.ok(!fs.existsSync(workRoot), "workspace not prepared");
});

test("cleanup", () => {
  fs.rmSync(root, { recursive: true, force: true });
});
