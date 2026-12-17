// Data model shared with the website (studio/DESIGN.md §1 and §6). Keep in sync with studio/web.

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

/** /work/out/manifest.json, written by the agent. */
export type Manifest = {
  title?: string | null;
  video?: string | null;
  uploadVideo?: string | null;
  cover?: string | null;
  script?: string | null;
  caption?: string | null;
  notes?: string | null;
};

/** Spend ledger written by templates/scripts/spend.py (§5). */
export type Ledger = {
  total_usd_est: number;
  items: { tool: string; what: string; usd_est: number; ts: number | string }[];
};
