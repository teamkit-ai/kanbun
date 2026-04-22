import { homedir } from "node:os";
import { join } from "node:path";

const DEFAULT_DB = join(homedir(), ".archon", "archon.db");
const DEFAULT_RUNS_DIR = join(homedir(), ".archon", "artifacts", "runs");

export const config = {
  port: Number(process.env.PORT ?? 5177),
  dbPath: process.env.ARCHON_DB ?? DEFAULT_DB,
  pollMs: Number(process.env.POLL_MS ?? 1500),
  runLimit: Number(process.env.RUN_LIMIT ?? 12),
  /**
   * Only workflow runs whose `workflow_name` starts with this prefix are
   * shown. Empty string = show all. Set via `WORKFLOW_PREFIX` env var.
   */
  workflowPrefix: process.env.WORKFLOW_PREFIX ?? "",
  /**
   * Path to a dotenv-style file containing JIRA_URL, JIRA_EMAIL, JIRA_API_TOKEN.
   * Set via `JIRA_ENV_FILE` env var. If unset, the Jira pane is disabled.
   */
  jiraEnvFile: process.env.JIRA_ENV_FILE ?? null,
  sessionEventsLimit: Number(process.env.SESSION_EVENTS_LIMIT ?? 200),
  /**
   * Directory containing per-run artifact subdirs with optional
   * `final-status.json` sidecars. See README for the sidecar schema.
   */
  archonRunsDir: process.env.ARCHON_RUNS_DIR ?? DEFAULT_RUNS_DIR,
  /**
   * Regex used to extract a card label from each run's `user_message`.
   * Default matches any Jira-style key (e.g. `ABC-123`). Override with
   * `CARD_REGEX` env var. Applied case-insensitive.
   */
  cardRegex: process.env.CARD_REGEX ?? "[A-Z][A-Z0-9]+-\\d+",
} as const;

export type Config = typeof config;
