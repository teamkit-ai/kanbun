import { config } from "../config.ts";

function jiraConfigured(): boolean {
  if (config.jiraEnvFile) return true;
  return Boolean(
    process.env.JIRA_URL && process.env.JIRA_EMAIL && process.env.JIRA_API_TOKEN,
  );
}

export function handleConfig(): Response {
  return Response.json({
    jiraEnabled: jiraConfigured(),
  });
}
