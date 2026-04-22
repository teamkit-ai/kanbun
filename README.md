# kanbun

A live race-board for autonomous coding agents.

Kanban boards weren't built for agentic development. Once you have more than three or four agents running at the same time — especially across different projects — the static "todo / doing / done" model falls apart. Cards pile up under "doing" and you can't tell which agent is actually moving, which one is stuck waiting on CI, which one crashed three steps ago, or how long any of them have been there.

kanbun replaces the kanban board with a **race-board**. Each agent gets its own horizontal lane. The phases of your workflow (plan → implement → PR → review → merge) become columns. Cards race left-to-right through the phases in real time, with a sub-progress bar per phase so you can see whether an agent is 5% or 95% through "implement". Cancelled, failed, and merged runs settle into their final column with the right colour.

Click any card → a drawer slides open with the linked Jira card on one side and a live tail of the agent's Claude Code transcript on the other.

Built with [Bun](https://bun.sh) + React + [Vaul](https://vaul.emilkowal.ski). ~1k lines, no build step, no framework.

> **Pairs with [Archon](https://github.com/coleam00/Archon).** kanbun is just the UI — you need a harness like Archon to actually run the agents and populate the workflow database that kanbun reads from. Any harness that writes to the [schema below](#expected-sqlite-schema) will work, but Archon is what we built it against.

![kanbun race-board](docs/screenshot.png)

## What it does

- Polls a SQLite workflow DB every 1.5s and renders one bar per run.
- Reconciles Archon-style run status against per-run `final-status.json`
  sidecars (see [Sidecar schema](#sidecar-schema)) so a workflow that
  crashed after the PR merged still shows as completed.
- Click a bar → drawer opens with the linked Jira card (left) and a live
  tail of the agent's Claude Code session transcript (right), streamed
  via SSE.

## Why "kanbun"

Kanban + Bun. Also it sounds nice.

## Requirements

- [Bun](https://bun.sh) ≥ 1.1
- A SQLite database with the schema below (kanbun does not write to it —
  bring your own workflow harness)
- Optional: Jira API credentials, if you want the drawer to show card detail

## The harness

kanbun is **just the UI**. It expects another process to populate a SQLite
DB with workflow run + event rows. We use [Archon](https://github.com/coleam00/Archon)
for this — the schema kanbun reads matches what Archon writes out of the
box. Any other harness that can write to the schema below will work too.

### Expected SQLite schema

```sql
CREATE TABLE remote_agent_workflow_runs (
  id              TEXT PRIMARY KEY,        -- 32-char hex run id
  workflow_name   TEXT NOT NULL,
  status          TEXT NOT NULL,           -- 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
  user_message    TEXT NOT NULL,           -- the prompt that started the run
  started_at      TEXT NOT NULL,           -- ISO or 'YYYY-MM-DD HH:MM:SS'
  last_activity_at TEXT NOT NULL,
  completed_at    TEXT,
  working_path    TEXT                     -- abs path to the worktree the agent edits
);

CREATE TABLE remote_agent_workflow_events (
  workflow_run_id TEXT NOT NULL,
  event_type      TEXT NOT NULL,           -- 'node_started' | 'tool_use' | 'workflow_completed' | …
  step_name       TEXT,                    -- maps to a phase in src/domain/phases.ts
  data            TEXT NOT NULL,           -- JSON
  created_at      TEXT NOT NULL
);
```

The phase names that kanbun understands and the order they advance through
the bar are defined in [`src/domain/phases.ts`](src/domain/phases.ts). If
your harness uses different step names, edit that file.

### Sidecar schema

Optional. For each run, kanbun looks for
`$ARCHON_RUNS_DIR/<runId>/final-status.json`:

```json
{
  "status": "merged" | "closed",
  "reconciledAt": "2026-04-22T10:00:00Z"
}
```

If present, it overrides the DB's `status` column. Useful when a workflow
crashes between merging the PR and writing `workflow_completed`.

### Claude Code transcripts

If a run's `working_path` matches the convention Claude Code uses for its
project directories (`/path/to/foo` → `~/.claude/projects/-path-to-foo/*.jsonl`),
kanbun will tail the most recent transcript in the session drawer.

## Quick start

```bash
git clone https://github.com/teamkit-ai/kanbun ~/kanbun
cd ~/kanbun
bun install
cp .env.example .env.local   # edit if your DB lives somewhere non-default
bun run dev
open http://localhost:5177
```

## Set it up with Claude Code

Open Claude Code in any directory and paste this prompt — it'll handle the
clone, env wiring, and first launch:

> Set up kanbun (live race-board UI for autonomous coding agents) on this
> machine:
>
> 1. Clone https://github.com/teamkit-ai/kanbun into `~/kanbun`.
> 2. Verify [Bun](https://bun.sh) is installed; install it if not.
> 3. Run `bun install` in the cloned directory.
> 4. Find my workflow database — check `~/.archon/archon.db` first (Archon's
>    default). If it doesn't exist, ask me where the SQLite DB lives or point
>    me at https://github.com/coleam00/Archon to set Archon up first.
> 5. Copy `.env.example` to `.env.local` and set `ARCHON_DB` if the DB isn't
>    at the default path. Ask me whether I want to set up the optional Jira
>    pane (`JIRA_URL` / `JIRA_EMAIL` / `JIRA_API_TOKEN`) — skip if I say no.
> 6. Start it with `bun run dev` in the background and tell me the URL
>    (defaults to http://localhost:5177).

## Configuration

All via environment variables (see [`.env.example`](.env.example) for the
full list and defaults):

| Var                    | Default                          | Notes                                       |
| ---------------------- | -------------------------------- | ------------------------------------------- |
| `ARCHON_DB`            | `~/.archon/archon.db`            | Path to the SQLite workflow DB              |
| `ARCHON_RUNS_DIR`      | `~/.archon/artifacts/runs`       | Per-run sidecar dir (see above)             |
| `WORKFLOW_PREFIX`      | _(empty)_                        | Only show runs whose name starts with this  |
| `CARD_REGEX`           | `[A-Z][A-Z0-9]+-\d+`             | Pulls a card label from `user_message`      |
| `PORT`                 | `5177`                           |                                             |
| `POLL_MS`              | `1500`                           | DB poll cadence                             |
| `RUN_LIMIT`            | `12`                             | Max bars on the board                       |
| `SESSION_EVENTS_LIMIT` | `200`                            | Initial event window for the session pane   |
| `JIRA_URL` / `JIRA_EMAIL` / `JIRA_API_TOKEN` | — | Direct Jira creds (or…)            |
| `JIRA_ENV_FILE`        | _(unset)_                        | Path to a dotenv file with the three above  |

If no Jira creds are present, the Jira pane is hidden entirely and the
drawer shows just the Claude Code session at full width.

## Layout

```
src/
  server.ts            ── Bun.serve entry, route table
  config.ts            ── env var loading
  snapshot.ts          ── DB → Snapshot transform (board state)
  db/                  ── SQLite handle + prepared queries
  domain/              ── pure phase / progress logic
  routes/              ── one file per HTTP route
  lib/                 ── jira, claude transcript reader, session events
public/
  index.html           ── shell
  app/                 ── React app, hooks, components, css
```

## License

MIT — see [LICENSE](LICENSE).
