import index from "../public/index.html";
import { config } from "./config.ts";
import { closeDb, getDb } from "./db/index.ts";
import { handleClaude } from "./routes/claude.ts";
import { handleConfig } from "./routes/config.ts";
import { handleJira } from "./routes/jira.ts";
import { handleSession } from "./routes/session.ts";
import { handleSnapshot } from "./routes/snapshot.ts";
import { handleStream } from "./routes/stream.ts";

// Eagerly open the DB so we fail fast if the path is wrong.
getDb();

const server = Bun.serve({
  port: config.port,
  development: process.env.NODE_ENV !== "production",
  routes: {
    "/": index,
    "/api/config": () => handleConfig(),
    "/api/snapshot": () => handleSnapshot(),
    "/api/stream": (req) => handleStream(req),
    "/api/jira/:card": (req) => handleJira(req),
    "/api/session/:run": (req) => handleSession(req),
    "/api/session/:run/stream": (req) => handleSession(req),
    "/api/claude/:run": (req) => handleClaude(req),
    "/api/claude/:run/stream": (req) => handleClaude(req),
  },
  fetch() {
    return new Response("not found", { status: 404 });
  },
  error(err) {
    console.error("[kanbun] request error:", err);
    return new Response("internal error", { status: 500 });
  },
});

console.log(`kanbun → http://localhost:${server.port}`);
console.log(`  archon db: ${config.dbPath}`);
console.log(`  jira env:  ${config.jiraEnvFile ?? "(not configured)"}`);
console.log(`  poll: ${config.pollMs}ms · limit: ${config.runLimit} runs`);

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => {
    console.log(`\n[kanbun] ${sig} — shutting down`);
    server.stop();
    closeDb();
    process.exit(0);
  });
}
