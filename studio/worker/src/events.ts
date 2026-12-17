import type { Store } from "./store.js";
import type { ReelEvent, ReelEventType } from "./types.js";

const MAX_TEXT = 600;

/** Replaces secret values (from env) and anything shaped like an API key or access token. */
export function makeRedactor(env: NodeJS.ProcessEnv): (s: string) => string {
  const secrets = Object.entries(env)
    .filter(([k, v]) => v && v.length >= 8 && /(KEY|SECRET|TOKEN|PASSWORD)/i.test(k))
    .map(([, v]) => v as string)
    .sort((a, b) => b.length - a.length);
  const patterns = [
    /sk-ant-[A-Za-z0-9_\-]{10,}/g, // Anthropic keys
    /AIza[0-9A-Za-z_\-]{20,}/g, // Google API keys
    /ya29\.[0-9A-Za-z_\-.]{20,}/g, // Google OAuth access tokens
    /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  ];
  return (s: string) => {
    let out = s;
    for (const v of secrets) out = out.split(v).join("[redacted]");
    for (const p of patterns) out = out.replace(p, "[redacted]");
    return out;
  };
}

export function clip(s: string, n = MAX_TEXT): string {
  const t = s.trim();
  return t.length <= n ? t : t.slice(0, n - 1) + "…";
}

/**
 * Buffers events and writes them in batches: at most one write per `intervalMs` (default 1.5 s). `flush()` writes
 * what is pending now (used on exit). Write errors are logged and the events kept for the next attempt.
 */
export class EventSink {
  private pending: ReelEvent[] = [];
  private lastWrite = 0;
  private timer: NodeJS.Timeout | null = null;
  private writing: Promise<void> = Promise.resolve();
  private lastTs = 0;

  constructor(
    private store: Store,
    private reelId: string,
    private runId: string,
    private redact: (s: string) => string,
    private intervalMs = 1500,
  ) {}

  emit(type: ReelEventType, text: string) {
    const t = clip(this.redact(text));
    if (!t) return;
    // strictly increasing timestamps so the web's "ts > after" polling never skips or repeats an event
    const ts = Math.max(Date.now(), this.lastTs + 1);
    this.lastTs = ts;
    this.pending.push({ ts, runId: this.runId, type, text: t });
    this.schedule();
  }

  private schedule() {
    if (this.timer) return;
    const wait = Math.max(0, this.lastWrite + this.intervalMs - Date.now());
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.writeNow();
    }, wait);
  }

  private writeNow(): Promise<void> {
    this.writing = this.writing.then(async () => {
      if (!this.pending.length) return;
      const batch = this.pending;
      this.pending = [];
      this.lastWrite = Date.now();
      try {
        await this.store.addEvents(this.reelId, batch);
      } catch (e) {
        console.error(JSON.stringify({ severity: "WARNING", msg: "event write failed", error: String(e) }));
        this.pending = batch.concat(this.pending);
      }
      if (this.pending.length) this.schedule();
    });
    return this.writing;
  }

  /** Write everything pending, respecting the interval unless `force`. */
  async flush(force = true): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (!force) {
      const wait = this.lastWrite + this.intervalMs - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    }
    await this.writeNow();
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    // one retry for a failed final write
    if (this.pending.length) await this.writeNow();
  }
}
