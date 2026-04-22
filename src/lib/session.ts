import { config } from "../config.ts";
import { getDb } from "../db/index.ts";

export type SessionEvent = {
  eventType: string;
  stepName: string | null;
  data: unknown;
  createdAt: string;
};

type Row = {
  event_type: string;
  step_name: string | null;
  data: string;
  created_at: string;
};

const RUN_ID_RE = /^[a-f0-9]{32}$/;

export function isValidRunId(id: string): boolean {
  return RUN_ID_RE.test(id);
}

/** Fetch the latest N events for a run, chronological. */
export function listSessionEvents(runId: string): SessionEvent[] {
  const { db } = getDb();
  const rows = db
    .query<Row, [string, number]>(
      `SELECT event_type, step_name, data, created_at
       FROM remote_agent_workflow_events
       WHERE workflow_run_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
    )
    .all(runId, config.sessionEventsLimit);

  return rows.reverse().map(toEvent);
}

/** Fetch events newer than `sinceIso` (exclusive), chronological. */
export function listSessionEventsSince(runId: string, sinceIso: string): SessionEvent[] {
  const { db } = getDb();
  const rows = db
    .query<Row, [string, string]>(
      `SELECT event_type, step_name, data, created_at
       FROM remote_agent_workflow_events
       WHERE workflow_run_id = ? AND created_at > ?
       ORDER BY created_at ASC`,
    )
    .all(runId, sinceIso);

  return rows.map(toEvent);
}

function toEvent(row: Row): SessionEvent {
  let data: unknown = {};
  try { data = JSON.parse(row.data); } catch { /* keep {} */ }
  return {
    eventType: row.event_type,
    stepName: row.step_name,
    data,
    createdAt: row.created_at,
  };
}
