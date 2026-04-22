import { useMemo, useState } from "react";
import { Footer } from "./components/Footer.tsx";
import { Header } from "./components/Header.tsx";
import { Lane } from "./components/Lane.tsx";
import { PhaseHeader } from "./components/PhaseHeader.tsx";
import { TaskDrawer } from "./components/TaskDrawer.tsx";
import { useExitLifecycle } from "./hooks/useExitLifecycle.ts";
import { useSnapshot } from "./hooks/useSnapshot.ts";

export function App() {
  const { snapshot } = useSnapshot();
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);

  const { visible: racers, isExiting } = useExitLifecycle(snapshot?.racers);

  const selected = useMemo(
    () => racers.find((r) => r.runId === selectedRunId) ?? null,
    [racers, selectedRunId],
  );

  return (
    <div className="race">
      <Header laneCount={racers.length} stats={snapshot?.stats ?? null} />

      <div className="r-body">
        <PhaseHeader />
        <div className="r-lanes">
          {racers.length === 0 ? (
            <div className="r-empty">no active runs — start a workflow</div>
          ) : (
            racers.map((racer) => (
              <Lane
                key={racer.runId}
                racer={racer}
                selected={racer.runId === selectedRunId}
                exiting={isExiting(racer.runId)}
                onSelect={setSelectedRunId}
              />
            ))
          )}
        </div>
      </div>

      <Footer stats={snapshot?.stats ?? null} />

      <TaskDrawer racer={selected} onClose={() => setSelectedRunId(null)} />
    </div>
  );
}
