"use client";

import { useRef } from "react";
import {
  Arrow,
  Grid,
  Label,
  type Point,
  type Size,
  useFittedView,
  useSize,
} from "@/components/lab/plane";
import { type AngleUnit, formatAngle, formatNumber } from "@/lib/format";
import { spinOf } from "@/lib/motion/circle";
import { type Motion, stateAt } from "@/lib/motion/kinematics";
import type { CircleProblem } from "@/lib/motion/problem";
import { minorDivisions, niceStep, ticks } from "@/lib/ticks";
import { INK, Sym } from "./inks";

export interface CircleSceneProps {
  problem: CircleProblem;
  motion: Motion | null;
  reveal: boolean;
  time: number;
  unit: AngleUnit;
  showVectors: boolean;
  showDots: boolean;
  description: string;
}

export function CircleScene(props: CircleSceneProps) {
  const box = useRef<HTMLDivElement>(null);
  const size = useSize(box);
  return (
    <div ref={box} role="img" aria-label={props.description} className="absolute inset-0 overflow-hidden">
      {size && <Round {...props} size={size} />}
    </div>
  );
}

const DOTS = 12;
const TURN = 2 * Math.PI;

function Round({
  problem,
  motion,
  reveal,
  time,
  unit,
  showVectors,
  showDots,
  size,
}: CircleSceneProps & { size: Size }) {
  const { w, h } = size;
  const r = problem.radius > 0 ? problem.radius : 1;
  const reach = r * 1.3;
  const { view, px, toPlot } = useFittedView(
    [
      { x: -reach, y: -reach },
      { x: reach, y: reach },
    ],
    size,
    Math.min(36, w * 0.08, h * 0.08),
  );
  const { k } = view;

  const step = niceStep(72 / k);
  const minor = step / minorDivisions(step);
  const topLeft = toPlot([0, 0]);
  const bottomRight = toPlot([w, h]);
  const origin = px({ x: 0, y: 0 });
  const R = r * k;

  const sign = problem.clockwise ? -1 : 1;
  const spin = problem.rateValue > 0 ? spinOf(r, problem.rate, problem.rateValue) : null;
  const path = motion?.path ?? {
    kind: "circle" as const,
    r,
    omega: sign * (spin?.omega ?? 0),
    theta0: problem.start,
  };
  const live = reveal && motion !== null;
  const t = live ? time : 0;
  const now = stateAt(path, t);
  const theta = problem.start + (path.kind === "circle" ? path.omega : 0) * t;
  const ball = px(now.p);

  // The speed never changes, so the arrows keep a fixed length. Only their direction turns.
  const vLength = Math.min(90, Math.max(34, R * 0.6));
  const aLength = Math.min(64, Math.max(26, R * 0.4));
  const direction = (v: { x: number; y: number }, size: number): Point => {
    const m = Math.hypot(v.x, v.y);
    return m === 0 ? ball : [ball[0] + (v.x / m) * size, ball[1] - (v.y / m) * size];
  };
  const vTip = direction(now.v, vLength);
  const aTip = direction(now.a, aLength);

  const swept = Math.min(Math.abs(theta - problem.start), TURN);
  const arc = (radius: number, from: number, sweep: number) => {
    if (sweep < 1e-4) return "";
    if (sweep >= TURN - 1e-4) {
      return `M${origin[0] + radius} ${origin[1]}A${radius} ${radius} 0 1 0 ${origin[0] - radius} ${origin[1]}A${radius} ${radius} 0 1 0 ${origin[0] + radius} ${origin[1]}`;
    }
    const end = from + sign * sweep;
    const at = (a: number): Point => [origin[0] + radius * Math.cos(a), origin[1] - radius * Math.sin(a)];
    return `M${at(from)}A${radius} ${radius} 0 ${sweep > Math.PI ? 1 : 0} ${sign > 0 ? 0 : 1} ${at(end)}`;
  };

  const angleRadius = Math.min(40, R * 0.3);
  const startPoint = px({ x: r * Math.cos(problem.start), y: r * Math.sin(problem.start) });

  return (
    <>
      <svg width={w} height={h} className="block" aria-hidden>
        <Grid
          xs={ticks(topLeft.x, bottomRight.x, minor)}
          ys={ticks(bottomRight.y, topLeft.y, minor)}
          step={step}
          px={px}
          size={size}
          origin={origin}
        />
        <circle cx={origin[0]} cy={origin[1]} r={R} fill="none" stroke={INK.path} strokeWidth={1.5} strokeDasharray="4 5" opacity={0.45} />
        {live && <path d={arc(R, problem.start, swept)} fill="none" stroke={INK.path} strokeWidth={2.5} />}
        {live && swept > 0.05 && (
          <path d={arc(angleRadius, problem.start, swept)} fill="none" stroke={INK.path} strokeWidth={1.25} />
        )}
        {!live && <TurnArrow center={origin} radius={R + 16} from={problem.start} sign={sign} />}

        <line x1={origin[0]} y1={origin[1]} x2={startPoint[0]} y2={startPoint[1]} stroke={INK.path} strokeWidth={1} strokeDasharray="3 4" opacity={0.5} />
        <line x1={origin[0]} y1={origin[1]} x2={ball[0]} y2={ball[1]} stroke={INK.path} strokeWidth={1.5} />
        <circle cx={origin[0]} cy={origin[1]} r={3.5} fill={INK.path} />

        {live &&
          showDots &&
          motion &&
          Array.from({ length: DOTS + 1 }, (_, i) => (motion.duration * i) / DOTS)
            .filter((s) => s <= time + 1e-9)
            .map((s) => {
              const [x, y] = px(stateAt(motion.path, s).p);
              return <circle key={s} cx={x} cy={y} r={3.5} fill="var(--sheet)" stroke={INK.path} strokeWidth={1.5} />;
            })}

        {showVectors && spin && (
          <>
            <Arrow from={ball} to={vTip} color={INK.velocity} width={2.75} />
            <Arrow from={ball} to={aTip} color={INK.acceleration} width={2.5} />
          </>
        )}
        <circle cx={ball[0]} cy={ball[1]} r={8} fill={INK.path} />
      </svg>

      <div aria-hidden className="pointer-events-none absolute inset-0 text-xs">
        {/* On the start radius, which holds still, on the side the motion leaves behind. */}
        <Label at={beside(origin, startPoint, -sign * 13)} color={INK.path}>
          <Sym>r</Sym> = {formatNumber(r, 2)} m
        </Label>
        {showVectors && spin && (
          <>
            <Label at={offset(vTip, ball, 14)} color={INK.velocity} className="tabular-nums">
              <Sym>v</Sym> = {formatNumber(spin.v, 2)} m/s
            </Label>
            {/* The acceleration lies along the radius, so its label sits beside it, away from v. */}
            <Label at={beside(ball, aTip, sign * 12)} color={INK.acceleration} className="tabular-nums">
              <Sym>a<sub>c</sub></Sym>
            </Label>
          </>
        )}
        {live && swept > 0.15 && (
          <Label
            at={[
              origin[0] + (angleRadius + 18) * Math.cos(problem.start + (sign * swept) / 2),
              origin[1] - (angleRadius + 12) * Math.sin(problem.start + (sign * swept) / 2),
            ]}
            color={INK.path}
            className="tabular-nums"
          >
            {formatAngle(Math.abs(theta - problem.start), unit)}
          </Label>
        )}
        {!live && (
          <Label at={offset(startPoint, origin, 30)} color="var(--muted-foreground)">
            start
          </Label>
        )}
      </div>
    </>
  );
}

