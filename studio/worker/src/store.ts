import type { Reel, ReelEvent } from "./types.js";

/**
 * Everything the worker needs from Firestore and Cloud Storage. Production: FirestoreGcsStore (gcpStore.ts).
 * Tests: LocalStore (localStore.ts), a JSON-file/directory implementation with the same semantics.
 */
export interface Store {
  getReel(reelId: string): Promise<Reel | null>;
  /**
   * Read-modify-write of the reel document in a transaction. `fn` gets the current reel and returns the fields to
   * set (a shallow patch; nested objects such as `spent` and arrays such as `runs` are replaced whole).
   * Returns the reel after the update.
   */
  mutateReel(reelId: string, fn: (reel: Reel) => Partial<Reel>): Promise<Reel>;
  /** Append events to reels/{reelId}/events (one write / batch). */
  addEvents(reelId: string, events: ReelEvent[]): Promise<void>;
  /** Upload a local file to the bucket at `objectPath`. */
  upload(localPath: string, objectPath: string, contentType?: string): Promise<void>;
  /** Download `objectPath` to `localPath`. Returns false when the object does not exist. */
  download(objectPath: string, localPath: string): Promise<boolean>;
}
