// Mirrors studio/DESIGN.md §1. Keep in sync with the worker.
export type ReelStatus = "queued" | "running" | "done" | "failed";

export type Run = {
  id: string;
  kind: "create" | "revise";
  prompt: string;
  by: string;
  status: "queued" | "running" | "done" | "failed";
  createdAt: number;
  startedAt: number | null;
  endedAt: number | null;
  costUsd: number | null;
  execution: string | null;
  error: string | null;
};

export type Version = {
  n: number;
  runId: string;
  createdAt: number;
  video: string;
  uploadVideo: string | null;
  cover: string | null;
  notes: string | null;
};

export type Reel = {
  id: string;
  title: string;
  ownerEmail: string;
  createdAt: number;
  updatedAt: number;
  status: ReelStatus;
  phase: string | null;
  capUsd: number;
  spentUsd: number;
  spent: { claude: number; external: number };
  sessionId: string | null;
  activeRunId: string | null;
  runs: Run[];
  versions: Version[];
  script: string | null;
  caption: string | null;
};

export type ReelEventType = "status" | "phase" | "say" | "tool" | "cost" | "error" | "done";

export type ReelEvent = {
  ts: number;
  runId: string;
  type: ReelEventType;
  text: string;
};

/** Signed URLs for one version. `uploadVideoDownload` / `coverDownload` are attachment variants. */
export type VersionMedia = {
  video: string | null;
  uploadVideo: string | null;
  cover: string | null;
  uploadVideoDownload: string | null;
  coverDownload: string | null;
};

export type ReelDetailResponse = {
  reel: Reel;
  events: ReelEvent[];
  media: Record<string, VersionMedia>;
};

export type ReelListItem = Reel & { coverUrl?: string | null };
