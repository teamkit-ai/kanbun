import type { Database, Statement } from "bun:sqlite";
import type { EventRow, RunRow, StatsRow } from "./schema.ts";

export type Queries = {
  listRuns: Statement<RunRow, [string, number]>;
  listEvents: Statement<EventRow, [string]>;
  listRunsForStats: Statement<StatsRow, [string]>;
};

export function buildQueries(db: Database): Queries {
  return {
    listRuns: db.query(`
      SELECT id, workflow_name, status, user_message,
             started_at, last_activity_at, completed_at, working_path
      FROM remote_agent_workflow_runs
      WHERE workflow_name LIKE ?1 || '%'
      ORDER BY
        CASE status
          WHEN 'running'   THEN 0
          WHEN 'pending'   THEN 1
          ELSE 2
        END,
        last_activity_at DESC
      LIMIT ?2
    `),

    listEvents: db.query(`
      SELECT event_type, step_name, data, created_at
      FROM remote_agent_workflow_events
      WHERE workflow_run_id = ?
      ORDER BY created_at ASC
    `),

    /**
     * All runs in the last 7 days for header/footer stats. We tally in TS so
     * the filesystem sidecar reconciliation (`final-status.json`) is applied
     * uniformly — SQL can't see the sidecars.
     */
    listRunsForStats: db.query(`
      SELECT id, status, started_at, completed_at
      FROM remote_agent_workflow_runs
      WHERE workflow_name LIKE ?1 || '%'
        AND started_at >= datetime('now','-7 days')
    `),
  };
}
