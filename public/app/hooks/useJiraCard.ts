import { useEffect, useState } from "react";
import type { JiraCard } from "../lib/types.ts";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; card: JiraCard }
  | { status: "error"; message: string };

export function useJiraCard(cardId: string | null): State {
  const [state, setState] = useState<State>({ status: "idle" });

  useEffect(() => {
    if (!cardId) { setState({ status: "idle" }); return; }

    const controller = new AbortController();
    setState({ status: "loading" });

    fetch(`/api/jira/${encodeURIComponent(cardId)}`, { signal: controller.signal })
      .then(async (res) => {
        const body = await res.json() as JiraCard | { error: string };
        if (!res.ok || "error" in body) {
          const message = "error" in body ? body.error : `HTTP ${res.status}`;
          setState({ status: "error", message });
          return;
        }
        setState({ status: "ready", card: body });
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setState({ status: "error", message: String(err) });
      });

    return () => controller.abort();
  }, [cardId]);

  return state;
}
