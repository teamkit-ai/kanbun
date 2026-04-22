import { formatDurationMs, formatPercent } from "../lib/format.ts";
import type { Stats } from "../lib/types.ts";

export function Footer({ stats }: { stats: Stats | null }) {
  return (
    <div className="r-foot">
      <div>kanbun v0.1</div>
      <div>
        avg cycle {formatDurationMs(stats?.avgCycleMs ?? null)} · success rate{" "}
        {formatPercent(stats?.successRate ?? null)}
      </div>
      <div>
        <span className="r-kbd">esc</span> close · <span className="r-kbd">⌘k</span> command
      </div>
    </div>
  );
}
