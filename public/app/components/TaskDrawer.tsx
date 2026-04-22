import { Drawer } from "vaul";
import { ClaudePane } from "./ClaudePane.tsx";
import { JiraPane } from "./JiraPane.tsx";
import { useConfig } from "../hooks/useConfig.ts";
import type { Racer } from "../lib/types.ts";

type Props = {
  racer: Racer | null;
  onClose: () => void;
};

export function TaskDrawer({ racer, onClose }: Props) {
  const open = racer !== null;
  const config = useConfig();
  const showJira = config?.jiraEnabled ?? false;

  return (
    <Drawer.Root
      direction="right"
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="k-overlay" />
        <Drawer.Content className="k-drawer" aria-describedby={undefined}>
          <Drawer.Title className="sr-only">
            {racer ? `${racer.card} — ${racer.agent}` : "Task"}
          </Drawer.Title>

          {racer && (
            <div className="k-frame">
              <header className="k-drawer-head">
                <div className="k-head-row">
                  <div className="k-head-text">
                    <div className="k-drawer-key">{racer.card}</div>
                    <div className="k-drawer-sub">
                      {racer.agent} · {racer.currentStepName} · {racer.workflowName}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="k-close"
                    aria-label="Close"
                    onClick={onClose}
                  >
                    close ✕
                  </button>
                </div>
              </header>

              <div className={showJira ? "k-split" : "k-split k-split--single"}>
                {showJira && (
                  <section className="k-split-pane k-pane-left">
                    <div className="k-pane-label">Jira</div>
                    <div className="k-pane-body">
                      <JiraPane cardId={racer.card} />
                    </div>
                  </section>
                )}
                <section className="k-split-pane k-pane-right">
                  <div className="k-pane-label">Claude Code · live session</div>
                  <div className="k-pane-body">
                    <ClaudePane runId={racer.runId} />
                  </div>
                </section>
              </div>
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
