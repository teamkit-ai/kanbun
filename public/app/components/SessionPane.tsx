import { useEffect, useMemo, useRef } from "react";
import { useSessionStream } from "../hooks/useSessionStream.ts";
import { formatTime } from "../lib/format.ts";
import type { SessionEvent } from "../lib/types.ts";

type Props = { runId: string };

export function SessionPane({ runId }: Props) {
  const { events, connected } = useSessionStream(runId);
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (nearBottom) el.scrollTop = el.scrollHeight;
  }, [events]);

  const lines = useMemo(() => events.map(formatEvent), [events]);

  return (
    <div className="d-session">
      <div className="d-session-meta">
        <span className={`d-session-dot${connected ? " is-on" : ""}`} />
        {connected ? "live · tailing archon events" : "disconnected"}
        <span className="d-session-count">{events.length} events</span>
      </div>
      <div ref={scrollerRef} className="d-session-log">
        {lines.length === 0 && (
          <div className="k-muted">no events yet for this run</div>
        )}
        {lines.map((line, i) => (
          <div key={i} className={`d-log-line t-${line.kind}`}>
            <span className="d-log-time">{line.time}</span>
            <span className="d-log-tag">{line.tag}</span>
            <span className="d-log-body">{line.body}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

type LogKind = "node" | "tool" | "loop" | "flow";
type Line = { kind: LogKind; time: string; tag: string; body: string };

function formatEvent(ev: SessionEvent): Line {
  const time = formatTime(ev.createdAt);
  const step = ev.stepName ?? "—";
  const data = ev.data as Record<string, unknown>;

  switch (ev.eventType) {
    case "node_started":
      return { kind: "node", time, tag: "▸ node", body: `${step} started` };
    case "node_completed":
      return { kind: "node", time, tag: "✓ node", body: `${step} completed` };
    case "node_failed":
      return { kind: "flow", time, tag: "✗ node", body: `${step} failed` };
    case "node_skipped":
      return {
        kind: "flow", time, tag: "· node",
        body: `${step} skipped${data.reason ? ` (${String(data.reason)})` : ""}`,
      };
    case "loop_iteration_started":
      return { kind: "loop", time, tag: "↻ loop", body: `${step} iter ${String(data.iteration ?? "?")} start` };
    case "loop_iteration_completed":
      return { kind: "loop", time, tag: "↻ loop", body: `${step} iter ${String(data.iteration ?? "?")} done` };
    case "tool_called": {
      const name = String(data.tool_name ?? "tool");
      const input = summarizeToolInput(data.tool_input);
      return { kind: "tool", time, tag: `→ ${name}`, body: input };
    }
    case "tool_completed": {
      const name = String(data.tool_name ?? "tool");
      const dur = Number(data.duration_ms ?? 0);
      return { kind: "tool", time, tag: `← ${name}`, body: `${dur}ms` };
    }
    case "workflow_started":
      return { kind: "flow", time, tag: "★", body: "workflow started" };
    case "workflow_completed":
      return { kind: "flow", time, tag: "★", body: "workflow completed" };
    default:
      return { kind: "flow", time, tag: ev.eventType, body: step };
  }
}

function summarizeToolInput(input: unknown): string {
  if (!input || typeof input !== "object") return "";
  const o = input as Record<string, unknown>;
  if (typeof o.command === "string") return String(o.command).slice(0, 180);
  if (typeof o.file_path === "string") return String(o.file_path);
  if (typeof o.pattern === "string") return `pattern: ${o.pattern}`;
  if (typeof o.description === "string") return o.description;
  try {
    const s = JSON.stringify(o);
    return s.length > 180 ? s.slice(0, 177) + "…" : s;
  } catch {
    return "";
  }
}
