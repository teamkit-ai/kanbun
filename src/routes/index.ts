import { handleClaude } from "./claude.ts";
import { handleConfig } from "./config.ts";
import { handleJira } from "./jira.ts";
import { handleSession } from "./session.ts";
import { handleSnapshot } from "./snapshot.ts";
import { handleStream } from "./stream.ts";

export function route(req: Request): Response | Promise<Response> {
  const url = new URL(req.url);
  const p = url.pathname;

  if (p === "/api/config") return handleConfig();
  if (p === "/api/snapshot") return handleSnapshot();
  if (p === "/api/stream") return handleStream(req);
  if (p.startsWith("/api/jira/")) return handleJira(req);
  if (p.startsWith("/api/session/")) return handleSession(req);
  if (p.startsWith("/api/claude/")) return handleClaude(req);

  return new Response("not found", { status: 404 });
}