/** A little further along the line from `from` through `to`. */
function offset(to: Point, from: Point, by: number): Point {
  const d = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  return [to[0] + ((to[0] - from[0]) / d) * by, to[1] + ((to[1] - from[1]) / d) * by];
}

/**
 * Beside the middle of the segment from `a` to `b`, `by` pixels to its left (negative: right),
 * as seen looking from `a` towards `b` on screen.
 */
function beside(a: Point, b: Point, by: number): Point {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [x, y] = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  // On screen, y points down, so "left of the direction" is (y, −x).
  return [(a[0] + b[0]) / 2 + y * by, (a[1] + b[1]) / 2 - x * by];
}

/** Shows which way round it goes, outside the circle just ahead of the start. */
function TurnArrow({ center, radius, from, sign }: { center: Point; radius: number; from: number; sign: number }) {
  const sweep = 0.9;
  const at = (a: number): Point => [center[0] + radius * Math.cos(a), center[1] - radius * Math.sin(a)];
  const start = at(from + sign * 0.15);
  const end = at(from + sign * sweep);
  const heading = from + sign * sweep + (sign * Math.PI) / 2;
  const [hx, hy] = [Math.cos(heading), -Math.sin(heading)];
  const [nx, ny] = [-hy, hx];
  const head = `M${end[0] - hx * 9 + nx * 5} ${end[1] - hy * 9 + ny * 5}L${end[0]} ${end[1]}L${end[0] - hx * 9 - nx * 5} ${end[1] - hy * 9 - ny * 5}`;
  return (
    <g stroke={INK.path} strokeWidth={1.75} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${start}A${radius} ${radius} 0 0 ${sign > 0 ? 0 : 1} ${end}`} />
      <path d={head} />
    </g>
  );
}
