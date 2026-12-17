// Pure helpers (no imports) so scripts/sanity.ts can run them directly with Node.

export const PROMPT_MIN = 1;
export const PROMPT_MAX = 4000;

export type PromptCheck = { ok: true; prompt: string } | { ok: false; error: string };

export function validatePrompt(body: unknown): PromptCheck {
  if (!body || typeof body !== "object") return { ok: false, error: "Send JSON like { \"prompt\": \"...\" }." };
  const raw = (body as { prompt?: unknown }).prompt;
  if (typeof raw !== "string") return { ok: false, error: "prompt must be text." };
  const prompt = raw.trim();
  if (prompt.length < PROMPT_MIN) return { ok: false, error: "Please describe what you want." };
  if (prompt.length > PROMPT_MAX) return { ok: false, error: `Please keep it under ${PROMPT_MAX} characters.` };
  return { ok: true, prompt };
}

/** Parse ALLOWED_EMAILS (comma-separated, case-insensitive). */
export function parseAllowList(value: string | undefined): Set<string> {
  return new Set(
    (value ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAllowedEmail(email: string | null | undefined, allowList: string | undefined): boolean {
  if (!email) return false;
  return parseAllowList(allowList).has(email.trim().toLowerCase());
}

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

/** Lowercase alphanumeric id from a CSPRNG (rejection sampling, no modulo bias). */
export function makeId(length: number): string {
  let out = "";
  while (out.length < length) {
    const bytes = new Uint8Array(length * 2);
    globalThis.crypto.getRandomValues(bytes);
    for (const b of bytes) {
      if (b < 252 && out.length < length) out += ALPHABET[b % 36];
    }
  }
  return out;
}

export const newReelId = () => makeId(12);
export const newRunId = () => makeId(10);

export function parseAfter(value: string | null): number {
  if (!value) return 0;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function capUsdFromEnv(value: string | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 25;
}

export function titleFromPrompt(prompt: string): string {
  return prompt.replace(/\s+/g, " ").trim().slice(0, 80);
}

/** Why a change request can't be made right now (null = allowed). Mirrors the revise route. */
export function reviseBlocker(reel: {
  activeRunId: string | null;
  sessionId: string | null;
  spentUsd: number;
  capUsd: number;
}): { code: 409 | 402; reason: string } | null {
  if (reel.activeRunId) return { code: 409, reason: "Claude is still working on this reel. Wait for it to finish." };
  if (!reel.sessionId) return { code: 409, reason: "This reel has no saved session yet, so it can't be changed. Start a new reel instead." };
  if (reel.spentUsd >= reel.capUsd) return { code: 402, reason: "The budget for this reel is used up." };
  return null;
}

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "reel"
  );
}
