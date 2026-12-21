"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(QUERY);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

/**
 * Runs from 0 to 1 each time `run` changes to a new non-zero value, then stays at 1.
 * Used to play a construction once per Compute.
 */
export function useProgress(run: number, duration: number): number {
  const reduced = useReducedMotion();
  const [state, setState] = useState({ run, t: 1 });

  useEffect(() => {
    if (run === 0 || reduced) return;
    let frame = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - started) / duration));
      setState({ run, t });
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run, duration, reduced]);

  if (reduced) return 1;
  // Before the first frame of a new run, report 0 so the finished drawing never flashes.
  return state.run === run ? state.t : 0;
}

/** Ease a set of numbers towards their targets, so the plot glides instead of jumping. */
export function useSmoothed(target: number[], instant = false): number[] {
  const reduced = useReducedMotion();
  const skip = instant || reduced;
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);
  const key = target.join(",");

  useEffect(() => {
    const goal = key.split(",").map(Number);
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      // When skipping, still record the position so easing can resume from it later.
      const k = skip ? 1 : 1 - Math.exp(-(now - last) / 70);
      last = now;
      let moving = false;
      const next = goal.map((g, i) => {
        const current = shownRef.current[i] ?? g;
        const value = current + (g - current) * k;
        if (Math.abs(g - value) <= 1e-3 * Math.max(Math.abs(g), 1e-9)) return g;
        moving = true;
        return value;
      });
      shownRef.current = next;
      setShown(next);
      if (moving) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [key, skip]);

  return skip ? target : shown;
}

/** Progress of one phase inside a longer 0-to-1 run, eased out. */
export function phase(t: number, start: number, end: number): number {
  const local = Math.min(1, Math.max(0, (t - start) / (end - start)));
  return 1 - (1 - local) ** 4;
}
