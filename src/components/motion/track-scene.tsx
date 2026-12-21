"use client";

import { useRef } from "react";
import { Arrow, Label, type Point, type Size, useSize } from "@/components/lab/plane";
import { formatNumber } from "@/lib/format";
import { type Motion, stateAt } from "@/lib/motion/kinematics";
import type { Linear } from "@/lib/motion/problem";
import { niceStep, ticks } from "@/lib/ticks";
import { INK, Sym } from "./inks";

export interface TrackProps {
  vertical: boolean;
  /** The motion to draw. Only frames the view until `reveal`. */
  motion: Motion | null;
  reveal: boolean;
  time: number;
  /** What was typed, drawn before there is an answer. */
  given: Partial<Linear>;
  showVectors: boolean;
  showDots: boolean;
  description: string;
}

/** Straight-line motion on a ruler. Free fall stands the ruler up. */
export function TrackScene(props: TrackProps) {
  const box = useRef<HTMLDivElement>(null);
  const size = useSize(box);
  return (
    <div ref={box} role="img" aria-label={props.description} className="absolute inset-0 overflow-hidden">
      {size && <Track {...props} size={size} />}
    </div>
  );
}

const DOTS = 10;

/**
 * Pixels off the ruler for each layer: above it when flat, to its right when upright. Upright,
 * the numbers move to the right so the displacement can sit on the left.
 */
const LANES = {
  flat: { base: 0.56, ticks: -20, v: 28, a: 52, labelGap: 0, disp: -38, dispLabel: -52, back: 15, start: -66, end: 76 },
  upright: { base: 0.46, ticks: 12, v: 46, a: 70, labelGap: 10, disp: -26, dispLabel: -36, back: -14, start: -30, end: -26 },
} as const;

function along(motion: Motion, t: number) {
  const { p, v, a } = stateAt(motion.path, t);
  const flat = motion.path.kind === "accel" && motion.path.v0.y === 0 && motion.path.a.y === 0;
  return flat ? { p: p.x, v: v.x, a: a.x } : { p: p.y, v: v.y, a: a.y };
}

