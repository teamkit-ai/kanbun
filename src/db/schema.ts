import type { RunStatus } from "../domain/types.ts";

/** Shape of a row from `remote_agent_workflow_runs`. */
export type RunRow = {
  id: string;
  workflow_name: string;
  status: RunStatus;
  user_message: string;
  started_at: string;
  last_activity_at: string;
  completed_at: string | null;
  working_path: string | null;
};

/** Shape of a row from `remote_agent_workflow_events`. */
export type EventRow = {
  event_type: string;
  step_name: string | null;
  data: string;
  created_at: string;
};

/**
 * Lightweight row used for stats tally. Same schema as RunRow's subset —
 * kept separate so we can widen/narrow each independently if they diverge.
 */
export type StatsRow = {
  id: string;
  status: string;
  started_at: string;
  completed_at: string | null;
};
