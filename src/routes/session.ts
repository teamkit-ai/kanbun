import { config } from "../config.ts";
import {
  isValidRunId,
  listSessionEvents,
  listSessionEventsSince,
} from "../lib/session.ts";

export function handleSession(req: Request): Response {
  const url = new URL(req.url);
  const segs = url.pathname.split("/").filter(Boolean);
  const isStream = segs[segs.length - 1] === "stream";
  const runId = isStream ? (segs[segs.length - 2] ?? "") : (segs[segs.length - 1] ?? "");

  if (!isValidRunId(runId)) {
    return Response.json({ error: "invalid run id" }, { status: 400 });
  }

  return isStream
    ? streamEvents(req, runId)
    : Response.json({ events: listSessionEvents(runId) });
}

function streamEvents(req: Request, runId: string): Response {
  const enc = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let timer: ReturnType<typeof setInterval> | null = null;
      let closed = false;
      let lastSeen = new Date(0).toISOString();

      const send = (evName: string, data: unknown) => {
        if (closed) return;
        controller.enqueue(
          enc.encode(`event: ${evName}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      };

      // First frame: backlog.
      const backlog = listSessionEvents(runId);
      if (backlog.length) {
        lastSeen = backlog[backlog.length - 1]!.createdAt;
        send("backlog", backlog);
      } else {
        send("backlog", []);
      }

      const tick = () => {
        if (closed) return;
        try {
          const fresh = listSessionEventsSince(runId, lastSeen);
          if (fresh.length) {
            lastSeen = fresh[fresh.length - 1]!.createdAt;
            send("events", fresh);
          }
        } catch (err) {
          closed = true;
          if (timer) clearInterval(timer);
          controller.error(err);
        }
      };

      req.signal.addEventListener("abort", () => {
        closed = true;
        if (timer) clearInterval(timer);
        try { controller.close(); } catch { /* already closed */ }
      });

      timer = setInterval(tick, config.pollMs);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
