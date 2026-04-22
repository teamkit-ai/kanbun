import { useEffect, useState } from "react";
import type { ClaudeEvent } from "../lib/types.ts";

type State = {
  events: ClaudeEvent[];
  connected: boolean;
  missing: boolean;
  path: string | null;
};

const MAX_EVENTS = 2000;

export function useClaudeStream(runId: string | null): State {
  const [events, setEvents] = useState<ClaudeEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const [missing, setMissing] = useState(false);
  const [path, setPath] = useState<string | null>(null);

  useEffect(() => {
    if (!runId) {
      setEvents([]);
      setConnected(false);
      setMissing(false);
      setPath(null);
      return;
    }

    setMissing(false);
    setEvents([]);
    const source = new EventSource(`/api/claude/${runId}/stream`);

    const append = (batch: ClaudeEvent[]) => {
      if (!batch.length) return;
      setEvents((prev) => {
        const next = prev.concat(batch);
        return next.length > MAX_EVENTS ? next.slice(next.length - MAX_EVENTS) : next;
      });
    };

    source.addEventListener("backlog", (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data) as {
          events: ClaudeEvent[];
          path: string;
        };
        setEvents(parsed.events);
        setPath(parsed.path);
      } catch (err) {
        console.error("[kanbun] bad claude backlog", err);
      }
    });

    source.addEventListener("events", (ev) => {
      try { append(JSON.parse((ev as MessageEvent).data) as ClaudeEvent[]); }
      catch (err) { console.error("[kanbun] bad claude events", err); }
    });

    source.onopen = () => setConnected(true);
    source.onerror = () => {
      setConnected(false);
      // If the server returned 404 (no project dir), EventSource will fail.
      // Check sync via a one-shot request so the UI can explain why.
      fetch(`/api/claude/${runId}`)
        .then((r) => { if (r.status === 404) setMissing(true); })
        .catch(() => {});
    };

    return () => { source.close(); setConnected(false); };
  }, [runId]);

  return { events, connected, missing, path };
}
