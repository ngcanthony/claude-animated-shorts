import type { Options, SDKMessage, SDKResultMessage } from "@anthropic-ai/claude-agent-sdk";
import { describeTool, phasesIn, withoutPhases } from "./describe.js";

/** The subset of the SDK's `query()` the worker uses; the mock implements the same signature. */
export type QueryFn = (params: { prompt: string; options: Options }) => AsyncIterable<SDKMessage>;

export type AgentCallbacks = {
  onSession(sessionId: string): void;
  onPhase(phase: string): void;
  onSay(text: string): void;
  onTool(line: string): void;
};

export type AgentOutcome = {
  sessionId: string | null;
  result: SDKResultMessage | null;
};

type Block = { type: string; text?: string; name?: string; input?: Record<string, unknown> };

/** Running Claude cost estimate from per-message usage, for runs that end without a result message (crash, abort).
 *  Opus 5.5 list prices per million tokens: input $4, output $20, cache write $5 (1.25x input), cache read $0.20.
 *  Counted once per API message id (the SDK can emit one assistant message per content block), subagents included. */
export type CostMeter = { usd: number; seen: Set<string> };
export const newMeter = (): CostMeter => ({ usd: 0, seen: new Set() });
type Usage = { input_tokens?: number; output_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number };
const meterAdd = (m: CostMeter, id: string | undefined, u: Usage | undefined) => {
  if (!u || !id || m.seen.has(id)) return;
  m.seen.add(id);
  m.usd += ((u.input_tokens ?? 0) * 4 + (u.output_tokens ?? 0) * 20 + (u.cache_creation_input_tokens ?? 0) * 5 +
    (u.cache_read_input_tokens ?? 0) * 0.2) / 1e6;
};

/** Runs the query and turns its messages into callbacks (§4.6). Returns the last result message, if any. */
export async function runAgent(
  queryFn: QueryFn,
  prompt: string,
  options: Options,
  cb: AgentCallbacks,
  meter: CostMeter = newMeter(),
): Promise<AgentOutcome> {
  let sessionId: string | null = null;
  let result: SDKResultMessage | null = null;
  for await (const msg of queryFn({ prompt, options })) {
    switch (msg.type) {
      case "system":
        if (msg.subtype === "init" && msg.session_id && msg.session_id !== sessionId) {
          sessionId = msg.session_id;
          cb.onSession(sessionId);
        }
        break;
      case "assistant": {
        const topLevel = msg.parent_tool_use_id == null;
        const m = msg.message as unknown as { id?: string; usage?: Usage } | undefined;
        meterAdd(meter, m?.id, m?.usage);
        const content = (msg.message?.content ?? []) as unknown as Block[];
        for (const b of content) {
          if (b.type === "text" && b.text && topLevel) {
            for (const ph of phasesIn(b.text)) cb.onPhase(ph);
            const say = withoutPhases(b.text);
            if (say) cb.onSay(say);
          } else if (b.type === "tool_use" && b.name && topLevel) {
            cb.onTool(describeTool(b.name, b.input, options.cwd ?? ""));
          }
        }
        break;
      }
      case "result":
        result = msg;
        break;
      default:
        break;
    }
  }
  return { sessionId, result };
}
