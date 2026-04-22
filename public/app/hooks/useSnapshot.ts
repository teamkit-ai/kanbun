import { useEffect, useState } from "react";
import type { Snapshot } from "../lib/types.ts";

type StreamState = "connecting" | "live" | "reconnecting";

export function useSnapshot(): { snapshot: Snapshot | null; state: StreamState } {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [state, setState] = useState<StreamState>("connecting");

  useEffect(() => {
    let closed = false;
    let source: EventSource | null = null;
    let attempt = 0;

    const open = () => {
      if (closed) return;
      setState("connecting");
      source = new EventSource("/api/stream");

      source.onopen = () => {
        attempt = 0;
        setState("live");
      };

      source.onmessage = (ev) => {
        try { setSnapshot(JSON.parse(ev.data) as Snapshot); }
        catch (err) { console.error("[kanbun] bad snapshot", err); }
      };

      source.onerror = () => {
        setState("reconnecting");
        source?.close();
        attempt = Math.min(attempt + 1, 10);
        setTimeout(open, 500 * attempt);
      };
    };

    open();
    return () => { closed = true; source?.close(); };
  }, []);

  return { snapshot, state };
}
