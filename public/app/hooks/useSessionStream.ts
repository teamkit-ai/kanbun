import { useEffect, useState } from "react";
import type { SessionEvent } from "../lib/types.ts";

type State = { events: SessionEvent[]; connected: boolean };

const MAX_EVENTS = 500;

export function useSessionStream(runId: string | null): State {
  const [events, setEvents] = useState<SessionEvent[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!runId) { setEvents([]); setConnected(false); return; }

    const source = new EventSource(`/api/session/${runId}/stream`);

    const append = (batch: SessionEvent[]) => {
      if (!batch.length) return;
      setEvents((prev) => {
        const next = prev.concat(batch);
        return next.length > MAX_EVENTS ? next.slice(next.length - MAX_EVENTS) : next;
      });
    };

    source.addEventListener("backlog", (ev) => {
      try { setEvents(JSON.parse((ev as MessageEvent).data) as SessionEvent[]); }
      catch (err) { console.error("[kanbun] bad backlog", err); }
    });

    source.addEventListener("events", (ev) => {
      try { append(JSON.parse((ev as MessageEvent).data) as SessionEvent[]); }
      catch (err) { console.error("[kanbun] bad events", err); }
    });

    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);

    return () => { source.close(); setConnected(false); };
  }, [runId]);

  return { events, connected };
}
