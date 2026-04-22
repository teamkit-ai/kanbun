import { LOOP_MAX_ITERATIONS, STEP_INDEX, TOTAL_STEPS, isLoopNode } from "./phases.ts";
import type { RunStatus } from "./types.ts";

export type WorkflowEvent = {
  event_type: string;
  step_name: string | null;
  data: string;
  created_at: string;
};

export type Progress = { step: number; sub: number };

/**
 * Reduce a stream of Archon workflow events into a single {step, sub} position
 * on the 13-step track. Pure function — no IO, easy to test.
 */
export function deriveProgress(events: WorkflowEvent[], status: RunStatus): Progress {
  if (status === "completed") return { step: TOTAL_STEPS - 1, sub: 1 };

  let step = 0;
  let sub = 0;
  let currentLoopNodeId: string | null = null;
  let toolsInNode = 0;

  for (const ev of events) {
    switch (ev.event_type) {
      case "node_started":
        if (ev.step_name && ev.step_name in STEP_INDEX) {
          step = STEP_INDEX[ev.step_name]!;
          sub = 0.05;
          toolsInNode = 0;
          currentLoopNodeId = isLoopNode(ev.step_name) ? ev.step_name : null;
        }
        break;

      case "node_completed":
        if (ev.step_name && ev.step_name in STEP_INDEX) {
          step = Math.min(STEP_INDEX[ev.step_name]! + 1, TOTAL_STEPS - 1);
          sub = 0;
          toolsInNode = 0;
          currentLoopNodeId = null;
        }
        break;

      case "node_failed":
        if (ev.step_name && ev.step_name in STEP_INDEX) {
          step = STEP_INDEX[ev.step_name]!;
          sub = 1;
        }
        break;

      case "loop_iteration_started":
      case "loop_iteration_completed":
        if (currentLoopNodeId) {
          const iteration = parseIteration(ev.data);
          if (iteration !== null) {
            const max = LOOP_MAX_ITERATIONS[currentLoopNodeId] ?? 3;
            const base = ev.event_type === "loop_iteration_completed"
              ? iteration / max
              : 0.1 + (iteration - 1) / max;
            sub = clamp(base, 0, 0.98);
          }
        }
        break;

      case "tool_called":
      case "tool_completed":
        toolsInNode++;
        if (!currentLoopNodeId) {
          sub = clamp(0.1 + toolsInNode * 0.02, 0, 0.85);
        }
        break;

      case "workflow_completed":
        step = TOTAL_STEPS - 1;
        sub = 1;
        break;

      // node_skipped, workflow_started: no-op
    }
  }

  return { step, sub };
}

function parseIteration(raw: string): number | null {
  try {
    const parsed = JSON.parse(raw) as { iteration?: unknown };
    return typeof parsed.iteration === "number" ? parsed.iteration : null;
  } catch {
    return null;
  }
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}
