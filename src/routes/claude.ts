import { stat } from "node:fs/promises";
import { config } from "../config.ts";
import { latestTranscript, readTranscript, resolveProjectDir } from "../lib/claude.ts";
import { isValidRunId } from "../lib/session.ts";

/**
 * GET /api/claude/:runId         — full current transcript (JSON).
 * GET /api/claude/:runId/stream  — SSE: backlog then tail live appends.
 */
export async function handleClaude(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const segs = url.pathname.split("/").filter(Boolean);
  const isStream = segs[segs.length - 1] === "stream";
  const runId = isStream ? (segs[segs.length - 2] ?? "") : (segs[segs.length - 1] ?? "");

  if (!isValidRunId(runId)) {
    return Response.json({ error: "invalid run id" }, { status: 400 });
  }

  const projectDir = await resolveProjectDir(runId);
  if (!projectDir) {
    return Response.json(
      { error: "no claude code transcript for this run" },
      { status: 404 },
    );
  }

  return isStream
    ? streamTranscript(req, projectDir)
    : fetchTranscript(projectDir);
}

async function fetchTranscript(projectDir: string): Promise<Response> {
  const latest = await latestTranscript(projectDir);
  if (!latest) return Response.json({ events: [] });
  const { events } = await readTranscript(latest.path);
  return Response.json({ events, path: latest.path });
}

function streamTranscript(req: Request, projectDir: string): Response {
  const enc = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let timer: ReturnType<typeof setInterval> | null = null;
      let closed = false;
      let activePath: string | null = null;
      let offset = 0;

      const send = (event: string, data: unknown) => {
        if (closed) return;
        controller.enqueue(
          enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      };

      const tick = async () => {
        if (closed) return;
        try {
          const latest = await latestTranscript(projectDir);
          if (!latest) { send("events", []); return; }

          // If the active transcript rolled over, re-emit a fresh backlog.
          if (latest.path !== activePath) {
            activePath = latest.path;
            offset = 0;
            const { events, nextOffset } = await readTranscript(latest.path);
            offset = nextOffset;
            send("backlog", { path: latest.path, events });
            return;
          }

          // Same file — check for new bytes.
          const s = await stat(latest.path);
          if (s.size <= offset) return;
          const { events, nextOffset } = await readTranscript(latest.path, offset);
          offset = nextOffset;
          if (events.length) send("events", events);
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

      await tick();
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
