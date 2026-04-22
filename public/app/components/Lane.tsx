import { colorFor } from "../lib/colors.ts";
import { clamp } from "../lib/format.ts";
import { FLAT_STEPS, PHASES, TOTAL_STEPS } from "../lib/phases.ts";
import type { Racer } from "../lib/types.ts";

const FINISH_GREEN = "#70c4a3";

type Props = {
  racer: Racer;
  selected: boolean;
  exiting: boolean;
  onSelect: (runId: string) => void;
};

export function Lane({ racer, selected, exiting, onSelect }: Props) {
  const finished = racer.status === "completed";
  const accent = finished ? FINISH_GREEN : colorFor(racer.runId);
  const step = Math.min(racer.step, TOTAL_STEPS - 1);
  const flat = FLAT_STEPS[step]!;
  const phaseSize = PHASES[flat.phaseIdx]!.steps.length;

  const overall = clamp((step + racer.sub) / TOTAL_STEPS, 0, 1);
  const phase = clamp((flat.posInPhase + racer.sub) / phaseSize, 0, 1);
  const pct = overall * 100;
  const racerLeft = `calc(${pct}% - ${pct * 0.12}px)`;

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(racer.runId);
    }
  };

  const className = [
    "r-lane",
    selected && "is-selected",
    finished && "is-finished",
    exiting && "is-exiting",
  ].filter(Boolean).join(" ");

  const trailBg = finished
    ? FINISH_GREEN
    : `linear-gradient(to right, ${accent}00 0%, ${accent}1a 30%, ${accent}80 75%, ${accent} 100%)`;

  return (
    <div
      className={className}
      onClick={() => onSelect(racer.runId)}
      onKeyDown={handleKey}
      role="button"
      tabIndex={0}
      aria-label={`${racer.agent} — ${racer.card}`}
    >
      <div className="r-label">
        <div className="r-agent">{racer.agent}</div>
        <div className="r-status">{racer.status} · {racer.currentStepName}</div>
      </div>

      {FLAT_STEPS.map((s, idx) => (
        <div
          key={`${s.name}-${idx}`}
          className={`r-cell${idx > 0 ? (s.isPhaseStart ? " ph-start" : " step-start") : ""}`}
        />
      ))}

      <div className="r-track-overlay">
        <div className="r-base" />
        <div className="r-finish" />
        <div className="r-pin" style={{ left: `${pct}%`, background: accent }} />
        <div
          className="r-trail"
          style={{ width: `${pct}%`, background: trailBg }}
        />

        <div className="r-racer" style={{ left: racerLeft, ["--ac" as string]: accent }}>
          <div className="r-agent-top">{racer.agent}</div>
          <div className={`r-card status-${racer.status}`}>
            <span>{racer.card}</span>
            <div className="r-bar-overall">
              <div className="r-fill-overall" style={{ width: `${overall * 100}%` }} />
            </div>
          </div>
          <div className="r-bar-phase">
            <div className="r-fill-phase" style={{ width: `${phase * 100}%` }} />
          </div>
          <div className="r-pct">
            <span>{Math.round(overall * 100)}%</span>
            <span>p{flat.phaseIdx + 1} {Math.round(phase * 100)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
