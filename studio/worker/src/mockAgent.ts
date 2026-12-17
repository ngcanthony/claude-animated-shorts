import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Options, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { QueryFn } from "./agent.js";

/**
 * A fake Agent SDK `query()` for dry runs (env MOCK_AGENT=1). Emits SDK-shaped messages (system/init, assistant
 * text with PHASE lines, tool_use blocks, a result) and writes what a real run would leave behind: a story file
 * in the repo, scratch files, a ledger charge, the deliverables and the manifest. No network.
 *
 * Scenarios (env MOCK_AGENT_SCENARIO): ok (default) | nomanifest (no deliverables, error result) | throw.
 * Pacing: env MOCK_AGENT_DELAY_MS between messages (default 250).
 */
export const mockQuery: QueryFn = ({ prompt, options }) => gen(prompt, options);

async function* gen(prompt: string, options: Options): AsyncGenerator<SDKMessage> {
  const env = options.env ?? {};
  const scenario = env.MOCK_AGENT_SCENARIO ?? "ok";
  const delay = Number(env.MOCK_AGENT_DELAY_MS ?? 250);
  const cwd = options.cwd!;
  const work = path.dirname(cwd);
  const sessionId = options.resume ?? randomUUID();
  const sleep = () => new Promise((r) => setTimeout(r, delay));
  const assistant = (content: unknown[]) =>
    ({
      type: "assistant",
      message: {
        id: randomUUID(), role: "assistant", model: options.model, content, stop_reason: null,
        // 100k cache-read + 2k output tokens per message = $0.06 at Opus 5.5 prices (exercises the cost fallback)
        usage: { input_tokens: 0, output_tokens: 2000, cache_creation_input_tokens: 0, cache_read_input_tokens: 100000 },
      },
      parent_tool_use_id: null,
      uuid: randomUUID(),
      session_id: sessionId,
    }) as unknown as SDKMessage;
  const toolUse = (name: string, input: Record<string, unknown>) =>
    assistant([{ type: "tool_use", id: `toolu_${randomUUID().slice(0, 8)}`, name, input }]);

  // The transcript a real session would persist (so state saving has something to tar).
  const projDir = path.join(env.HOME ?? "", ".claude", "projects", cwd.replace(/[^a-zA-Z0-9]/g, "-"));
  fs.mkdirSync(projDir, { recursive: true });
  const transcript = path.join(projDir, `${sessionId}.jsonl`);
  const prior = options.resume ? lastTotal(transcript) : 0;
  fs.appendFileSync(transcript, JSON.stringify({ prompt }) + "\n");

  yield {
    type: "system",
    subtype: "init",
    session_id: sessionId,
    cwd,
    model: options.model,
    tools: ["Bash", "Read", "Write", "Edit", "Task", "Skill"],
    mcp_servers: [],
    apiKeySource: "ANTHROPIC_API_KEY",
    claude_code_version: "mock",
    permissionMode: options.permissionMode,
    uuid: randomUUID(),
  } as unknown as SDKMessage;
  await sleep();

  if (scenario === "throw") {
    yield assistant([{ type: "text", text: "PHASE: Script\nStarting." }]); // spends, then crashes before a result
    throw new Error("mock agent crashed");
  }

  yield assistant([{ type: "text", text: `PHASE: Script\nWriting a 35 s script for: ${prompt.slice(0, 60)}` }]);
  await sleep();
  yield toolUse("Skill", { skill: "fitness-shorts" });
  yield toolUse("Write", { file_path: path.join(cwd, "templates/explainer/src/mockStory.ts"), content: "…" });
  fs.writeFileSync(path.join(cwd, "templates/explainer/src/mockStory.ts"), `export const story = ${JSON.stringify(prompt)};\n`);
  await sleep();
  yield assistant([{ type: "text", text: "PHASE: Fact-check" }]);
  yield toolUse("Task", { description: "Fact-check script", prompt: "Check every claim", subagent_type: "general-purpose" });
  await sleep();
  // a secret must never reach the events
  yield toolUse("Bash", { command: `echo ${env.GEMINI_API_KEY ?? ""}`, description: `Check key ${env.GEMINI_API_KEY ?? ""}` });
  yield assistant([{ type: "text", text: "PHASE: Narration\nNarration takes are in." }]);
  fs.mkdirSync(path.join(work, "scratch", "takes"), { recursive: true });
  fs.writeFileSync(path.join(work, "scratch", "takes", "take1.txt"), "take");
  if (env.SPEND_LEDGER) {
    const l = JSON.parse(fs.readFileSync(env.SPEND_LEDGER, "utf8"));
    l.items.push({ tool: "gemini_tts", what: "take", usd_est: 0.6, ts: Date.now() / 1000 });
    l.total_usd_est = Number((l.total_usd_est + 0.6).toFixed(4));
    fs.writeFileSync(env.SPEND_LEDGER, JSON.stringify(l));
  }
  await sleep();
  yield assistant([{ type: "text", text: "PHASE: Rendering" }]);
  yield toolUse("Bash", { command: "npx remotion render …", description: "Render the full video" });
  fs.mkdirSync(path.join(cwd, "templates/explainer/out"), { recursive: true });
  fs.writeFileSync(path.join(cwd, "templates/explainer/out/silent.mp4"), "silent");
  fs.writeFileSync(path.join(cwd, "templates/explainer/out/still.png"), "png");
  await sleep();

  if (scenario === "nomanifest") {
    yield {
      type: "result",
      subtype: "error_max_budget_usd",
      is_error: true,
      total_cost_usd: prior + 0.4,
      num_turns: 12,
      errors: ["Reached maximum budget"],
      session_id: sessionId,
      uuid: randomUUID(),
    } as unknown as SDKMessage;
    return;
  }

  const out = path.join(work, "out");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "video.mp4"), "video-" + prompt);
  fs.writeFileSync(path.join(out, "upload.mp4"), "upload");
  fs.writeFileSync(path.join(out, "cover.jpg"), "cover");
  fs.writeFileSync(
    path.join(out, "manifest.json"),
    JSON.stringify({
      title: "Squat school",
      video: path.join(out, "video.mp4"),
      uploadVideo: path.join(out, "upload.mp4"),
      cover: path.join(out, "cover.jpg"),
      script: "Your knees can go past your toes.",
      caption: "Knees past toes? Fine.\n#squat",
      notes: "Made a 35 s reel about squat depth.",
    }),
  );
  yield assistant([{ type: "text", text: "PHASE: Finishing\nDone: the reel and cover are in /work/out." }]);
  await sleep();
  fs.appendFileSync(transcript, JSON.stringify({ total: prior + (options.resume ? 0.5 : 1.23) }) + "\n");
  yield {
    type: "result",
    subtype: "success",
    is_error: false,
    result: "Done.",
    // a resumed session's total continues from the transcript's saved total (see SDK docs on total_cost_usd)
    total_cost_usd: prior + (options.resume ? 0.5 : 1.23),
    num_turns: 30,
    session_id: sessionId,
    uuid: randomUUID(),
  } as unknown as SDKMessage;
}

/** The cumulative cost the transcript saved, like a real resumed session (0 when the transcript is missing). */
function lastTotal(transcript: string): number {
  if (!fs.existsSync(transcript)) return 0;
  let t = 0;
  for (const line of fs.readFileSync(transcript, "utf8").split("\n").filter(Boolean)) {
    const j = JSON.parse(line) as { total?: number };
    if (typeof j.total === "number") t = j.total;
  }
  return t;
}
