import { FLAT_STEPS, PHASES } from "../lib/phases.ts";

export function PhaseHeader() {
  return (
    <div className="r-ph-wrap">
      <div className="r-ph-nums">
        <div />
        {PHASES.map((p, pi) => (
          <div
            key={p.num}
            className={`r-ph-num${pi === 0 ? " first" : ""}`}
            style={{ gridColumn: `span ${p.steps.length}` }}
          >
            {p.num}
          </div>
        ))}
      </div>
      <div className="r-ph-names">
        <div />
        {PHASES.map((p, pi) => (
          <div
            key={p.name}
            className={`r-ph-name${pi === 0 ? " first" : ""}`}
            style={{ gridColumn: `span ${p.steps.length}` }}
          >
            {p.name}
          </div>
        ))}
      </div>
      <div className="r-ph-steps">
        <div />
        {FLAT_STEPS.map((s, idx) => (
          <div key={`${s.name}-${idx}`} className={`r-step${idx === 0 ? " first" : ""}`}>
            {s.name}
          </div>
        ))}
      </div>
    </div>
  );
}