function Track({
  vertical,
  motion,
  reveal,
  time,
  given,
  showVectors,
  showDots,
  size: { w, h },
}: TrackProps & { size: Size }) {
  const lane = vertical ? LANES.upright : LANES.flat;
  const length = vertical ? h : w;
  // Room at both ends for the arrows and their labels.
  const margin = Math.min(150, length * (vertical ? 0.12 : 0.2));

  // Frame every position the motion reaches, plus the start and any given displacement.
  const positions = [0];
  if (given.s !== undefined) positions.push(given.s);
  if (motion) {
    for (let i = 0; i <= 64; i++) positions.push(along(motion, (motion.duration * i) / 64).p);
  }
  let lo = Math.min(...positions);
  let hi = Math.max(...positions);
  if (hi - lo < 1e-9) {
    lo -= 1;
    hi += 1;
  }
  const k = (length - 2 * margin) / (hi - lo);
  const T = (p: number) => margin + (p - lo) * k;

  const base = vertical ? w * lane.base : h * lane.base;
  const place = (t: number, cross = 0): Point => (vertical ? [base + cross, h - t] : [t, base - cross]);

  const live = reveal && motion !== null;
  const now = live ? along(motion, time) : { p: 0, v: given.u ?? 0, a: given.a ?? 0 };
  const speeds = [Math.abs(given.u ?? 0), Math.abs(given.v ?? 0)];
  if (motion) speeds.push(Math.abs(along(motion, 0).v), Math.abs(along(motion, motion.duration).v));
  const fastest = Math.max(...speeds);
  const kv = fastest > 0 ? Math.min(80, length * 0.16) / fastest : 0;

  const step = niceStep((hi - lo) / Math.max(2, Math.floor((length - 2 * margin) / 76)));
  const marks = ticks(lo, hi, step);

  // Equal-time dots. After the turn they move to a second row so the way back stays readable.
  const turnT = motion?.moments[0]?.t;
  const dots =
    live && showDots
      ? Array.from({ length: DOTS + 1 }, (_, i) => (motion.duration * i) / DOTS)
          .filter((t) => t <= time + 1e-9)
          .map((t) => ({ t, p: along(motion, t).p, back: turnT !== undefined && t > turnT + 1e-9 }))
      : [];

  const ball = place(T(now.p));
  const vArrow = showVectors && now.v !== 0 && kv > 0;
  const aArrow = showVectors && now.a !== 0;
  const end = live ? along(motion, motion.duration).p : given.s;
  const sym = vertical ? "y" : "x";
  // Arrow ends along the ruler, in pixels.
  const vEnd = T(now.p) + now.v * kv;
  const aEnd = T(now.p) + Math.sign(now.a) * 34;
  const side = (direction: number) => (vertical ? "left" : direction > 0 ? "left" : "right");
  const beyond = (end: number, direction: number) => end + (vertical ? 0 : Math.sign(direction) * 6);

  return (
    <>
      <svg width={w} height={h} className="block" aria-hidden>
        <Segment from={place(0)} to={place(length)} stroke="var(--grid-axis)" width={2} />
        {marks.map((m) => (
          <Segment key={m} from={place(T(m), 5)} to={place(T(m), -5)} stroke="var(--grid-axis)" width={1.25} />
        ))}
        <g className="plot-tick">
          {marks.map((m) => {
            const [x, y] = place(T(m), lane.ticks);
            return (
              <text key={m} x={x} y={y + (vertical ? 4 : 0)} textAnchor={vertical ? "start" : "middle"}>
                {formatNumber(m)}
              </text>
            );
          })}
        </g>

        <Segment from={place(T(0), 14)} to={place(T(0), -14)} stroke={INK.path} width={2} />
        {end !== undefined && end !== 0 && (
          <Segment
            from={place(T(end), vertical ? 16 : lane.end - 10)}
            to={place(T(end), -16)}
            stroke={INK.position}
            width={1.75}
            dashed={!live}
          />
        )}

        {live && now.p !== 0 && (
          <Arrow from={place(T(0), lane.disp)} to={place(T(now.p), lane.disp)} color={INK.position} width={2} />
        )}

        {dots.map(({ t, p, back }) => {
          const [x, y] = place(T(p), back ? lane.back : 0);
          return (
            <circle key={t} cx={x} cy={y} r={3.5} fill="var(--sheet)" stroke={INK.path} strokeWidth={1.5} opacity={0.75} />
          );
        })}

        {vArrow && <Arrow from={place(T(now.p), lane.v)} to={place(vEnd, lane.v)} color={INK.velocity} width={2.5} />}
        {aArrow && <Arrow from={place(T(now.p), lane.a)} to={place(aEnd, lane.a)} color={INK.acceleration} width={2.5} />}

        <circle cx={ball[0]} cy={ball[1]} r={9} fill={INK.path} />
      </svg>

      <div aria-hidden className="pointer-events-none absolute inset-0 text-xs">
        <Label at={place(T(0), lane.start)} color="var(--muted-foreground)" anchor={vertical ? "right" : "center"}>
          start
        </Label>
        {end !== undefined && end !== 0 && (
          <Label
            at={vertical ? [base + lane.end, h - T(end) - 10] : place(T(end), lane.end)}
            color={INK.position}
            anchor={vertical ? "right" : "center"}
            className="tabular-nums"
          >
            <Sym>Δ{sym}</Sym> = {formatNumber(end, 2)} m
          </Label>
        )}
        {live && now.p !== 0 && Math.abs(T(now.p) - T(0)) > 56 && (
          <Label
            at={place((T(0) + T(now.p)) / 2, lane.dispLabel)}
            color={INK.position}
            anchor={vertical ? "right" : "center"}
            className="tabular-nums"
          >
            <Sym>Δ{sym}</Sym> = {formatNumber(now.p, 2)}
          </Label>
        )}
        {vArrow && (
          <Label
            at={place(beyond(vEnd, now.v), lane.v + lane.labelGap)}
            color={INK.velocity}
            anchor={side(now.v)}
            className="tabular-nums"
          >
            <Sym>v</Sym> = {formatNumber(now.v, 2)}
          </Label>
        )}
        {aArrow && (
          <Label
            at={place(beyond(aEnd, now.a), lane.a + lane.labelGap)}
            color={INK.acceleration}
            anchor={side(now.a)}
            className="tabular-nums"
          >
            <Sym>a</Sym> = {formatNumber(now.a, 2)}
          </Label>
        )}
        <Label
          at={vertical ? [base + 14, 14] : place(length - 12, lane.start)}
          color="var(--muted-foreground)"
          anchor={vertical ? "left" : "right"}
        >
          {vertical ? "up is +" : "+ this way →"}
        </Label>
      </div>
    </>
  );
}

function Segment({
  from,
  to,
  stroke,
  width,
  dashed = false,
}: {
  from: Point;
  to: Point;
  stroke: string;
  width: number;
  dashed?: boolean;
}) {
  return (
    <line
      x1={from[0]}
      y1={from[1]}
      x2={to[0]}
      y2={to[1]}
      stroke={stroke}
      strokeWidth={width}
      strokeDasharray={dashed ? "4 3" : undefined}
    />
  );
}
