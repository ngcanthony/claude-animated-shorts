import "server-only";
import { Firestore } from "@google-cloud/firestore";
import { Storage } from "@google-cloud/storage";
import { JobsClient } from "@google-cloud/run";

type Credentials = { client_email: string; private_key: string; project_id?: string };

let creds: Credentials | null = null;
let firestore: Firestore | null = null;
let storage: Storage | null = null;
let jobs: JobsClient | null = null;

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

function credentials(): Credentials {
  if (creds) return creds;
  const json = Buffer.from(requireEnv("GCP_SA_KEY_B64"), "base64").toString("utf8");
  const parsed = JSON.parse(json) as Credentials;
  if (!parsed.client_email || !parsed.private_key) throw new Error("GCP_SA_KEY_B64 is not a service-account key");
  creds = { client_email: parsed.client_email, private_key: parsed.private_key, project_id: parsed.project_id };
  return creds;
}

export function projectId(): string {
  return requireEnv("GCP_PROJECT");
}

export function db(): Firestore {
  if (!firestore) {
    const c = credentials();
    firestore = new Firestore({
      projectId: projectId(),
      credentials: { client_email: c.client_email, private_key: c.private_key },
      ignoreUndefinedProperties: true,
    });
  }
  return firestore;
}

export function bucket() {
  if (!storage) {
    const c = credentials();
    storage = new Storage({
      projectId: projectId(),
      credentials: { client_email: c.client_email, private_key: c.private_key },
    });
  }
  return storage.bucket(requireEnv("GCS_BUCKET"));
}

function jobsClient(): JobsClient {
  if (!jobs) {
    const c = credentials();
    jobs = new JobsClient({
      projectId: projectId(),
      credentials: { client_email: c.client_email, private_key: c.private_key },
    });
  }
  return jobs;
}

const SIGNED_URL_MS = 60 * 60 * 1000;

/** V4 signed read URL (1 h). With `downloadName`, the browser saves the file instead of playing it. */
export async function signedUrl(path: string, downloadName?: string): Promise<string> {
  const [url] = await bucket()
    .file(path)
    .getSignedUrl({
      version: "v4",
      action: "read",
      expires: Date.now() + SIGNED_URL_MS,
      ...(downloadName
        ? { responseDisposition: `attachment; filename="${downloadName.replace(/"/g, "")}"` }
        : {}),
    });
  return url;
}

/** Start one execution of the worker job. Returns the execution name. */
export async function startWorker(reelId: string, runId: string): Promise<string | null> {
  const region = requireEnv("GCP_REGION");
  const job = process.env.WORKER_JOB || "reel-worker";
  const [operation] = await jobsClient().runJob({
    name: `projects/${projectId()}/locations/${region}/jobs/${job}`,
    overrides: {
      containerOverrides: [
        {
          env: [
            { name: "REEL_ID", value: reelId },
            { name: "RUN_ID", value: runId },
          ],
        },
      ],
    },
  });
  const meta = operation.metadata as { name?: string | null } | null | undefined;
  return meta?.name ?? null;
}
