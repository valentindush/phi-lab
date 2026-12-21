"use client";

import { useId, useRef } from "react";
import { ends, Label, type Point, type Size, useSize } from "@/components/lab/plane";
import { formatNumber } from "@/lib/format";
import type { Moment } from "@/lib/motion/kinematics";
import { niceStep, ticks } from "@/lib/ticks";
import { INK, Sym } from "./inks";

/** Something you were given, drawn as a dashed guide the answer has to pass through. */
export type GraphHint =
  | { kind: "level"; value: number; label: string }
  | { kind: "point"; t: number; value: number }
  | { kind: "moment"; t: number; label: string };

export interface GraphPanel {
  key: string;
  /** The quantity's symbol, such as "x" or "v_y", in plain text. */
  symbol: React.ReactNode;
  unit: string;
  color: string;
  /** The value at each time. Null when the numbers have no answer. */
  at: ((t: number) => number) | null;
  /** The rate of change at each time, drawn as a tangent at the cursor. */
  slope?: (t: number) => number;
  slopeColor?: string;
  /** Shade the area under the curve, and say what that area is. */
  area?: React.ReactNode;
  hints: GraphHint[];
}

/**
 * Each quantity against time, one small graph apiece, all sharing the clock. Before Compute they
 * show only what you gave; after it they draw the curves up to the current time.
 */
