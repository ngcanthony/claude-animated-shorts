import type { ReelEventType, ReelStatus } from "./types";

export function formatUsd(n: number | null | undefined): string {
  return `$${(n ?? 0).toFixed(2)}`;
}

export function statusLabel(s: ReelStatus): string {
  return { queued: "Waiting to start", running: "Working", done: "Ready", failed: "Failed" }[s] ?? s;
}

export const EVENT_LABELS: Record<ReelEventType, string> = {
  status: "Status",
  phase: "Step",
  say: "Claude",
  tool: "Action",
  cost: "Cost",
  error: "Problem",
  done: "Finished",
};

export function timeAgo(ts: number, now: number): string {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return new Date(ts).toLocaleDateString();
}

export function clockTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
