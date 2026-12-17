import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { query } from "@anthropic-ai/claude-agent-sdk";
import type { QueryFn } from "./agent.js";
import { FirestoreGcsStore } from "./gcpStore.js";
import { LocalStore } from "./localStore.js";
import { mockQuery } from "./mockAgent.js";
import type { Store } from "./store.js";
import { log, runWorker, type WorkerConfig, type WorkerResult } from "./worker.js";

/**
 * Env (DESIGN.md §8): REEL_ID, RUN_ID, GCP_PROJECT, GCS_BUCKET, ANTHROPIC_API_KEY, GEMINI_API_KEY, CLAUDE_MODEL.
 * For dry runs and tests: STORE=local + LOCAL_STORE_DIR, MOCK_AGENT=1, APP_ROOT (default /app), WORK_ROOT
 * (default /work), EVENT_INTERVAL_MS (default 1500), RUN_DEADLINE_MIN (default 225).
 */
export function configFromEnv(env: NodeJS.ProcessEnv): WorkerConfig {
  const need = (k: string) => {
    const v = env[k];
    if (!v) throw new Error(`missing env ${k}`);
    return v;
  };
  return {
    reelId: need("REEL_ID"),
    runId: need("RUN_ID"),
    appRoot: env.APP_ROOT || "/app",
    workRoot: env.WORK_ROOT || "/work",
    home: env.HOME || os.homedir(),
    gcpProject: env.GCP_PROJECT || "",
    model: env.CLAUDE_MODEL || "claude-opus-5-5",
    execution: env.CLOUD_RUN_EXECUTION || null,
    eventIntervalMs: Number(env.EVENT_INTERVAL_MS || 1500),
    liveSpendMs: Number(env.LIVE_SPEND_MS || 20000),
    deadlineMs: Number(env.RUN_DEADLINE_MIN || 225) * 60_000,
    env,
  };
}

export function storeFromEnv(env: NodeJS.ProcessEnv): Store {
  if (env.STORE === "local") return new LocalStore(path.resolve(env.LOCAL_STORE_DIR || "./.local-store"));
  if (!env.GCP_PROJECT || !env.GCS_BUCKET) throw new Error("missing env GCP_PROJECT / GCS_BUCKET");
  return new FirestoreGcsStore(env.GCP_PROJECT, env.GCS_BUCKET);
}

export function queryFromEnv(env: NodeJS.ProcessEnv): QueryFn {
  return env.MOCK_AGENT === "1" ? mockQuery : (params) => query(params);
}

export async function main(env: NodeJS.ProcessEnv = process.env, store?: Store): Promise<WorkerResult> {
  const cfg = configFromEnv(env);
  return runWorker(cfg, store ?? storeFromEnv(env), queryFromEnv(env));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main()
    .then((r) => process.exit(r === "failed" ? 1 : 0))
    .catch((e) => {
      // Reaches here only when the reel/run could not be loaded or the final update failed.
      log("ERROR", "worker crashed", { error: e instanceof Error ? e.message : String(e) });
      process.exit(2);
    });
}
