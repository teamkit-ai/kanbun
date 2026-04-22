export type Phase = Readonly<{ num: string; name: string; steps: readonly string[] }>;

export const PHASES: readonly Phase[] = [
  { num: "Phase 1", name: "Setup",       steps: ["setup", "fetch-card", "claim"] },
  { num: "Phase 2", name: "Work",        steps: ["plan", "implement", "validate"] },
  { num: "Phase 3", name: "PR",          steps: ["create-pr"] },
  { num: "Phase 4", name: "Self-review", steps: ["self-review-fix-loop"] },
  { num: "Phase 5", name: "Ind. review", steps: ["independent-review-loop"] },
  { num: "Phase 6", name: "Telemetry",   steps: ["review-telemetry"] },
  { num: "Phase 7", name: "CI gate",     steps: ["wait-for-ci"] },
  { num: "Phase 8", name: "Auto-merge",  steps: ["auto-merge"] },
  { num: "Phase 9", name: "Finalize",    steps: ["finalize"] },
] as const;

const DISPLAY: Record<string, string> = {
  "setup": "setup",
  "fetch-card": "fetch-card",
  "claim": "claim",
  "plan": "plan",
  "implement": "implement",
  "validate": "validate",
  "create-pr": "create-pr",
  "self-review-fix-loop": "self-review",
  "independent-review-loop": "verify",
  "review-telemetry": "emit",
  "wait-for-ci": "ci",
  "auto-merge": "merge",
  "finalize": "close",
};

export type FlatStep = {
  nodeId: string;
  label: string;
  phaseIdx: number;
  phaseName: string;
  posInPhase: number;
  phaseSize: number;
  isPhaseStart: boolean;
};

export const FLAT_STEPS: readonly FlatStep[] = PHASES.flatMap((p, pi) =>
  p.steps.map((nodeId, si) => ({
    nodeId,
    label: DISPLAY[nodeId] ?? nodeId,
    phaseIdx: pi,
    phaseName: p.name,
    posInPhase: si,
    phaseSize: p.steps.length,
    isPhaseStart: si === 0,
  })),
);

export const TOTAL_STEPS = FLAT_STEPS.length;

export const STEP_INDEX: Readonly<Record<string, number>> = Object.freeze(
  Object.fromEntries(FLAT_STEPS.map((s, i) => [s.nodeId, i])),
);

export const LOOP_MAX_ITERATIONS: Readonly<Record<string, number>> = Object.freeze({
  "self-review-fix-loop": 3,
  "independent-review-loop": 3,
});

export const isLoopNode = (nodeId: string): boolean => nodeId in LOOP_MAX_ITERATIONS;
