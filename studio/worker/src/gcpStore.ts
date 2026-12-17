import { Firestore } from "@google-cloud/firestore";
import { Storage } from "@google-cloud/storage";
import type { Store } from "./store.js";
import type { Reel, ReelEvent } from "./types.js";

/** Firestore (native, default database) + one private GCS bucket, with Application Default Credentials. */
export class FirestoreGcsStore implements Store {
  private db: Firestore;
  private storage: Storage;

  constructor(
    private projectId: string,
    private bucketName: string,
  ) {
    this.db = new Firestore({ projectId, ignoreUndefinedProperties: true });
    this.storage = new Storage({ projectId });
  }

  private ref(reelId: string) {
    return this.db.collection("reels").doc(reelId);
  }

  async getReel(reelId: string): Promise<Reel | null> {
    const snap = await this.ref(reelId).get();
    return snap.exists ? (snap.data() as Reel) : null;
  }

  async mutateReel(reelId: string, fn: (reel: Reel) => Partial<Reel>): Promise<Reel> {
    const ref = this.ref(reelId);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error(`reel ${reelId} not found`);
      const reel = snap.data() as Reel;
      const patch = fn(reel);
      if (Object.keys(patch).length) tx.update(ref, patch as Record<string, unknown>);
      return { ...reel, ...patch };
    });
  }

  async addEvents(reelId: string, events: ReelEvent[]): Promise<void> {
    const col = this.ref(reelId).collection("events");
    for (let i = 0; i < events.length; i += 400) {
      const batch = this.db.batch();
      for (const e of events.slice(i, i + 400)) batch.create(col.doc(), e);
      await batch.commit();
    }
  }

  async upload(localPath: string, objectPath: string, contentType?: string): Promise<void> {
    await this.storage.bucket(this.bucketName).upload(localPath, {
      destination: objectPath,
      resumable: true,
      metadata: contentType ? { contentType } : undefined,
    });
  }

  async download(objectPath: string, localPath: string): Promise<boolean> {
    const file = this.storage.bucket(this.bucketName).file(objectPath);
    const [exists] = await file.exists();
    if (!exists) return false;
    await file.download({ destination: localPath });
    return true;
  }
}
