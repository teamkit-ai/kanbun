import type { Stats } from "../lib/types.ts";

type Props = { laneCount: number; stats: Stats | null };

export function Header({ laneCount, stats }: Props) {
  return (
    <div className="r-head">
      <div>
        <div className="r-title">Agent harness — live</div>
        <div className="r-sub">
          9 phases · 13 steps · <span>{laneCount}</span> lanes
        </div>
      </div>
      <div className="r-meta">
        <div className="r-live">
          <span className="r-pulse" />
          Live
        </div>
        <div className="r-mi">
          <span className="r-dot" style={{ background: "#70c4a3" }} />
          In progress {stats?.active ?? 0}
        </div>
        <div className="r-mi">
          <span className="r-dot" style={{ background: "#555" }} />
          Queued {stats?.queued ?? 0}
        </div>
        <div className="r-mi">
          <span className="r-dot" style={{ background: "#333" }} />
          Shipped today {stats?.shippedToday ?? 0}
        </div>
      </div>
    </div>
  );
}
