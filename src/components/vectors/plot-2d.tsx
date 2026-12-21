"use client";

import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";
import {
  Arrow,
  ends,
  fitView,
  Grid,
  Label,
  type Point,
  type Size,
  unitTo,
  useSize,
  type View,
} from "@/components/lab/plane";
import { Tex } from "@/components/lab/tex";
import { phase, useProgress, useSmoothed } from "@/hooks/use-motion";
import { minorDivisions, niceStep, ticks } from "@/lib/ticks";
import { formatAngle, formatNumber } from "@/lib/format";
import { add, scale, toPolar, type Vec3 } from "@/lib/vectors/math";
import type { VectorId } from "@/lib/vectors/problem";
import { scenePoints } from "@/lib/vectors/scene";
import { cn } from "@/lib/utils";
import { DRAW_MS, ink, type PlotProps } from "./plot-types";
import { ViewButton } from "./view-button";

interface Plot2DProps extends PlotProps {
  onMoveTip: (id: VectorId, x: number, y: number) => void;
  onActivate: (id: VectorId) => void;
}

export function Plot2D(props: Plot2DProps) {
  const box = useRef<HTMLDivElement>(null);
  const size = useSize(box);

  return (
    <div ref={box} className="absolute inset-0 overflow-hidden">
      {size && <Surface {...props} size={size} />}
    </div>
  );
}

