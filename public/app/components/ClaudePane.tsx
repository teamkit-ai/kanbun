import { useEffect, useMemo, useRef, useState } from "react";
import { useClaudeStream } from "../hooks/useClaudeStream.ts";
import { formatTime } from "../lib/format.ts";
import type { ClaudeEvent } from "../lib/types.ts";

type Props = { runId: string };

export function ClaudePane({ runId }: Props) {
  const { events, connected, missing, path } = useClaudeStream(runId);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [stickBottom, setStickBottom] = useState(true);

  // Auto-scroll only if user is already parked near the bottom.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !stickBottom) return;
    el.scrollTop = el.scrollHeight;
  }, [events, stickBottom]);

  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    setStickBottom(nearBottom);
  };

  const sessionLabel = useMemo(() => {
    if (!path) return "waiting for transcript";
    return path.split("/").pop()?.replace(".jsonl", "") ?? path;
  }, [path]);

  if (missing) {
    return (
      <div className="c-missing">
        no Claude Code transcript for this run yet — the agent hasn't written to
        <br />
        <code>~/.claude/projects/&lt;worktree&gt;/</code>
      </div>
    );
  }

  return (
    <div className="c-pane">
      <div className="c-meta">
        <span className={`c-dot${connected ? " is-on" : ""}`} />
        {connected ? "live · tailing transcript" : "connecting"}
        <span className="c-count">
          {events.length} blocks
          {sessionLabel && <> · session {sessionLabel.slice(0, 8)}</>}
        </span>
      </div>
      <div ref={scrollerRef} onScroll={onScroll} className="c-stream">
        {events.length === 0 && (
          <div className="k-muted">no blocks yet for this session</div>
        )}
        {events.map((ev, i) => (
          <Block key={i} ev={ev} />
        ))}
      </div>
    </div>
  );
}

function Block({ ev }: { ev: ClaudeEvent }) {
  const time = formatTime(ev.time);

  switch (ev.kind) {
    case "user-text":
      return (
        <article className="c-block c-user">
          <Gutter symbol="▸" label="user" time={time} />
          <pre className="c-text">{collapseLongPrompt(ev.text)}</pre>
        </article>
      );

    case "user-tool-result":
      return (
        <article className={`c-block c-result${ev.isError ? " is-error" : ""}`}>
          <Gutter symbol="⎿" label={ev.isError ? "tool error" : "tool result"} time={time} />
          <pre className="c-text">{trimResult(ev.text)}</pre>
        </article>
      );

    case "assistant-text":
      return (
        <article className="c-block c-assistant">
          <Gutter symbol="●" label="claude" time={time} />
          <pre className="c-text">{ev.text}</pre>
        </article>
      );

    case "assistant-thinking":
      return (
        <article className="c-block c-thinking">
          <Gutter symbol="◇" label="thinking" time={time} />
          <pre className="c-text">{ev.text}</pre>
        </article>
      );

    case "tool-use":
      return (
        <article className="c-block c-tool">
          <Gutter symbol="⏵" label={ev.name} time={time} accent />
          <pre className="c-text">{formatToolInput(ev.input)}</pre>
        </article>
      );

    default:
      return null;
  }
}

function Gutter({
  symbol, label, time, accent,
}: {
  symbol: string; label: string; time: string; accent?: boolean;
}) {
  return (
    <header className="c-head">
      <div className="c-sym-row">
        <span className="c-sym">{symbol}</span>
        <span className={`c-label${accent ? " is-accent" : ""}`}>{label}</span>
      </div>
      <span className="c-time">{time}</span>
    </header>
  );
}

// ─── helpers ──────────────────────────────────────────────────────────────

const PROMPT_CAP = 1200;

function collapseLongPrompt(text: string): string {
  if (text.length <= PROMPT_CAP) return text;
  const cut = text.slice(0, PROMPT_CAP);
  return `${cut}\n… [${text.length - PROMPT_CAP} more chars]`;
}

const RESULT_CAP = 2400;

function trimResult(text: string): string {
  if (text.length <= RESULT_CAP) return text;
  const head = text.slice(0, RESULT_CAP - 200);
  const tail = text.slice(-200);
  return `${head}\n… [${text.length - RESULT_CAP} chars elided]\n${tail}`;
}

function formatToolInput(input: unknown): string {
  if (!input || typeof input !== "object") return "";
  const o = input as Record<string, unknown>;

  // Special-case the common Claude Code tool shapes for readability.
  if (typeof o.command === "string") {
    const desc = typeof o.description === "string" ? o.description : null;
    return desc ? `$ ${o.command}\n  // ${desc}` : `$ ${o.command}`;
  }
  if (typeof o.file_path === "string") {
    const range = typeof o.offset === "number" || typeof o.limit === "number"
      ? `  (${o.offset ?? 0}..${(o.offset as number ?? 0) + (o.limit as number ?? 0)})`
      : "";
    return `${o.file_path}${range}`;
  }
  if (typeof o.pattern === "string") {
    const extras: string[] = [];
    if (typeof o.path === "string") extras.push(`in ${o.path}`);
    if (typeof o.glob === "string") extras.push(`glob ${o.glob}`);
    if (typeof o.type === "string") extras.push(`type ${o.type}`);
    return `/${o.pattern}/${extras.length ? `  (${extras.join(", ")})` : ""}`;
  }
  if (typeof o.new_string === "string" && typeof o.old_string === "string") {
    return `edit ${o.file_path ?? ""}\n- ${truncate(String(o.old_string), 200)}\n+ ${truncate(String(o.new_string), 200)}`;
  }
  try {
    const s = JSON.stringify(o, null, 2);
    return s.length > 1500 ? s.slice(0, 1500) + "\n…" : s;
  } catch {
    return "";
  }
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n)}…` : s;
}
