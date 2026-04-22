import { useEffect, useMemo, useRef, useState } from "react";
import type { Racer } from "../lib/types.ts";

/**
 * Run lifecycle:
 *   live → (status becomes "completed") → held (2s, trail turns green)
 *        → exiting (600ms, height/opacity animates to 0) → exited (dropped)
 *
 * Runs that are *already* completed on the very first snapshot we receive are
 * silently excluded — they finished before the user was watching, so there's
 * nothing to animate away.
 */

const HOLD_MS = 2000;
const ANIM_MS = 600;
const TICK_MS = 100;

type Result = {
  visible: Racer[];
  isExiting: (runId: string) => boolean;
};

export function useExitLifecycle(racers: Racer[] | undefined): Result {
  const [exiting, setExiting] = useState<Set<string>>(new Set());
  const [exited, setExited] = useState<Set<string>>(new Set());

  const finishedAtRef = useRef<Map<string, number>>(new Map());
  const seenRef = useRef<Set<string>>(new Set());

  // Detect transitions into "completed".
  useEffect(() => {
    if (!racers) return;
    const now = Date.now();
    let bumpExited: Set<string> | null = null;

    for (const r of racers) {
      const seenBefore = seenRef.current.has(r.runId);
      seenRef.current.add(r.runId);

      if (!seenBefore && r.status === "completed") {
        // Already finished before we started watching — hide with no fanfare.
        if (!bumpExited) bumpExited = new Set(exited);
        bumpExited.add(r.runId);
        continue;
      }

      if (r.status === "completed"
          && !finishedAtRef.current.has(r.runId)
          && !exited.has(r.runId)
          && seenBefore) {
        finishedAtRef.current.set(r.runId, now);
      }
    }

    if (bumpExited) setExited(bumpExited);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [racers]);

  // Drive the hold → exit state machine.
  useEffect(() => {
    const tick = () => {
      if (finishedAtRef.current.size === 0) return;
      const now = Date.now();
      const nextExiting = new Set(exiting);
      const nextExited = new Set(exited);
      let dirty = false;

      for (const [runId, t] of finishedAtRef.current) {
        const elapsed = now - t;
        if (elapsed >= HOLD_MS + ANIM_MS) {
          nextExited.add(runId);
          nextExiting.delete(runId);
          finishedAtRef.current.delete(runId);
          dirty = true;
        } else if (elapsed >= HOLD_MS && !nextExiting.has(runId)) {
          nextExiting.add(runId);
          dirty = true;
        }
      }

      if (dirty) {
        setExiting(nextExiting);
        setExited(nextExited);
      }
    };

    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [exiting, exited]);

  const visible = useMemo(
    () => (racers ?? []).filter((r) => !exited.has(r.runId)),
    [racers, exited],
  );

  return { visible, isExiting: (runId) => exiting.has(runId) };
}
