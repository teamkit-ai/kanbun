import { readFileSync } from "node:fs";
import { join } from "node:path";

import { config } from "./config.ts";
import { getDb } from "./db/index.ts";
import type { StatsRow } from "./db/schema.ts";
import { FLAT_STEPS, TOTAL_STEPS } from "./domain/phases.ts";
import { deriveProgress } from "./domain/progress.ts";
import type { Racer, RunStatus, Stats, Snapshot } from "./domain/types.ts";

const CARD_RE = new RegExp(config.cardRegex, "i");

function cardLabel(userMessage: string): string {
  const match = userMessage.match(CARD_RE);
  return match ? match[0].toUpperCase() : userMessage.slice(0, 12).toUpperCase();
}

function agentLabel(index: number): string {
  return `Agent ${String(index + 1).padStart(2, "0")}`;
}

type Reconciled = { status: RunStatus; reconciledAt: string | null };

/**
 * Per-run sidecar written by reconcile-pr-state workflow node OR
 * scripts/reconcile-archon-runs.sh. Source of truth for "did the PR actually
 * land" — overrides Archon's own run status when an upstream node crashed
 * after the PR was already merged (e.g. telemetry-jq crash on clean runs).
 *
 * Also carries `reconciledAt`, used as an effective completion timestamp
 * when the DB's `completed_at` is null (common for reconciled-merged runs
 * whose workflow crashed before `workflow_completed` fired).
 */
function readReconciled(runId: string): Reconciled | null {
  try {
    const raw = readFileSync(
      join(config.archonRunsDir, runId, "final-status.json"),
      "utf8",
    );
    const parsed = JSON.parse(raw) as { status?: string; reconciledAt?: string };
    const reconciledAt = typeof parsed.reconciledAt === "string" ? parsed.reconciledAt : null;
    if (parsed.status === "merged") return { status: "completed", reconciledAt };
    if (parsed.status === "closed") return { status: "cancelled", reconciledAt };
  } catch {
    // sidecar absent — fall through to DB status
  }
  return null;
}

export function buildSnapshot(): Snapshot {
  const { q } = getDb();

  // Stats pass — cache reconciliation so the racer pass doesn't re-read sidecars.
  const statsRows = q.listRunsForStats.all(config.workflowPrefix);
  const reconMap = new Map<string, Reconciled | null>();
  for (const row of statsRows) reconMap.set(row.id, readReconciled(row.id));
  const stats = tallyStats(statsRows, reconMap);

  // Racer pass — only the top N runs land on the board.
  const runs = q.listRuns.all(config.workflowPrefix, config.runLimit);
  const racers: Racer[] = runs.map((run, i) => {
    const events = q.listEvents.all(run.id);
    const recon = reconMap.has(run.id) ? reconMap.get(run.id) : readReconciled(run.id);
    const status = (recon?.status ?? run.status) as RunStatus;
    const { step, sub } = deriveProgress(events, status);
    const flat = FLAT_STEPS[Math.min(step, TOTAL_STEPS - 1)]!;

    return {
      runId: run.id,
      agent: agentLabel(i),
      card: cardLabel(run.user_message),
      step,
      sub,
      status,
      phaseIdx: flat.phaseIdx,
      currentStepName: flat.label,
      workflowName: run.workflow_name,
      startedAt: run.started_at,
    };
  });

  return { racers, stats };
}

function tallyStats(
  rows: StatsRow[],
  reconMap: Map<string, Reconciled | null>,
): Stats {
  const todayStart = getTodayStartSqlite();

  let running = 0;
  let pending = 0;
  let completed = 0;
  let shippedToday = 0;
  let totalCycleMs = 0;
  let cycleCount = 0;

  for (const row of rows) {
    const recon = reconMap.get(row.id) ?? null;
    const status = (recon?.status ?? row.status) as RunStatus;

    if (status === "running") running++;
    else if (status === "pending") pending++;
    else if (status === "completed") {
      completed++;

      // Effective completion timestamp, in preference order:
      //   1. Archon's completed_at (full workflow ran to workflow_completed)
      //   2. sidecar's reconciledAt (PR merged but workflow crashed)
      //   3. started_at (safe lower bound — same-day runs still count)
      const doneAt = row.completed_at ?? recon?.reconciledAt ?? row.started_at;
      if (doneAt && toSqliteFormat(doneAt) >= todayStart) shippedToday++;

      if (row.started_at) {
        const endIso = row.completed_at ?? recon?.reconciledAt;
        if (endIso) {
          const delta = parseIsoMs(endIso) - parseIsoMs(row.started_at);
          if (delta > 0) { totalCycleMs += delta; cycleCount++; }
        }
      }
    }
  }

  const total = rows.length;

  return {
    active: running,
    queued: pending,
    shippedToday,
    avgCycleMs: cycleCount > 0 ? totalCycleMs / cycleCount : null,
    successRate: total > 0 ? completed / total : null,
  };
}

/** Accept both "2026-04-19 15:33:35" and "2026-04-19T15:33:35Z" → ms since epoch. */
function parseIsoMs(s: string): number {
  return Date.parse(s.includes("T") ? s : s.replace(" ", "T") + "Z");
}

/** Normalize an ISO-ish timestamp to SQLite's "YYYY-MM-DD HH:MM:SS" for lex compare. */
function toSqliteFormat(s: string): string {
  if (s.includes(" ")) return s; // already SQLite-shaped
  return s.replace("T", " ").replace(/\.\d+Z?$|Z$/, "");
}

/** Midnight UTC today, in SQLite's "YYYY-MM-DD HH:MM:SS" format. */
function getTodayStartSqlite(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d} 00:00:00`;
}
