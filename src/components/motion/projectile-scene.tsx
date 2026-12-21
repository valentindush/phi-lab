"use client";

import { useId, useRef } from "react";
import {
  Arrow,
  Grid,
  Label,
  type Point,
  type Size,
  useFittedView,
  useSize,
  type XY,
} from "@/components/lab/plane";
import { type AngleUnit, formatAngle, formatNumber } from "@/lib/format";
import { length, type Motion, stateAt } from "@/lib/motion/kinematics";
import type { ProjectileProblem } from "@/lib/motion/problem";
import { minorDivisions, niceStep, ticks } from "@/lib/ticks";
import { INK, Sym } from "./inks";

export interface ProjectileSceneProps {
  problem: ProjectileProblem;
  motion: Motion | null;
  reveal: boolean;
  time: number;
  unit: AngleUnit;
  showVectors: boolean;
  showComponents: boolean;
  showDots: boolean;
  description: string;
}

export function ProjectileScene(props: ProjectileSceneProps) {
  const box = useRef<HTMLDivElement>(null);
  const size = useSize(box);
  return (
    <div ref={box} role="img" aria-label={props.description} className="absolute inset-0 overflow-hidden">
      {size && <Field {...props} size={size} />}
    </div>
  );
}

const DOTS = 12;

function Field({
  problem,
  motion,
  reveal,
  time,
  unit,
  showVectors,
  showComponents,
  showDots,
  size,
}: ProjectileSceneProps & { size: Size }) {
  const { w, h } = size;
  const hatch = `hatch${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const { speed, angle, height, question, at } = problem;
  const launch: XY = { x: 0, y: height };
  const v0: XY = { x: speed * Math.cos(angle), y: speed * Math.sin(angle) };

  // Frame the whole flight, so the view holds still while it plays.
  const frame: XY[] = [{ x: 0, y: 0 }, launch];
  if (motion) {
    for (let i = 0; i <= 48; i++) frame.push(stateAt(motion.path, (motion.duration * i) / 48).p);
  } else {
    frame.push({ x: v0.x * 0.4, y: height + v0.y * 0.4 });
  }
  if (question === "distance" && at !== null) frame.push({ x: at, y: 0 });
  if (question === "height" && at !== null) frame.push({ x: 0, y: at });
  // Extra margin, because arrows and their labels reach past the path.
  const { view, px, toPlot } = useFittedView(frame, size, Math.min(96, w * 0.14, h * 0.2));

  const step = niceStep(72 / view.k);
  const minor = step / minorDivisions(step);
  const topLeft = toPlot([0, 0]);
  const bottomRight = toPlot([w, h]);
  const origin = px({ x: 0, y: 0 });

  const live = reveal && motion !== null;
  const now = live ? stateAt(motion.path, time) : { p: launch, v: v0, a: { x: 0, y: -problem.g } };
  const fastest = Math.max(speed, motion ? length(stateAt(motion.path, motion.duration).v) : 0);
  const kv = fastest > 0 ? Math.min(100, 0.2 * Math.min(w, h)) / fastest : 0;

  const ball = px(now.p);
  const tip: Point = [ball[0] + now.v.x * kv, ball[1] - now.v.y * kv];
  const yOnLeft = now.v.x >= 0 ? ball[0] > 100 : ball[0] > w - 100;

  const pathPoints = (until: number) => {
    if (!motion) return "";
    const out: string[] = [];
    const samples = 160;
    for (let i = 0; i <= samples; i++) {
      const t = (motion.duration * i) / samples;
      if (t > until) break;
      out.push(px(stateAt(motion.path, t).p).join(","));
    }
    out.push(px(stateAt(motion.path, until).p).join(","));
    return out.join(" ");
  };

  const passed = (label: string) =>
    live ? motion.moments.filter((m) => m.label === label && time >= m.t - 1e-9) : [];
  const top = passed("top")[0];
  const landed = passed("lands")[0];
  const queries = live
    ? motion.moments.filter((m) => !["top", "lands"].includes(m.label) && time >= m.t - 1e-9)
    : [];

  const groundY = origin[1];

  return (
    <>
      <svg width={w} height={h} className="block" aria-hidden>
        <defs>
          <pattern id={hatch} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="var(--grid-major)" strokeWidth="2" />
          </pattern>
        </defs>
        <Grid
          xs={ticks(topLeft.x, bottomRight.x, minor)}
          ys={ticks(bottomRight.y, topLeft.y, minor)}
          step={step}
          px={px}
          size={size}
          origin={origin}
        />
        {groundY < h && (
          <>
            <rect x={0} y={groundY} width={w} height={Math.max(0, h - groundY)} fill={`url(#${hatch})`} />
            <line x1={0} y1={groundY} x2={w} y2={groundY} stroke={INK.path} strokeWidth={2} />
          </>
        )}
        {height > 0 && (
          <line
            x1={origin[0]}
            y1={groundY}
            x2={origin[0]}
            y2={px(launch)[1]}
            stroke="var(--grid-axis)"
            strokeWidth={5}
          />
        )}

        {question === "distance" && at !== null && (
          <line
            x1={px({ x: at, y: 0 })[0]}
            y1={0}
            x2={px({ x: at, y: 0 })[0]}
            y2={groundY}
            stroke={INK.position}
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />
        )}
        {question === "height" && at !== null && (
          <line
            x1={0}
            y1={px({ x: 0, y: at })[1]}
            x2={w}
            y2={px({ x: 0, y: at })[1]}
            stroke={INK.position}
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />
        )}

        {live && (
          <>
            <polyline
              points={pathPoints(motion.duration)}
              fill="none"
              stroke={INK.path}
              strokeWidth={1.5}
              strokeDasharray="3 5"
              opacity={0.35}
            />
            <polyline points={pathPoints(time)} fill="none" stroke={INK.path} strokeWidth={2.25} />
          </>
        )}

        {/* The range, measured along the ground like a dimension on a drawing. */}
        {landed && (
          <g stroke={INK.position} strokeWidth={1.5}>
            <line x1={origin[0]} y1={groundY + 18} x2={px(stateAt(motion!.path, landed.t).p)[0]} y2={groundY + 18} />
            <line x1={origin[0]} y1={groundY + 12} x2={origin[0]} y2={groundY + 24} />
            <line
              x1={px(stateAt(motion!.path, landed.t).p)[0]}
              y1={groundY + 12}
              x2={px(stateAt(motion!.path, landed.t).p)[0]}
              y2={groundY + 24}
            />
          </g>
        )}

        {top && (
          <line
            {...lineTo(px(stateAt(motion!.path, top.t).p), [px(stateAt(motion!.path, top.t).p)[0], groundY])}
            stroke={INK.position}
            strokeWidth={1.25}
            strokeDasharray="4 4"
          />
        )}

        {live &&
          showDots &&
          Array.from({ length: DOTS + 1 }, (_, i) => (motion.duration * i) / DOTS)
            .filter((t) => t <= time + 1e-9)
            .map((t) => {
              const [x, y] = px(stateAt(motion.path, t).p);
              return <circle key={t} cx={x} cy={y} r={3.5} fill="var(--sheet)" stroke={INK.path} strokeWidth={1.5} />;
            })}

        {queries.map((m) => {
          const [x, y] = px(stateAt(motion!.path, m.t).p);
          return <circle key={m.label} cx={x} cy={y} r={9} fill="none" stroke={INK.position} strokeWidth={2} />;
        })}

        {!live && showVectors && <LaunchAngle at={px(launch)} angle={angle} />}

        {showVectors && showComponents && kv > 0 && (
          <g opacity={0.9}>
            {now.v.x !== 0 && (
              <Arrow from={ball} to={[tip[0], ball[1]]} color={INK.velocity} width={1.75} dashed />
            )}
            {now.v.y !== 0 && (
              <Arrow from={ball} to={[ball[0], tip[1]]} color={INK.velocity} width={1.75} dashed />
            )}
          </g>
        )}
        {showVectors && kv > 0 && <Arrow from={ball} to={tip} color={INK.velocity} width={2.75} />}
        {showVectors && <Arrow from={ball} to={[ball[0], ball[1] + 34]} color={INK.acceleration} width={2.5} />}

        <circle cx={ball[0]} cy={ball[1]} r={7.5} fill={INK.path} />
      </svg>

      <div aria-hidden className="pointer-events-none absolute inset-0 text-xs">
        {showVectors && kv > 0 && length(now.v) > 0 && (
          <Label
            at={[tip[0] + (now.v.x >= 0 ? 8 : -8), tip[1] - 8]}
            color={INK.velocity}
            anchor={now.v.x >= 0 ? "left" : "right"}
            className="tabular-nums"
          >
            <Sym>{live ? "v" : <>v<sub>0</sub></>}</Sym> = {formatNumber(length(now.v), 2)} m/s
          </Label>
        )}
        {showVectors && showComponents && kv > 0 && (
          <>
            {Math.abs(now.v.x * kv) > 28 && (
              <Label at={[(ball[0] + tip[0]) / 2, ball[1] + (now.v.y > 0 ? 12 : -12)]} color={INK.velocity} className="tabular-nums">
                <Sym>v<sub>x</sub></Sym> = {formatNumber(now.v.x, 2)}
              </Label>
            )}
            {Math.abs(now.v.y * kv) > 20 && (
              <Label
                // Outside the angle between the two components, unless that runs off the edge.
                at={[ball[0] + (yOnLeft ? -8 : 8), (ball[1] + tip[1]) / 2]}
                color={INK.velocity}
                anchor={yOnLeft ? "right" : "left"}
                className="tabular-nums"
              >
                <Sym>v<sub>y</sub></Sym> = {formatNumber(now.v.y, 2)}
              </Label>
            )}
          </>
        )}
        {showVectors && (
          <Label at={[ball[0] + 7, ball[1] + 40]} color={INK.acceleration} anchor="left">
            <Sym>g</Sym>
          </Label>
        )}
        {!live && showVectors && Math.abs(angle) > 0.02 && (
          <Label
            at={[px(launch)[0] + 46 * Math.cos(angle / 2), px(launch)[1] - 46 * Math.sin(angle / 2)]}
            color={INK.path}
            anchor="left"
          >
            <Sym>θ</Sym> = {formatAngle(angle, unit)}
          </Label>
        )}
        {height > 0 && (
          <Label at={[origin[0] - 8, (groundY + px(launch)[1]) / 2]} color="var(--muted-foreground)" anchor="right">
            <Sym>h</Sym> = {formatNumber(height, 2)} m
          </Label>
        )}
        {question === "distance" && at !== null && (
          <Label at={[px({ x: at, y: 0 })[0] + 6, 16]} color={INK.position} anchor="left">
            <Sym>x</Sym> = {formatNumber(at, 2)} m
          </Label>
        )}
        {question === "height" && at !== null && (
          <Label at={[w - 10, px({ x: 0, y: at })[1] - 10]} color={INK.position} anchor="right">
            <Sym>y</Sym> = {formatNumber(at, 2)} m
          </Label>
        )}
        {top && (
          <Label
            at={[px(stateAt(motion!.path, top.t).p)[0] + 6, (px(stateAt(motion!.path, top.t).p)[1] + groundY) / 2]}
            color={INK.position}
            anchor="left"
          >
            <Sym>H</Sym> = {formatNumber(stateAt(motion!.path, top.t).p.y, 2)} m
          </Label>
        )}
        {landed && (
          <Label
            at={[(origin[0] + px(stateAt(motion!.path, landed.t).p)[0]) / 2, groundY + 30]}
            color={INK.position}
            className="font-medium"
          >
            <Sym>R</Sym> = {formatNumber(stateAt(motion!.path, landed.t).p.x, 2)} m
          </Label>
        )}
        {queries.map((m) => {
          const p = stateAt(motion!.path, m.t).p;
          const [x, y] = px(p);
          return (
            <Label key={m.label} at={[x + 12, y - 14]} color={INK.position} anchor="left" className="tabular-nums">
              ({formatNumber(p.x, 2)}, {formatNumber(p.y, 2)})
            </Label>
          );
        })}
      </div>
    </>
  );
}

const lineTo = (a: Point, b: Point) => ({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] });

/** A small arc from the horizontal up to the launch direction. */
function LaunchAngle({ at: [x, y], angle }: { at: Point; angle: number }) {
  if (Math.abs(angle) < 0.02) return null;
  const r = 34;
  const end: Point = [x + r * Math.cos(angle), y - r * Math.sin(angle)];
  return (
    <g stroke={INK.path} strokeWidth={1.25} fill="none">
      <path d={`M${x} ${y}H${x + r + 14}`} strokeDasharray="3 3" opacity={0.6} />
      <path d={`M${x + r} ${y}A${r} ${r} 0 0 ${angle > 0 ? 0 : 1} ${end[0]} ${end[1]}`} />
    </g>
  );
}
