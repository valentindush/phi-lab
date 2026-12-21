"use client";

import { PauseIcon, PlayIcon, RotateCcwIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useReducedMotion } from "@/hooks/use-motion";
import { formatNumber } from "@/lib/format";

export interface Playback {
  /** Seconds of motion shown, from 0 to the duration. */
  time: number;
  playing: boolean;
  /** Seconds of motion per real second. */
  rate: number;
  toggle: () => void;
  seek: (time: number) => void;
}

/**
 * Plays slow motions in real time. Very short ones are slowed down and very long ones sped up,
 * so every run lasts a few seconds.
 */
export function rateFor(duration: number): number {
  if (!(duration > 0)) return 1;
  return duration / Math.min(8, Math.max(2.5, duration));
}

/** A clock that restarts on every Compute (each new `run`) and can be paused and scrubbed. */
export function usePlayback(duration: number, run: number): Playback {
  const reduced = useReducedMotion();
  const [clock, setClock] = useState({ run, time: Infinity, playing: false });
  const rate = rateFor(duration);

  // A new run starts from the beginning. Adjusting state while rendering avoids a flash of the end.
  if (clock.run !== run) {
    setClock({ run, time: reduced ? Infinity : 0, playing: !reduced && run > 0 });
  }

  useEffect(() => {
    if (!clock.playing || !(duration > 0)) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const step = ((now - last) / 1000) * rate;
      last = now;
      setClock((c) => {
        const time = Math.min(duration, (Number.isFinite(c.time) ? c.time : 0) + step);
        return { ...c, time, playing: time < duration };
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [clock.playing, duration, rate]);

  const time = Math.min(Math.max(0, clock.time), Math.max(0, duration));
  return {
    time,
    playing: clock.playing,
    rate,
    toggle: () =>
      setClock((c) =>
        c.playing
          ? { ...c, playing: false }
          : { ...c, time: time >= duration ? 0 : time, playing: duration > 0 },
      ),
    seek: (t) => setClock((c) => ({ ...c, time: t, playing: false })),
  };
}

export function rateLabel(rate: number): string {
  if (Math.abs(rate - 1) < 0.02) return "real time";
  const factor = rate > 1 ? rate : 1 / rate;
  const shown = factor >= 100 ? Math.round(factor).toLocaleString("en") : formatNumber(Number(factor.toPrecision(2)), 1);
  return `${shown}× ${rate > 1 ? "faster" : "slower"}`;
}

export function PlayBar({
  playback,
  duration,
  enabled,
  label = "Time",
  valueText = (time) => `${formatNumber(time, 2)} seconds`,
  readout = (time) => (
    <>
      <i className="font-[KaTeX_Math]">t</i> = {formatNumber(time, 2)} s
    </>
  ),
  idle = "Press Compute to run the motion.",
  showRate = true,
}: {
  playback: Playback;
  duration: number;
  enabled: boolean;
  /** What the slider moves through, for screen readers. */
  label?: string;
  valueText?: (time: number) => string;
  /** The value shown beside the slider. */
  readout?: (time: number) => ReactNode;
  /** Shown instead of the slider when there is nothing to play. */
  idle?: string;
  showRate?: boolean;
}) {
  const { time, playing, rate, toggle, seek } = playback;
  const ended = time >= duration;

  return (
    <div className="flex h-12 shrink-0 items-center gap-2 border-t bg-background px-2 text-sm">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={!enabled}
        aria-label={playing ? "Pause" : ended ? "Play again" : "Play"}
        onClick={toggle}
      >
        {playing ? <PauseIcon /> : ended ? <RotateCcwIcon /> : <PlayIcon />}
      </Button>
      {enabled ? (
        <>
          <input
            type="range"
            aria-label={label}
            aria-valuetext={valueText(time)}
            min={0}
            max={duration}
            step="any"
            value={time}
            onChange={(e) => seek(Number(e.target.value))}
            className="h-11 min-w-0 flex-1 cursor-pointer accent-[var(--foreground)]"
          />
          <span className="w-[5.5rem] shrink-0 text-right tabular-nums">{readout(time)}</span>
          {showRate && <span className="w-24 shrink-0 text-xs text-muted-foreground max-sm:hidden">{rateLabel(rate)}</span>}
        </>
      ) : (
        <span className="text-muted-foreground">{idle}</span>
      )}
    </div>
  );
}
