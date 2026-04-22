export type Phase = Readonly<{ num: string; name: string; steps: readonly string[] }>;

export const PHASES: readonly Phase[] = [
  { num: "Phase 1", name: "Setup",       steps: ["setup", "fetch-card", "claim"] },
  { num: "Phase 2", name: "Work",        steps: ["plan", "implement", "validate"] },
  { num: "Phase 3", name: "PR",          steps: ["create-pr"] },
  { num: "Phase 4", name: "Self-review", steps: ["self-review"] },
  { num: "Phase 5", name: "Ind. review", steps: ["verify"] },
  { num: "Phase 6", name: "Telemetry",   steps: ["emit"] },
  { num: "Phase 7", name: "CI gate",     steps: ["ci"] },
  { num: "Phase 8", name: "Auto-merge",  steps: ["merge"] },
  { num: "Phase 9", name: "Finalize",    steps: ["close"] },
] as const;

export type FlatStep = {
  name: string;
  phaseIdx: number;
  phaseName: string;
  posInPhase: number;
  phaseSize: number;
  isPhaseStart: boolean;
};

export const FLAT_STEPS: readonly FlatStep[] = PHASES.flatMap((p, pi) =>
  p.steps.map((name, si) => ({
    name,
    phaseIdx: pi,
    phaseName: p.name,
    posInPhase: si,
    phaseSize: p.steps.length,
    isPhaseStart: si === 0,
  })),
);

export const TOTAL_STEPS = FLAT_STEPS.length;
