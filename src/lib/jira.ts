import { file } from "bun";
import { config } from "../config.ts";

const CARD_RE = /^[A-Z][A-Z0-9]+-\d+$/;

export function isValidCardId(raw: string): boolean {
  return CARD_RE.test(raw);
}

export type JiraStatusCategory = "new" | "indeterminate" | "done" | "unknown";

export type JiraComment = {
  author: string;
  body: string;
  created: string;
  updated: string | null;
};

export type JiraCard = {
  key: string;
  summary: string;
  status: string;
  statusCategory: JiraStatusCategory;
  assignee: string | null;
  reporter: string | null;
  issueType: string | null;
  priority: string | null;
  labels: string[];
  parent: { key: string; summary: string } | null;
  description: string;
  url: string;
  created: string;
  updated: string;
  comments: JiraComment[];
};

type JiraCreds = { url: string; email: string; token: string };

let credsPromise: Promise<JiraCreds> | null = null;

function loadCreds(): Promise<JiraCreds> {
  credsPromise ??= (async () => {
    // Prefer process.env, fall back to the env file if configured.
    let env: Record<string, string> = {
      JIRA_URL: process.env.JIRA_URL ?? "",
      JIRA_EMAIL: process.env.JIRA_EMAIL ?? "",
      JIRA_API_TOKEN: process.env.JIRA_API_TOKEN ?? "",
    };
    if ((!env.JIRA_URL || !env.JIRA_EMAIL || !env.JIRA_API_TOKEN) && config.jiraEnvFile) {
      const raw = await file(config.jiraEnvFile).text();
      const fromFile = parseDotenv(raw);
      env = { ...fromFile, ...stripEmpty(env) };
    }
    const url = stripTrailingSlash(need(env, "JIRA_URL"));
    return { url, email: need(env, "JIRA_EMAIL"), token: need(env, "JIRA_API_TOKEN") };
  })();
  return credsPromise;
}

function stripEmpty(env: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) if (v) out[k] = v;
  return out;
}

export async function fetchCard(cardId: string): Promise<JiraCard> {
  if (!isValidCardId(cardId)) throw new Error(`invalid card id: ${cardId}`);

  const { url, email, token } = await loadCreds();
  const fieldList = [
    "summary", "status", "description", "assignee", "reporter",
    "comment", "created", "updated", "labels", "priority",
    "parent", "issuetype",
  ].join(",");
  const endpoint = `${url}/rest/api/3/issue/${cardId}?fields=${fieldList}`;
  const auth = `Basic ${btoa(`${email}:${token}`)}`;

  const res = await fetch(endpoint, {
    headers: { Authorization: auth, Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Jira API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }

  const raw = (await res.json()) as Record<string, unknown>;
  const fields = (raw.fields ?? {}) as Record<string, unknown>;

  const commentsRoot = fields.comment as { comments?: unknown[] } | undefined;
  const comments: JiraComment[] = Array.isArray(commentsRoot?.comments)
    ? commentsRoot.comments.map((c) => {
        const co = c as Record<string, unknown>;
        return {
          author: strDeep(co.author, "displayName") ?? "unknown",
          body: adfToText(co.body),
          created: String(co.created ?? ""),
          updated: typeof co.updated === "string" ? co.updated : null,
        };
      })
    : [];

  const parentRaw = fields.parent as Record<string, unknown> | undefined;
  const parent = parentRaw
    ? {
        key: String(parentRaw.key ?? ""),
        summary: strDeep(parentRaw.fields, "summary") ?? "",
      }
    : null;

  const labels = Array.isArray(fields.labels)
    ? fields.labels.filter((l): l is string => typeof l === "string")
    : [];

  return {
    key: String(raw.key ?? cardId),
    summary: String(fields.summary ?? ""),
    status: strDeep(fields.status, "name") ?? "unknown",
    statusCategory: readStatusCategory(fields.status),
    assignee: strDeep(fields.assignee, "displayName"),
    reporter: strDeep(fields.reporter, "displayName"),
    issueType: strDeep(fields.issuetype, "name"),
    priority: strDeep(fields.priority, "name"),
    labels,
    parent,
    description: adfToText(fields.description),
    url: `${url}/browse/${cardId}`,
    created: String(fields.created ?? ""),
    updated: String(fields.updated ?? ""),
    comments,
  };
}

function readStatusCategory(status: unknown): JiraStatusCategory {
  if (!status || typeof status !== "object") return "unknown";
  const cat = (status as Record<string, unknown>).statusCategory;
  const key = strDeep(cat, "key");
  if (key === "new" || key === "indeterminate" || key === "done") return key;
  return "unknown";
}

// ─── helpers ───────────────────────────────────────────────────────────────

function parseDotenv(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function need(env: Record<string, string>, key: string): string {
  const v = env[key];
  if (!v) {
    const where = config.jiraEnvFile ?? "process.env";
    throw new Error(`missing ${key} (looked in ${where})`);
  }
  return v;
}

function stripTrailingSlash(s: string): string {
  return s.endsWith("/") ? s.slice(0, -1) : s;
}

function strDeep(obj: unknown, key: string): string | null {
  if (!obj || typeof obj !== "object") return null;
  const v = (obj as Record<string, unknown>)[key];
  return typeof v === "string" ? v : null;
}

function adfToText(node: unknown): string {
  if (!node) return "";
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(adfToText).join("");
  if (typeof node !== "object") return "";
  const n = node as Record<string, unknown>;
  const type = n.type;
  const text = typeof n.text === "string" ? n.text : "";
  const content = Array.isArray(n.content) ? adfToText(n.content) : "";
  if (type === "paragraph" || type === "heading") return `${content}\n\n`;
  if (type === "hardBreak") return "\n";
  if (type === "listItem") return `• ${content}\n`;
  if (type === "bulletList" || type === "orderedList") return `${content}\n`;
  return `${text}${content}`;
}
