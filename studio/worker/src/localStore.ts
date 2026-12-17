import fs from "node:fs";
import path from "node:path";
import type { Store } from "./store.js";
import type { Reel, ReelEvent } from "./types.js";

/**
 * File-backed Store for tests and local dry runs (env STORE=local, LOCAL_STORE_DIR=<dir>).
 *   <dir>/reels/<id>.json           reel documents
 *   <dir>/events/<id>.jsonl         events, one JSON per line
 *   <dir>/bucket/<objectPath>       "GCS" objects
 * Records the time of every event write in `eventWrites` so tests can check batching.
 */
export class LocalStore implements Store {
  eventWrites: { at: number; count: number }[] = [];
  private queue: Promise<unknown> = Promise.resolve();

  constructor(public dir: string) {
    fs.mkdirSync(path.join(dir, "reels"), { recursive: true });
    fs.mkdirSync(path.join(dir, "events"), { recursive: true });
    fs.mkdirSync(path.join(dir, "bucket"), { recursive: true });
  }

  private reelPath(id: string) {
    return path.join(this.dir, "reels", `${id}.json`);
  }

  putReel(reel: Reel) {
    fs.writeFileSync(this.reelPath(reel.id), JSON.stringify(reel, null, 2));
  }

  readEvents(id: string): ReelEvent[] {
    const p = path.join(this.dir, "events", `${id}.jsonl`);
    if (!fs.existsSync(p)) return [];
    return fs.readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as ReelEvent);
  }

  objectPath(objectPath: string) {
    return path.join(this.dir, "bucket", objectPath);
  }

  async getReel(reelId: string): Promise<Reel | null> {
    const p = this.reelPath(reelId);
    return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as Reel) : null;
  }

  mutateReel(reelId: string, fn: (reel: Reel) => Partial<Reel>): Promise<Reel> {
    // serialize like a transaction would
    const next = this.queue.then(async () => {
      const reel = await this.getReel(reelId);
      if (!reel) throw new Error(`reel ${reelId} not found`);
      const updated = { ...reel, ...fn(reel) };
      this.putReel(updated);
      return updated;
    });
    this.queue = next.catch(() => undefined);
    return next;
  }

  async addEvents(reelId: string, events: ReelEvent[]): Promise<void> {
    this.eventWrites.push({ at: Date.now(), count: events.length });
    fs.appendFileSync(
      path.join(this.dir, "events", `${reelId}.jsonl`),
      events.map((e) => JSON.stringify(e) + "\n").join(""),
    );
  }

  async upload(localPath: string, objectPath: string): Promise<void> {
    const dest = this.objectPath(objectPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(localPath, dest);
  }

  async download(objectPath: string, localPath: string): Promise<boolean> {
    const src = this.objectPath(objectPath);
    if (!fs.existsSync(src)) return false;
    fs.mkdirSync(path.dirname(localPath), { recursive: true });
    fs.copyFileSync(src, localPath);
    return true;
  }
}
