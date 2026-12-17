import "server-only";
import { FieldValue, type DocumentData } from "@google-cloud/firestore";
import { db, signedUrl, startWorker } from "./gcp";
import type { Reel, ReelEvent, Run, VersionMedia } from "./types";
import { capUsdFromEnv, newReelId, newRunId, reviseBlocker, slugify, titleFromPrompt } from "./validate";

const reels = () => db().collection("reels");

function asReel(id: string, data: DocumentData | undefined): Reel | null {
  if (!data) return null;
  return {
    id,
    title: data.title ?? "",
    ownerEmail: data.ownerEmail ?? "",
    createdAt: data.createdAt ?? 0,
    updatedAt: data.updatedAt ?? 0,
    status: data.status ?? "queued",
    phase: data.phase ?? null,
    capUsd: data.capUsd ?? 25,
    spentUsd: data.spentUsd ?? 0,
    spent: data.spent ?? { claude: 0, external: 0 },
    sessionId: data.sessionId ?? null,
    activeRunId: data.activeRunId ?? null,
    runs: data.runs ?? [],
    versions: data.versions ?? [],
    script: data.script ?? null,
    caption: data.caption ?? null,
  };
}

export async function listReels(limit = 200): Promise<Reel[]> {
  const snap = await reels().orderBy("createdAt", "desc").limit(limit).get();
  return snap.docs
    .map((d) => asReel(d.id, d.data()))
    .filter((r): r is Reel => r !== null)
    .map((r) => ({
      ...r,
      runs: r.runs.map((run) => (run.prompt.length > 300 ? { ...run, prompt: run.prompt.slice(0, 300) + "…" } : run)),
    }));
}

export async function getReel(id: string): Promise<Reel | null> {
  const doc = await reels().doc(id).get();
  return doc.exists ? asReel(doc.id, doc.data()) : null;
}

export async function getEvents(id: string, after: number): Promise<ReelEvent[]> {
  const snap = await reels().doc(id).collection("events").where("ts", ">", after).orderBy("ts", "asc").limit(500).get();
  return snap.docs.map((d) => {
    const e = d.data();
    return { ts: e.ts, runId: e.runId, type: e.type, text: e.text } as ReelEvent;
  });
}

export async function mediaFor(reel: Reel): Promise<Record<string, VersionMedia>> {
  const base = slugify(reel.title || reel.id);
  const entries = await Promise.all(
    reel.versions.map(async (v) => {
      const m: VersionMedia = {
        video: v.video ? await signedUrl(v.video) : null,
        uploadVideo: v.uploadVideo ? await signedUrl(v.uploadVideo) : null,
        cover: v.cover ? await signedUrl(v.cover) : null,
        uploadVideoDownload: v.uploadVideo ? await signedUrl(v.uploadVideo, `${base}-v${v.n}.mp4`) : null,
        coverDownload: v.cover ? await signedUrl(v.cover, `${base}-v${v.n}-cover.jpg`) : null,
      };
      return [String(v.n), m] as const;
    }),
  );
  return Object.fromEntries(entries);
}

/** Cover of the latest version that has one, as a signed URL (for list thumbnails). */
export async function latestCoverUrl(reel: Reel): Promise<string | null> {
  const v = [...reel.versions].reverse().find((x) => x.cover);
  return v?.cover ? signedUrl(v.cover) : null;
}

function newRun(kind: Run["kind"], prompt: string, by: string, now: number): Run {
  return {
    id: newRunId(),
    kind,
    prompt,
    by,
    status: "queued",
    createdAt: now,
    startedAt: null,
    endedAt: null,
    costUsd: null,
    execution: null,
    error: null,
  };
}

/** Start the worker; record the execution name, or mark the run failed and free the reel. */
async function launch(reelId: string, runId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const execution = await startWorker(reelId, runId);
    await patchRun(reelId, runId, (run) => ({ ...run, execution }), {});
    return { ok: true };
  } catch (err) {
    const error = `Could not start the worker: ${err instanceof Error ? err.message : String(err)}`.slice(0, 600);
    const now = Date.now();
    await patchRun(
      reelId,
      runId,
      (run) => ({ ...run, status: "failed", error, endedAt: now }),
      { clearActive: true, status: "failed" },
    );
    await reels().doc(reelId).collection("events").add({ ts: now, runId, type: "error", text: error });
    return { ok: false, error };
  }
}

/** Read-modify-write one run inside a transaction (the worker may be updating the reel concurrently). */
async function patchRun(
  reelId: string,
  runId: string,
  fn: (run: Run) => Run,
  opts: { clearActive?: boolean; status?: Reel["status"] },
) {
  const ref = reels().doc(reelId);
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const reel = asReel(reelId, snap.data());
    if (!reel) return;
    const runs = reel.runs.map((r) => (r.id === runId ? fn(r) : r));
    const update: Record<string, unknown> = { runs, updatedAt: Date.now() };
    if (opts.clearActive && reel.activeRunId === runId) {
      update.activeRunId = null;
      if (opts.status) update.status = opts.status;
    }
    tx.update(ref, update);
  });
}

export async function createReel(prompt: string, by: string): Promise<{ id: string; startError?: string }> {
  const now = Date.now();
  const id = newReelId();
  const run = newRun("create", prompt, by, now);
  const reel: Reel = {
    id,
    title: titleFromPrompt(prompt),
    ownerEmail: by,
    createdAt: now,
    updatedAt: now,
    status: "queued",
    phase: null,
    capUsd: capUsdFromEnv(process.env.REEL_CAP_USD),
    spentUsd: 0,
    spent: { claude: 0, external: 0 },
    sessionId: null,
    activeRunId: run.id,
    runs: [run],
    versions: [],
    script: null,
    caption: null,
  };
  const ref = reels().doc(id);
  await db().runTransaction(async (tx) => {
    tx.create(ref, reel);
  });
  const started = await launch(id, run.id);
  return started.ok ? { id } : { id, startError: started.error };
}

export type ReviseResult =
  | { ok: true; runId: string; startError?: string }
  | { ok: false; code: 404 | 409 | 402; error: string };

export async function reviseReel(id: string, prompt: string, by: string): Promise<ReviseResult> {
  const ref = reels().doc(id);
  const result = await db().runTransaction(async (tx): Promise<ReviseResult> => {
    const reel = asReel(id, (await tx.get(ref)).data());
    if (!reel) return { ok: false, code: 404, error: "Reel not found." };
    const blocker = reviseBlocker(reel);
    if (blocker) return { ok: false, code: blocker.code, error: blocker.reason };
    const now = Date.now();
    const run = newRun("revise", prompt, by, now);
    tx.update(ref, {
      runs: FieldValue.arrayUnion(run),
      activeRunId: run.id,
      status: "queued",
      phase: null,
      updatedAt: now,
    });
    return { ok: true, runId: run.id };
  });
  if (!result.ok) return result;
  const started = await launch(id, result.runId);
  return started.ok ? result : { ...result, startError: started.error };
}
