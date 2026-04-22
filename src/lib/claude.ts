import { readdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { getDb } from "../db/index.ts";

/**
 * Claude Code flattens a working directory into a project dir name by replacing
 * both `/` and `.` with `-`. Reverse-engineered from observed layout:
 *   /home/user/.archon/worktrees/foo
 *   → -home-user--archon-worktrees-foo
 * (`.archon` becomes `-archon`, and the `/` before it contributes another dash.)
 */
export function worktreeToProjectDir(worktreePath: string): string {
  return worktreePath.replace(/[/.]/g, "-");
}

export type ClaudeEvent =
  | { kind: "user-text"; text: string; time: string; session: string }
  | {
      kind: "user-tool-result";
      toolUseId: string;
      text: string;
      isError: boolean;
      time: string;
      session: string;
    }
  | { kind: "assistant-text"; text: string; time: string; session: string }
  | { kind: "assistant-thinking"; text: string; time: string; session: string }
  | {
      kind: "tool-use";
      name: string;
      input: unknown;
      id: string;
      time: string;
      session: string;
    }
  | { kind: "system"; text: string; time: string; session: string };

type RunRow = { working_path: string | null };

export async function resolveProjectDir(runId: string): Promise<string | null> {
  const { db } = getDb();
  const row = db
    .query<RunRow, [string]>(
      `SELECT working_path FROM remote_agent_workflow_runs WHERE id = ?`,
    )
    .get(runId);

  if (!row?.working_path) return null;

  const projectDir = join(
    homedir(),
    ".claude",
    "projects",
    worktreeToProjectDir(row.working_path),
  );

  try {
    const s = await stat(projectDir);
    return s.isDirectory() ? projectDir : null;
  } catch {
    return null;
  }
}

/** Return the most-recently-modified .jsonl transcript in a project dir. */
export async function latestTranscript(
  projectDir: string,
): Promise<{ path: string; mtimeMs: number } | null> {
  let entries;
  try { entries = await readdir(projectDir); } catch { return null; }

  const jsonl = entries.filter((e) => e.endsWith(".jsonl"));
  if (jsonl.length === 0) return null;

  const stats = await Promise.all(
    jsonl.map(async (name) => {
      const path = join(projectDir, name);
      const s = await stat(path);
      return { path, mtimeMs: s.mtimeMs };
    }),
  );

  stats.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return stats[0] ?? null;
}

/**
 * Read a JSONL file from `fromOffset` bytes to EOF. Returns the parsed events
 * and the new byte offset (useful for tailing: call again with this offset to
 * get only new events since last read).
 */
export async function readTranscript(
  path: string,
  fromOffset = 0,
): Promise<{ events: ClaudeEvent[]; nextOffset: number }> {
  const file = Bun.file(path);
  const size = file.size;
  if (size <= fromOffset) return { events: [], nextOffset: fromOffset };

  // Slice from last-seen byte to current EOF. `file.slice` is lazy in Bun.
  const slice = file.slice(fromOffset, size);
  const chunk = await slice.text();

  // Guard against a torn final line — if the chunk doesn't end with \n, drop
  // the trailing partial and rewind nextOffset so we re-read it next tick.
  let consumed = chunk.length;
  let body = chunk;
  if (!chunk.endsWith("\n")) {
    const lastNl = chunk.lastIndexOf("\n");
    if (lastNl < 0) return { events: [], nextOffset: fromOffset };
    body = chunk.slice(0, lastNl + 1);
    consumed = lastNl + 1;
  }

  const events: ClaudeEvent[] = [];
  for (const line of body.split("\n")) {
    if (!line) continue;
    const parsed = parseLine(line);
    if (parsed) events.push(...parsed);
  }

  return { events, nextOffset: fromOffset + consumed };
}

// ─── parsing ──────────────────────────────────────────────────────────────

type RawLine = {
  type?: string;
  timestamp?: string;
  sessionId?: string;
  message?: unknown;
};

function parseLine(raw: string): ClaudeEvent[] | null {
  let obj: RawLine;
  try { obj = JSON.parse(raw) as RawLine; } catch { return null; }

  const time = typeof obj.timestamp === "string" ? obj.timestamp : "";
  const session = typeof obj.sessionId === "string" ? obj.sessionId : "";

  if (obj.type === "user") return parseUser(obj, time, session);
  if (obj.type === "assistant") return parseAssistant(obj, time, session);

  // queue-operation, last-prompt, etc. — ignore for the viewer.
  return null;
}

function parseUser(
  obj: RawLine,
  time: string,
  session: string,
): ClaudeEvent[] {
  const msg = obj.message as { content?: unknown } | undefined;
  const content = msg?.content;

  if (typeof content === "string") {
    return [{ kind: "user-text", text: content, time, session }];
  }
  if (!Array.isArray(content)) return [];

  const out: ClaudeEvent[] = [];
  for (const block of content) {
    if (!block || typeof block !== "object") continue;
    const b = block as Record<string, unknown>;
    if (b.type === "text" && typeof b.text === "string") {
      out.push({ kind: "user-text", text: b.text, time, session });
    } else if (b.type === "tool_result") {
      out.push({
        kind: "user-tool-result",
        toolUseId: typeof b.tool_use_id === "string" ? b.tool_use_id : "",
        text: extractToolResultText(b.content),
        isError: Boolean(b.is_error),
        time,
        session,
      });
    }
  }
  return out;
}

function parseAssistant(
  obj: RawLine,
  time: string,
  session: string,
): ClaudeEvent[] {
  const msg = obj.message as { content?: unknown } | undefined;
  const content = msg?.content;
  if (!Array.isArray(content)) return [];

  const out: ClaudeEvent[] = [];
  for (const block of content) {
    if (!block || typeof block !== "object") continue;
    const b = block as Record<string, unknown>;
    if (b.type === "text" && typeof b.text === "string") {
      out.push({ kind: "assistant-text", text: b.text, time, session });
    } else if (b.type === "thinking" && typeof b.thinking === "string") {
      out.push({ kind: "assistant-thinking", text: b.thinking, time, session });
    } else if (b.type === "tool_use") {
      out.push({
        kind: "tool-use",
        name: typeof b.name === "string" ? b.name : "tool",
        input: b.input ?? {},
        id: typeof b.id === "string" ? b.id : "",
        time,
        session,
      });
    }
  }
  return out;
}

function extractToolResultText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  const parts: string[] = [];
  for (const block of content) {
    if (!block || typeof block !== "object") continue;
    const b = block as Record<string, unknown>;
    if (typeof b.text === "string") parts.push(b.text);
  }
  return parts.join("\n");
}
