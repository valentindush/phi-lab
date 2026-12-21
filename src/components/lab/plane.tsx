"use client";

import { type RefObject, useEffect, useState } from "react";
import { useSmoothed } from "@/hooks/use-motion";
import { formatNumber } from "@/lib/format";
import { niceStep } from "@/lib/ticks";
import { cn } from "@/lib/utils";

/** Drawing pieces for flat plots on squared paper: the grid, arrows and labels. */

export type Point = [number, number];

export interface XY {
  x: number;
  y: number;
}

export interface Size {
  w: number;
  h: number;
}

/** Centre of the view in plot units, and pixels per unit. */
export interface View {
  cx: number;
  cy: number;
  k: number;
}

/** The size of an element, kept up to date. Null until it has been measured. */
export function useSize(ref: RefObject<HTMLElement | null>): Size | null {
  const [size, setSize] = useState<Size | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      if (w > 0 && h > 0) setSize({ w, h });
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

export const ends = (a: Point, b: Point) => ({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] });

export function unitTo(a: Point, b: Point): Point {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return d < 1e-6 ? [0, 0] : [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
}

/**
 * Frame the points with equal scales on both axes. Edges round outwards to whole grid steps,
 * so small edits do not nudge the whole plot. `pad` is the margin in pixels.
 */
export function fitView(points: XY[], { w, h }: Size, pad = Math.min(64, w * 0.12, h * 0.16)): View {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  let [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  let [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const span = Math.max(x1 - x0, y1 - y0) || 2;
  const step = niceStep(span / 8);
  x0 = Math.floor(x0 / step) * step;
  x1 = Math.ceil(x1 / step) * step;
  y0 = Math.floor(y0 / step) * step;
  y1 = Math.ceil(y1 / step) * step;

  const k = Math.min(
    (w - 2 * pad) / Math.max(x1 - x0, step * 2),
    (h - 2 * pad) / Math.max(y1 - y0, step * 2),
  );
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k };
}

export function Label({
  at,
  color,
  anchor = "center",
  className,
  style,
  children,
}: {
  at: Point;
  color: string;
  anchor?: "center" | "left" | "right";
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const shift = { center: "-50%", left: "0%", right: "-100%" }[anchor];
  return (
    <span
      className={cn("plot-label absolute top-0 left-0 leading-none whitespace-nowrap", className)}
      style={{
        color,
        transform: `translate(${at[0]}px, ${at[1]}px) translate(${shift}, -50%)`,
        ...style,
      }}
    >
      {children}
    </span>
  );
}

export function Grid({
  xs,
  ys,
  step,
  px,
  size: { w, h },
  origin,
  showZero = true,
  names = ["x", "y"],
}: {
  xs: number[];
  ys: number[];
  step: number;
  px: (p: XY) => Point;
  size: Size;
  origin: Point;
  showZero?: boolean;
  names?: [string, string];
}) {
  const isMajor = (n: number) => Math.abs(n / step - Math.round(n / step)) < 1e-6;
  const at = (n: number) => px({ x: n, y: n });
  const lines = (major: boolean) =>
    [
      ...xs.filter((n) => isMajor(n) === major).map((n) => `M${at(n)[0]} 0V${h}`),
      ...ys.filter((n) => isMajor(n) === major).map((n) => `M0 ${at(n)[1]}H${w}`),
    ].join("");

  // Keep the numbers in view when the axes themselves are off screen.
  const labelY = Math.min(h - 10, Math.max(14, origin[1] + 15));
  const labelX = Math.min(w - 8, Math.max(26, origin[0] - 7));

  return (
    <g>
      <path d={lines(false)} stroke="var(--grid-minor)" fill="none" />
      <path d={lines(true)} stroke="var(--grid-major)" fill="none" />
      <path
        d={`M${origin[0]} 0V${h}M0 ${origin[1]}H${w}`}
        stroke="var(--grid-axis)"
        strokeWidth={1.5}
        fill="none"
      />
      <g className="plot-tick">
        {xs
          .filter((n) => isMajor(n) && n !== 0)
          .map((n) => (
            <text key={n} x={at(n)[0]} y={labelY} textAnchor="middle">
              {formatNumber(n)}
            </text>
          ))}
        {ys
          .filter((n) => isMajor(n) && n !== 0)
          .map((n) => (
            <text key={n} x={labelX} y={at(n)[1] + 4} textAnchor="end">
              {formatNumber(n)}
            </text>
          ))}
        {showZero && (
          <text x={labelX} y={labelY} textAnchor="end">
            0
          </text>
        )}
        <text x={w - 14} y={origin[1] - 9} className="plot-axis-name">
          {names[0]}
        </text>
        <text x={origin[0] + 10} y={18} className="plot-axis-name">
          {names[1]}
        </text>
      </g>
    </g>
  );
}

export function Arrow({
  from,
  to,
  color,
  width,
  dashed = false,
  opacity = 1,
}: {
  from: Point;
  to: Point;
  color: string;
  width: number;
  dashed?: boolean;
  opacity?: number;
}) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (length < 2) {
    return <circle cx={from[0]} cy={from[1]} r={width + 1.5} fill={color} opacity={opacity} />;
  }
  const [x, y] = unitTo(from, to);
  const head = Math.min(length, 8 + width * 2.2);
  const half = head * 0.38;
  const base: Point = [to[0] - x * head, to[1] - y * head];
  return (
    <g opacity={opacity}>
      <line
        {...ends(from, [base[0] + x, base[1] + y])}
        stroke={color}
        strokeWidth={width}
        strokeDasharray={dashed ? "7 5" : undefined}
      />
      <polygon
        points={`${to.join(",")} ${base[0] - y * half},${base[1] + x * half} ${base[0] + y * half},${base[1] - x * half}`}
        fill={color}
      />
    </g>
  );
}

/**
 * A view fitted to the points that glides to its new fit instead of jumping. Returns the view and
 * the mapping from plot units to pixels.
 */
export function useFittedView(points: XY[], size: Size, pad?: number) {
  const target = fitView(points, size, pad);
  const [cx, cy, logK] = useSmoothed([target.cx, target.cy, Math.log(target.k)]);
  const k = Math.exp(logK);
  const { w, h } = size;
  const px = (p: XY): Point => [w / 2 + (p.x - cx) * k, h / 2 - (p.y - cy) * k];
  const toPlot = ([sx, sy]: Point): XY => ({ x: cx + (sx - w / 2) / k, y: cy - (sy - h / 2) / k });
  return { view: { cx, cy, k }, px, toPlot };
}
