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

export type Snapshot = {
  racers: Racer[];
  stats: Stats;
};