function Surface({
  size,
  vectors,
  op,
  scene,
  run,
  unit,
  showComponents,
  showAngles,
  activeId,
  description,
  onMoveTip,
  onActivate,
}: Plot2DProps & { size: Size }) {
  const { w, h } = size;
  const svg = useRef<SVGSVGElement>(null);
  /** Set once the reader pans or zooms. Until then the plot fits itself to the vectors. */
  const [manual, setManual] = useState<View | null>(null);
  /** Holds the view still while a tip is being dragged. */
  const [frozen, setFrozen] = useState<View | null>(null);
  const [dragging, setDragging] = useState<VectorId | null>(null);
  const pointers = useRef(new Map<number, Point>());

  const fitted = fitView(scenePoints(vectors.map((v) => v.value), scene), size);
  const target = frozen ?? manual ?? fitted;
  const [cx, cy, logK] = useSmoothed(
    [target.cx, target.cy, Math.log(target.k)],
    manual !== null || frozen !== null,
  );
  const view: View = { cx, cy, k: Math.exp(logK) };
  const { k } = view;

  const t = useProgress(run, DRAW_MS);
  const slide = phase(t, 0, 0.5);
  const reveal = phase(t, 0.45, 1);

  const px = (p: { x: number; y: number }): Point => [w / 2 + (p.x - cx) * k, h / 2 - (p.y - cy) * k];
  const toPlot = ([sx, sy]: Point, v: View = view): Point => [
    v.cx + (sx - w / 2) / v.k,
    v.cy - (sy - h / 2) / v.k,
  ];
  const local = (e: { clientX: number; clientY: number }): Point => {
    const box = svg.current!.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };

  const zoomAt = (from: View, at: Point, factor: number): View => {
    const nextK = Math.min(1e12, Math.max(1e-9, from.k * factor));
    const [x, y] = toPlot(at, from);
    return { k: nextK, cx: x - (at[0] - w / 2) / nextK, cy: y + (at[1] - h / 2) / nextK };
  };

  // React attaches wheel listeners as passive, which cannot stop the page scrolling.
  const onWheel = useRef<(e: WheelEvent) => void>(() => {});
  useEffect(() => {
    onWheel.current = (e) => {
      e.preventDefault();
      setManual((m) => zoomAt(m ?? view, local(e), Math.exp(-e.deltaY * 0.0015)));
    };
  });
  useEffect(() => {
    const node = svg.current!;
    const handler = (e: WheelEvent) => onWheel.current(e);
    node.addEventListener("wheel", handler, { passive: false });
    return () => node.removeEventListener("wheel", handler);
  }, []);

  const step = niceStep(72 / k);
  const minor = step / minorDivisions(step);

  function onPointerDown(e: ReactPointerEvent<SVGSVGElement>) {
    if (e.button !== 0) return;
    svg.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    const id = (e.target as Element).getAttribute("data-tip") as VectorId | null;
    if (id && pointers.current.size === 1) {
      setDragging(id);
      setFrozen(view);
      onActivate(id);
    }
  }

  function onPointerMove(e: ReactPointerEvent<SVGSVGElement>) {
    const before = pointers.current.get(e.pointerId);
    if (!before) return;
    const now = local(e);

    if (dragging) {
      const snap = e.altKey ? minor / 20 : minor;
      const [x, y] = toPlot(now).map((n) => Number((Math.round(n / snap) * snap).toPrecision(10)));
      onMoveTip(dragging, x, y);
    } else if (pointers.current.size === 2) {
      const other = [...pointers.current].find(([key]) => key !== e.pointerId)![1];
      const spread = (p: Point) => Math.hypot(p[0] - other[0], p[1] - other[1]);
      const middle: Point = [(now[0] + other[0]) / 2, (now[1] + other[1]) / 2];
      setManual((m) => zoomAt(m ?? view, middle, spread(now) / Math.max(1, spread(before))));
    } else {
      const [dx, dy] = [now[0] - before[0], now[1] - before[1]];
      if (dx || dy) {
        setManual((m) => {
          const from = m ?? view;
          return { ...from, cx: from.cx - dx / from.k, cy: from.cy + dy / from.k };
        });
      }
    }
    pointers.current.set(e.pointerId, now);
  }

  function onPointerEnd(e: ReactPointerEvent<SVGSVGElement>) {
    pointers.current.delete(e.pointerId);
    if (dragging) {
      setDragging(null);
      setFrozen(null);
    }
  }

  const [left, top] = toPlot([0, 0]);
  const [right, bottom] = toPlot([w, h]);
  const origin = px({ x: 0, y: 0 });
  const solved = scene !== null;
  const crossed = op === "cross" && scene?.result ? scene.result : null;
  const result = op === "cross" ? null : (scene?.result ?? null);

  // Once there is an answer, only the vector being edited keeps its own guides.
  const detailed = vectors.filter((v) => !v.muted && (!solved || v.id === activeId));
  const directions = [...vectors.map((v) => v.value), ...(result ? [result] : [])]
    .filter((v) => v.x !== 0 || v.y !== 0)
    .map((v) => toPolar(v).theta);
  const labelled = (id: VectorId) => id === activeId || (!solved && vectors.length <= 2);

  return (
    <>
      <svg
        ref={svg}
        width={w}
        height={h}
        role="img"
        aria-label={description}
        className={cn("block touch-none select-none", dragging ? "cursor-grabbing" : "cursor-move")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <Grid
          xs={ticks(left, right, minor)}
          ys={ticks(bottom, top, minor)}
          step={step}
          px={px}
          size={size}
          origin={origin}
          showZero={!crossed}
        />

        {scene?.area && (
          <polygon
            points={[scene.area[0], add(...scene.area), scene.area[1]]
              .map((p) => px(scale(p, slide)))
              .concat([origin])
              .map((p) => p.join(","))
              .join(" ")}
            fill="var(--ink-r)"
            fillOpacity={0.1}
            stroke="var(--ink-r)"
            strokeOpacity={0.45}
            strokeDasharray="4 4"
          />
        )}

        {showComponents &&
          detailed.map((v) => (
            <ComponentGuides key={v.id} tip={px(v.value)} origin={origin} color={ink(v.id)} />
          ))}
        {showComponents && result && reveal > 0.98 && (
          <ComponentGuides tip={px(result)} origin={origin} color={ink("R")} />
        )}

        {showAngles &&
          detailed.map((v, i) => (
            <Arc
              key={v.id}
              center={origin}
              radius={arcRadius(i, v.polar.mag * k)}
              from={0}
              sweep={v.polar.mag === 0 ? 0 : v.polar.theta}
              color={ink(v.id)}
            />
          ))}
        {showAngles && result && reveal > 0.98 && (
          <Arc
            center={origin}
            radius={arcRadius(detailed.length, toPolar(result).mag * k)}
            from={0}
            sweep={toPolar(result).theta}
            color={ink("R")}
          />
        )}
        {scene?.between && (
          <Arc
            center={origin}
            radius={42}
            from={toPolar(scene.between.from).theta}
            sweep={signedTurn(scene.between.from, scene.between.to) * reveal}
            color={ink("R")}
            arrow={op === "cross"}
          />
        )}

        {scene?.closing && (
          <line
            {...ends(px(scene.closing[0]), px(scene.closing[1]))}
            stroke={ink("R")}
            strokeWidth={1.5}
            strokeDasharray="5 5"
            opacity={reveal * 0.6}
          />
        )}

        {vectors.map((v) => (
          <Arrow
            key={v.id}
            from={origin}
            to={px(v.value)}
            color={ink(v.id)}
            width={v.id === activeId ? 3.25 : 2.5}
            opacity={v.muted ? 0.3 : 1}
          />
        ))}

        {scene?.ghosts.map((ghost, i) => {
          const start = scale(ghost.from, slide);
          return (
            <Arrow
              key={`${ghost.id}${i}`}
              from={px(start)}
              to={px(add(start, ghost.value))}
              color={ink(ghost.id)}
              width={2}
              dashed
              opacity={0.85}
            />
          );
        })}

        {scene?.projection && (
          <g opacity={reveal}>
            <line
              {...ends(px(scene.projection.tip), px(scene.projection.foot))}
              stroke={ink(scene.projection.of)}
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
            <line
              {...ends(origin, px(scale(scene.projection.foot, reveal)))}
              stroke={ink("R")}
              strokeWidth={6}
              strokeLinecap="round"
              strokeOpacity={0.85}
            />
          </g>
        )}

        {result && (
          <Arrow from={origin} to={px(scale(result, reveal))} color={ink("R")} width={4} />
        )}
        {crossed && <PageMarker at={origin} z={crossed.z} opacity={reveal} />}

        {vectors.map((v) => {
          const [x, y] = px(v.value);
          return (
            <circle
              key={v.id}
              data-tip={v.id}
              cx={x}
              cy={y}
              r={18}
              className={cn(
                "fill-transparent stroke-transparent transition-[stroke] duration-150",
                dragging === v.id ? "cursor-grabbing" : "cursor-grab",
              )}
              style={{ ["--tip" as string]: ink(v.id) }}
              strokeWidth={1.5}
              stroke="transparent"
              onPointerEnter={(e) => e.currentTarget.style.setProperty("stroke", ink(v.id))}
              onPointerLeave={(e) => e.currentTarget.style.removeProperty("stroke")}
            />
          );
        })}
      </svg>

      <div aria-hidden className="pointer-events-none absolute inset-0">
        {vectors.map((v) => {
          const next = scene?.ghosts.find((g) => samePoint(g.from, v.value));
          return (
            <Label
              key={v.id}
              at={tipLabel(px(v.value), origin, next && px(add(next.from, next.value)))}
              color={ink(v.id)}
              className={cn("text-lg", v.muted && "opacity-40")}
            >
              <Tex>{`\\vec{${v.id}}`}</Tex>
            </Label>
          );
        })}

        {scene?.ghosts.map((ghost, i) => (
          <Label
            key={`${ghost.id}${i}`}
            at={sideLabel(px(ghost.from), px(add(ghost.from, ghost.value)), origin)}
            color={ink(ghost.id)}
            style={{ opacity: reveal }}
          >
            <Tex>{ghost.tex}</Tex>
          </Label>
        ))}

        {result && (result.x !== 0 || result.y !== 0) && (
          <Label
            at={sideLabel(origin, px(result), centroid(vectors.map((v) => px(v.value))))}
            color={ink("R")}
            className="text-xl"
            style={{ opacity: reveal }}
          >
            <Tex>{"\\vec{R}"}</Tex>
          </Label>
        )}
        {crossed && scene?.area && (
          <Label
            at={tipLabel(
              origin,
              px(add(...scene.area)),
              undefined,
              30,
            )}
            color={ink("R")}
            className="text-xl"
            style={{ opacity: reveal }}
          >
            <Tex>{"\\vec{R}"}</Tex>
          </Label>
        )}

        {showComponents &&
          detailed
            .filter((v) => labelled(v.id))
            .flatMap((v) => {
              const tip = px(v.value);
              const { x, y } = v.value;
              if (x === 0 || y === 0) return [];
              return [
                <Label
                  key={`${v.id}x`}
                  at={[(tip[0] + origin[0]) / 2, tip[1] + (y > 0 ? -11 : 11)]}
                  color={ink(v.id)}
                  className="text-xs"
                >
                  <Tex>{`${v.id}_x = ${formatNumber(x, 2).replace("−", "-")}`}</Tex>
                </Label>,
                <Label
                  key={`${v.id}y`}
                  at={[tip[0] + (x > 0 ? 6 : -6), (tip[1] + origin[1]) / 2]}
                  color={ink(v.id)}
                  className="text-xs"
                  anchor={x > 0 ? "left" : "right"}
                >
                  <Tex>{`${v.id}_y = ${formatNumber(y, 2).replace("−", "-")}`}</Tex>
                </Label>,
              ];
            })}

        {showAngles &&
          detailed
            .filter((v) => v.polar.mag > 0 && v.polar.theta > 0)
            .map((v) => {
              const i = detailed.indexOf(v);
              return (
                <Label
                  key={v.id}
                  at={arcLabel(origin, arcRadius(i, v.polar.mag * k), 0, v.polar.theta, directions)}
                  color={ink(v.id)}
                  className="text-xs tabular-nums"
                >
                  {formatAngle(v.polar.theta, unit)}
                </Label>
              );
            })}
        {showAngles && result && toPolar(result).theta > 0 && reveal > 0.98 && (
          <Label
            at={arcLabel(
              origin,
              arcRadius(detailed.length, toPolar(result).mag * k),
              0,
              toPolar(result).theta,
              directions,
            )}
            color={ink("R")}
            className="text-xs tabular-nums"
          >
            {formatAngle(toPolar(result).theta, unit)}
          </Label>
        )}
        {scene?.between && scene.between.angle > 0 && (
          <Label
            at={arcLabel(
              origin,
              42,
              toPolar(scene.between.from).theta,
              signedTurn(scene.between.from, scene.between.to),
              directions,
            )}
            color={ink("R")}
            className="text-sm font-medium tabular-nums"
            style={{ opacity: reveal }}
          >
            {formatAngle(scene.between.angle, unit)}
          </Label>
        )}
      </div>

      <div className="absolute right-3 bottom-3 flex items-center gap-1">
        {manual && (
          <ViewButton onClick={() => setManual(null)} className="px-2.5">
            Fit
          </ViewButton>
        )}
        <ViewButton label="Zoom out" onClick={() => setManual(zoomAt(view, [w / 2, h / 2], 1 / 1.4))}>
          −
        </ViewButton>
        <ViewButton label="Zoom in" onClick={() => setManual(zoomAt(view, [w / 2, h / 2], 1.4))}>
          +
        </ViewButton>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- geometry helpers

const samePoint = (a: Vec3, b: Vec3) => a.x === b.x && a.y === b.y;
const arcRadius = (index: number, length: number) =>
  Math.min(34 + index * 22, Math.max(20, length * 0.75));

/** Smallest turn from a to b, positive anticlockwise. */
function signedTurn(a: Vec3, b: Vec3): number {
  return Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y);
}

/** Just past the tip, leaning away from whatever arrow continues from there. */
function tipLabel(tip: Point, tail: Point, nextTip?: Point, distance = 20): Point {
  let [x, y] = unitTo(tail, tip);
  if (nextTip) {
    const [nx, ny] = unitTo(tip, nextTip);
    const [ax, ay] = [x - nx, y - ny];
    const length = Math.hypot(ax, ay);
    [x, y] = length < 0.2 ? [y, -x] : [ax / length, ay / length];
  }
  if (x === 0 && y === 0) return [tip[0] + distance * 0.7, tip[1] - distance * 0.7];
  // Step off the axis line when the arrow runs along it.
  const liftX = !nextTip && Math.abs(x) < 0.08 ? 14 : 0;
  const liftY = !nextTip && Math.abs(y) < 0.08 ? -14 : 0;
  return [tip[0] + x * distance + liftX, tip[1] + y * distance + liftY];
}

/** Beside the middle of an arrow, on the side facing away from `avoid`. */
function sideLabel(from: Point, to: Point, avoid: Point): Point {
  const [x, y] = unitTo(from, to);
  const mid: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  const facing = -y * (avoid[0] - mid[0]) + x * (avoid[1] - mid[1]);
  const side = facing > 0 ? -1 : 1;
  return [mid[0] - y * side * 18, mid[1] + x * side * 18];
}

function centroid(points: Point[]): Point {
  const sum = points.reduce<Point>((s, p) => [s[0] + p[0], s[1] + p[1]], [0, 0]);
  return [sum[0] / points.length, sum[1] / points.length];
}

/**
 * Beside an arc, in the wedge next to the arrow it ends on. No two arrows share that wedge,
 * so labels stay apart. Narrow wedges push the label outwards until the text fits.
 */
function arcLabel(
  center: Point,
  radius: number,
  start: number,
  sweep: number,
  directions: number[],
): Point {
  const turn = Math.PI * 2;
  const size = Math.abs(sweep);
  const inside = directions
    .map((d) => (((sweep < 0 ? start - d : d - start) % turn) + turn) % turn)
    .filter((d) => d < size - 1e-6);
  const from = Math.max(0, ...inside);
  const gap = size - from;
  const middle = start + Math.sign(sweep) * (from + gap / 2);
  const clear = Math.min(110, 10 / Math.max(0.05, Math.sin(Math.min(Math.PI, gap) / 2)));
  return [
    center[0] + Math.cos(middle) * Math.max(radius + 20, clear),
    center[1] - Math.sin(middle) * Math.max(radius + 13, clear),
  ];
}

// ---------------------------------------------------------------- drawing pieces

function ComponentGuides({ tip, origin, color }: { tip: Point; origin: Point; color: string }) {
  return (
    <path
      d={`M${origin[0]} ${tip[1]}H${tip[0]}V${origin[1]}`}
      stroke={color}
      strokeWidth={1.25}
      strokeDasharray="2 4"
      strokeLinecap="round"
      fill="none"
      opacity={0.8}
    />
  );
}

function Arc({
  center,
  radius,
  from,
  sweep,
  color,
  arrow = false,
}: {
  center: Point;
  radius: number;
  from: number;
  sweep: number;
  color: string;
  arrow?: boolean;
}) {
  if (Math.abs(sweep) < 1e-3) return null;
  const at = (angle: number, r = radius): Point => [
    center[0] + Math.cos(angle) * r,
    center[1] - Math.sin(angle) * r,
  ];
  const right = Math.abs(Math.abs(sweep) - Math.PI / 2) < 1e-6 && !arrow;
  const d = right
    ? `M${at(from, radius * 0.5)}L${at(from + sweep / 2, radius * 0.5 * Math.SQRT2)}L${at(from + sweep, radius * 0.5)}`
    : `M${at(from)}A${radius} ${radius} 0 ${Math.abs(sweep) > Math.PI ? 1 : 0} ${sweep > 0 ? 0 : 1} ${at(from + sweep)}`;

  const tip = at(from + sweep);
  const back = from + sweep - Math.sign(sweep) * Math.min(Math.abs(sweep), 9 / radius);
  return (
    <g stroke={color} fill="none" strokeWidth={1.5}>
      <path d={d} />
      {arrow && (
        <path d={`M${at(back, radius + 5)}L${tip}L${at(back, radius - 5)}`} strokeLinejoin="round" />
      )}
    </g>
  );
}

/** ⊙ for out of the page, ⊗ for into it. */
function PageMarker({ at: [x, y], z, opacity }: { at: Point; z: number; opacity: number }) {
  const r = 12;
  const d = r * Math.SQRT1_2;
  return (
    <g opacity={opacity} stroke={ink("R")} strokeWidth={2.5}>
      <circle cx={x} cy={y} r={r} fill="var(--sheet)" />
      {z > 0 && <circle cx={x} cy={y} r={2.5} fill={ink("R")} />}
      {z < 0 && <path d={`M${x - d} ${y - d}L${x + d} ${y + d}M${x + d} ${y - d}L${x - d} ${y + d}`} />}
    </g>
  );
}
