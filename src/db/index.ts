import { Database } from "bun:sqlite";
import { config } from "../config.ts";
import { buildQueries, type Queries } from "./queries.ts";

type Handle = {
  db: Database;
  q: Queries;
};

let handle: Handle | null = null;

export function getDb(): Handle {
  if (handle) return handle;

  const db = new Database(config.dbPath, { readonly: true });
  db.exec("PRAGMA journal_mode = WAL;");
  handle = { db, q: buildQueries(db) };
  return handle;
}

export function closeDb(): void {
  if (!handle) return;
  handle.db.close();
  handle = null;
}
