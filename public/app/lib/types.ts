export type RunStatus =
  | "running"
  | "pending"
  | "completed"
  | "failed"
  | "cancelled";

export type Racer = {
  runId: string;
  agent: string;
  card: string;
  step: number;
  sub: number;
  status: RunStatus;
  phaseIdx: number;
  currentStepName: string;
  workflowName: string;
  startedAt: string;
};

export type Stats = {
  active: number;
  queued: number;
  shippedToday: number;
  avgCycleMs: number | null;
  successRate: number | null;
};

export type Snapshot = { racers: Racer[]; stats: Stats };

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

export type SessionEvent = {
  eventType: string;
  stepName: string | null;
  data: unknown;
  createdAt: string;
};

export type ClaudeEvent =
  | { kind: "user-text"; text: string; time: string; session: string }
  | {
      kind: "user-tool-result";
      toolUseId: string;
      text: string;
      isError: boolean;
      time: string;
      session: string;
    }
  | { kind: "assistant-text"; text: string; time: string; session: string }
  | { kind: "assistant-thinking"; text: string; time: string; session: string }
  | {
      kind: "tool-use";
      name: string;
      input: unknown;
      id: string;
      time: string;
      session: string;
    }
  | { kind: "system"; text: string; time: string; session: string };