export function Graphs({
  panels,
  duration,
  time,
  reveal,
  moments,
}: {
  panels: GraphPanel[];
  duration: number;
  time: number;
  reveal: boolean;
  moments: Moment[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const size = useSize(box);

  const layout = size && arrange(panels.length, size);

  return (
    <div ref={box} className="absolute inset-0">
      {size &&
        layout &&
        panels.map((panel, i) => {
          const col = i % layout.cols;
          const row = Math.floor(i / layout.cols);
          return (
            <div
              key={panel.key}
              className="absolute overflow-hidden"
              style={{
                left: col * layout.w,
                top: row * layout.h,
                width: layout.w,
                height: layout.h,
              }}
            >
              <Graph
                panel={panel}
                size={{ w: layout.w, h: layout.h }}
                duration={duration}
                time={time}
                reveal={reveal}
                moments={reveal ? moments : []}
              />
            </div>
          );
        })}
    </div>
  );
}

/** Columns that give each graph the most room, preferring wide, short graphs. */
function arrange(count: number, { w, h }: Size) {
  let best = { cols: 1, score: -1 };
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    // Empty cells are wasted room, so a full grid beats a slightly bigger one with holes.
    const score = Math.min(w / cols, (h / rows) * 2.4) * (count / (cols * rows));
    if (score > best.score + 1) best = { cols, score };
  }
  const rows = Math.ceil(count / best.cols);
  return { cols: best.cols, w: w / best.cols, h: h / rows };
}

const M = { left: 48, right: 14, top: 26, bottom: 22 };

function Graph({
  panel,
  size: { w, h },
  duration,
  time,
  reveal,
  moments,
}: {
  panel: GraphPanel;
  size: Size;
  duration: number;
  time: number;
  reveal: boolean;
  moments: Moment[];
}) {
  const { at, hints, color } = panel;
  // Ids can contain characters that url(#…) does not accept.
  const clip = `clip${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const span = duration > 0 ? duration : 1;
  const plotW = Math.max(10, w - M.left - M.right);
  const plotH = Math.max(10, h - M.top - M.bottom);

  // The vertical range covers the whole motion and every hint, so it holds still while playing.
  const values = [0];
  if (at) for (let i = 0; i <= 80; i++) values.push(at((span * i) / 80));
  for (const hint of hints) if (hint.kind !== "moment") values.push(hint.value);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < 1e-9 * Math.max(1, Math.abs(hi))) {
    lo -= 1;
    hi += 1;
  }
  // A little room past the extremes, so a curve never runs along the frame. Zero stays the edge.
  const room = (hi - lo) * 0.04;
  if (lo < 0) lo -= room;
  if (hi > 0) hi += room;
  const step = niceStep((hi - lo) / (plotH > 150 ? 4 : plotH > 80 ? 2 : 1));
  lo = Math.floor(lo / step + 1e-9) * step;
  hi = Math.ceil(hi / step - 1e-9) * step;

  const X = (t: number) => M.left + (t / span) * plotW;
  const Y = (v: number) => M.top + ((hi - v) / (hi - lo)) * plotH;

  const tStep = niceStep(span / Math.max(2, Math.floor(plotW / 64)));
  const tTicks = ticks(0, span, tStep);
  const yTicks = ticks(lo, hi, step);
  const until = Math.min(time, span);

  const curve: Point[] = [];
  if (at && reveal) {
    const samples = 180;
    for (let i = 0; i <= samples; i++) {
      const t = (span * i) / samples;
      if (t > until) break;
      curve.push([X(t), Y(at(t))]);
    }
    curve.push([X(until), Y(at(until))]);
  }
  const line = curve.map((p) => p.join(",")).join(" ");
  const now = at && reveal ? at(until) : null;

  const tangent = (() => {
    if (!panel.slope || now === null) return null;
    const half = span * 0.14;
    const m = panel.slope(until);
    return ends([X(until - half), Y(now - m * half)], [X(until + half), Y(now + m * half)]);
  })();

  return (
    <>
      <svg width={w} height={h} className="block" aria-hidden>
        <defs>
          <clipPath id={clip}>
            <rect x={M.left} y={M.top - 2} width={plotW + 2} height={plotH + 4} />
          </clipPath>
        </defs>
        <g stroke="var(--grid-minor)">
          {yTicks.map((v) => (
            <line key={`y${v}`} {...ends([M.left, Y(v)], [M.left + plotW, Y(v)])} />
          ))}
          {tTicks.map((t) => (
            <line key={`t${t}`} {...ends([X(t), M.top], [X(t), M.top + plotH])} />
          ))}
        </g>
        <path
          d={`M${M.left} ${M.top}V${M.top + plotH}M${M.left} ${Y(0)}H${M.left + plotW}`}
          stroke="var(--grid-axis)"
          strokeWidth={1.25}
          fill="none"
        />
        <g className="plot-tick">
          {yTicks.map((v) => (
            <text key={v} x={M.left - 6} y={Y(v) + 4} textAnchor="end">
              {formatNumber(v)}
            </text>
          ))}
          {tTicks
            .filter((t) => t > 0)
            .map((t) => (
              <text key={t} x={X(t)} y={h - 6} textAnchor="middle">
                {formatNumber(t)}
              </text>
            ))}
          <text x={M.left - 6} y={h - 6} textAnchor="end">
            t (s)
          </text>
        </g>

        <g clipPath={`url(#${clip})`}>
          {hints.map((hint, i) =>
            hint.kind === "level" ? (
              <line
                key={i}
                {...ends([M.left, Y(hint.value)], [M.left + plotW, Y(hint.value)])}
                stroke={color}
                strokeWidth={1.25}
                strokeDasharray="5 4"
                opacity={0.75}
              />
            ) : hint.kind === "moment" ? (
              <line
                key={i}
                {...ends([X(hint.t), M.top], [X(hint.t), M.top + plotH])}
                stroke={INK.path}
                strokeWidth={1.25}
                strokeDasharray="5 4"
                opacity={0.5}
              />
            ) : null,
          )}
          {moments.map((m) => (
            <line
              key={`${m.label}${m.t}`}
              {...ends([X(m.t), M.top], [X(m.t), M.top + plotH])}
              stroke={INK.path}
              strokeWidth={1}
              strokeDasharray="2 4"
              opacity={0.45}
            />
          ))}

          {panel.area && curve.length > 1 && (
            <polygon
              points={`${X(0)},${Y(0)} ${line} ${X(until)},${Y(0)}`}
              fill={color}
              fillOpacity={0.13}
            />
          )}
          {curve.length > 1 && (
            <polyline points={line} fill="none" stroke={color} strokeWidth={2.25} strokeLinejoin="round" />
          )}
          {tangent && (
            <line {...tangent} stroke={panel.slopeColor} strokeWidth={1.5} strokeDasharray="6 4" />
          )}
          {now !== null && (
            <line
              {...ends([X(until), M.top], [X(until), M.top + plotH])}
              stroke={INK.path}
              strokeWidth={1}
              opacity={0.35}
            />
          )}
          {hints.map((hint, i) =>
            hint.kind === "point" ? (
              <circle
                key={i}
                cx={X(hint.t)}
                cy={Y(hint.value)}
                r={4.5}
                fill="var(--sheet)"
                stroke={color}
                strokeWidth={1.75}
              />
            ) : null,
          )}
          {now !== null && <circle cx={X(until)} cy={Y(now)} r={4.5} fill={color} />}
        </g>
      </svg>

      <div aria-hidden className="pointer-events-none absolute inset-0 text-sm">
        <Label at={[M.left + 2, 12]} color={color} anchor="left" className="font-medium">
          <Sym>{panel.symbol}</Sym> <span className="font-normal text-muted-foreground">({panel.unit})</span>
          {panel.area && reveal && (
            <span className="ml-2 text-xs font-normal">shaded area = {panel.area}</span>
          )}
        </Label>
        {/* Once the curve is drawn it carries its own value, so the given values step back. */}
        {!reveal &&
          hints.map((hint, i) =>
          hint.kind === "level" ? (
            <Label
              key={i}
              at={[M.left + plotW - 2, Y(hint.value) - 9]}
              color={color}
              anchor="right"
              className="text-xs"
            >
              {hint.label}
            </Label>
          ) : hint.kind === "moment" ? (
            <Label
              key={i}
              at={[X(hint.t) + (X(hint.t) > M.left + plotW * 0.8 ? -4 : 4), M.top + 6]}
              color={INK.path}
              anchor={X(hint.t) > M.left + plotW * 0.8 ? "right" : "left"}
              className="text-xs"
            >
              {hint.label}
            </Label>
          ) : null,
        )}
        {moments.map((m) => (
          <Label
            key={`${m.label}${m.t}`}
            at={[X(m.t) + (X(m.t) > M.left + plotW * 0.92 ? -3 : 0), M.top + plotH - 8]}
            color="var(--muted-foreground)"
            anchor={X(m.t) > M.left + plotW * 0.92 ? "right" : "center"}
            className="text-xs"
          >
            {m.label}
          </Label>
        ))}
        {now !== null && (
          <Label
            at={[X(until) + (X(until) > M.left + plotW * 0.75 ? -8 : 8), Y(now) - 12]}
            color={color}
            anchor={X(until) > M.left + plotW * 0.75 ? "right" : "left"}
            className="text-xs font-medium tabular-nums"
          >
            {formatNumber(now, 2)}
          </Label>
        )}
      </div>
    </>
  );
}
