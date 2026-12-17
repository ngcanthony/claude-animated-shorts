import fs from "node:fs";
import path from "node:path";
import type { Ledger } from "./types.js";

/** Total of the spend ledger (§5); 0 when the file is missing or unreadable (e.g. mid-write). */
export function readLedgerTotal(file: string): number {
  try {
    const j = JSON.parse(fs.readFileSync(file, "utf8")) as Ledger;
    const t = Number(j.total_usd_est);
    return Number.isFinite(t) && t > 0 ? t : 0;
  } catch {
    return 0;
  }
}

/**
 * The ledger caps one run (SPEND_CAP is this run's allowance), but /work/scratch is restored on a revision, so the
 * previous run's ledger would be counted again. Move it aside (kept for the record) and start empty.
 */
export function startFreshLedger(file: string, runId: string) {
  if (fs.existsSync(file)) {
    const dir = path.dirname(file);
    fs.renameSync(file, path.join(dir, `spend.before-${runId}.json`));
  }
  fs.rmSync(file + ".lock", { force: true });
  fs.writeFileSync(file, JSON.stringify({ total_usd_est: 0, items: [] }, null, 2));
}

/** §4.4 budget split. */
export function budgetSplit(capUsd: number, spentUsd: number) {
  const remaining = capUsd - spentUsd;
  const spendCap = Math.min(8, 0.35 * remaining);
  const maxBudgetUsd = remaining - spendCap - 0.5;
  return { remaining, spendCap, maxBudgetUsd };
}
