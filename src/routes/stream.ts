import { config } from "../config.ts";
import { buildSnapshot } from "../snapshot.ts";

export function handleStream(req: Request): Response {
  const enc = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let timer: ReturnType<typeof setInterval> | null = null;
      let closed = false;

      const push = () => {
        if (closed) return;
        try {
          const payload = JSON.stringify(buildSnapshot());
          controller.enqueue(enc.encode(`data: ${payload}\n\n`));
        } catch (err) {
          closed = true;
          controller.error(err);
          if (timer) clearInterval(timer);
        }
      };

      req.signal.addEventListener("abort", () => {
        closed = true;
        if (timer) clearInterval(timer);
        try { controller.close(); } catch { /* already closed */ }
      });

      push();
      timer = setInterval(push, config.pollMs);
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
