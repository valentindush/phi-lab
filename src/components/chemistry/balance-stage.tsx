"use client";

import { useRef } from "react";
import { type Size, useSize } from "@/components/lab/plane";
import { Tex } from "@/components/lab/tex";
import { type BalanceSolution, rowsOf, tally, typedCoefficients } from "@/lib/chemistry/balance";
import { type Equation, equationTex, parseEquation, type Term } from "@/lib/chemistry/equation";
import { signedCharge } from "@/lib/chemistry/formula";
import type { BalanceProblem } from "@/lib/chemistry/problem";
import { cn } from "@/lib/utils";
import { type AtomInk, ClusterShape, type Cluster, clusterOf, elementInks, FormulaText } from "./atoms";
import { BenchMessage } from "./mass-stage";

export type BalanceView = "particles" | "count";

export function BalanceStage({
  problem,
  answer,
  run,
  view,
}: {
  problem: BalanceProblem;
  /** The current answer, or null before Compute and while stale. */
  answer: BalanceSolution | null;
  run: number;
  /** On a phone only one half shows. */
  view: BalanceView;
}) {
  const parsed = parseEquation(problem.equation);
  if (!parsed.ok) return <BenchMessage title="Nothing to draw yet">{parsed.error}</BenchMessage>;
  const equation = parsed.equation;
  const solved = answer?.balance?.coefficients ?? null;
  const coefficients = solved ?? typedCoefficients(equation);
  const symbols = rowsOf(equation)
    .map((r) => r.label)
    .filter((l) => l !== "charge");
  const inks = elementInks(symbols);

  return (
    <div className="pad absolute inset-0 flex flex-col">
      <div className="shrink-0 overflow-x-auto px-4 pt-4 pb-1 text-center text-xl">
        <Tex>{equationTex(equation, coefficients)}</Tex>
        <p className="mt-1 text-xs text-muted-foreground">
          {solved
            ? "Balanced: the smallest whole numbers that make every atom match."
            : answer
              ? "These can’t be balanced. The solution explains why."
              : "Your numbers in front, or 1 where there are none. Edit them, or press Compute."}
        </p>
      </div>
      <div className={cn("relative min-h-0 flex-1", view === "count" && "max-lg:hidden")}>
        <Particles equation={equation} coefficients={coefficients} inks={inks} run={solved ? run : 0} />
      </div>
      <div
        className={cn(
          "shrink-0 overflow-y-auto border-t bg-background/85 px-4 py-3 lg:max-h-[40%]",
          view === "particles" && "max-lg:hidden",
          view === "count" && "max-lg:flex-1",
        )}
      >
        <Ledger equation={equation} coefficients={coefficients} inks={inks} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- particle diagram

interface Item {
  term: Term;
  index: number;
  cluster: Cluster;
  count: number;
}

interface Placed {
  item: Item;
  /** Per drawn molecule: centre in px. */
  spots: { x: number; y: number }[];
  /** Too many to draw one by one: one molecule and a "× n". */
  compact: boolean;
  labelY: number;
}

const LABEL = 58;
const MIN_R = 4.5;
const MAX_R = 24;

/** Lay out one side's molecules in rows, one row (or more) per substance, at atom radius r. */
function layout(items: Item[], width: number, r: number, compactAll: boolean) {
  const gap = r * 0.9;
  const rowGap = Math.max(10, r * 1.2);
  const avail = Math.max(1, width - LABEL);
  let y = 0;
  let wide = false;
  const placed: Placed[] = items.map((item) => {
    const w = item.cluster.rx * 2 * r;
    const h = item.cluster.ry * 2 * r;
    wide ||= w > avail;
    const perLine = Math.max(1, Math.floor((avail + gap) / (w + gap)));
    const compact = compactAll && item.count > perLine;
    const drawn = compact ? 1 : item.count;
    const lines = Math.ceil(drawn / perLine);
    const spots = Array.from({ length: drawn }, (_, k) => ({
      x: LABEL + (k % perLine) * (w + gap) + w / 2,
      y: y + Math.floor(k / perLine) * (h + gap) + h / 2,
    }));
    const rowH = lines * h + (lines - 1) * gap;
    const result = { item, spots, compact, labelY: y + Math.min(rowH, h) / 2 };
    y += rowH + rowGap;
    return result;
  });
  return { placed, height: Math.max(0, y - rowGap), r, wide };
}

/** The largest atoms for which both sides fit, as a column of two panels or side by side. */
function fit(sides: Item[][], panel: Size) {
  for (const compactAll of [false, true]) {
    for (let r = MAX_R; r >= MIN_R; r -= 0.5) {
      const laid = sides.map((items) => layout(items, panel.w, r, compactAll));
      if (laid.every((l) => l.height <= panel.h && !l.wide)) return laid;
    }
  }
  return sides.map((items) => layout(items, panel.w, MIN_R, true));
}

function Particles({
  equation,
  coefficients,
  inks,
  run,
}: {
  equation: Equation;
  coefficients: number[];
  inks: Record<string, AtomInk>;
  run: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const size = useSize(ref);

  const items = equation.terms.map((term, index) => ({
    term,
    index,
    cluster: clusterOf(term.formula.atoms.length ? term.formula.atoms : [["e", 1]]),
    count: coefficients[index],
  }));
  const sides = [items.filter((i) => i.term.side === "left"), items.filter((i) => i.term.side === "right")];

  let content = null;
  if (size) {
    const pad = 14;
    const head = 22;
    const arrow = 60;
    // Side by side when wide, one above the other when tall: whichever gives bigger atoms.
    const across = { w: (size.w - 2 * pad - arrow) / 2, h: size.h - 2 * pad - head };
    const down = { w: size.w - 2 * pad, h: (size.h - 2 * pad - arrow - 2 * head) / 2 };
    const a = fit(sides, across);
    const d = fit(sides, down);
    const sideways = a[0].r * (a.some((l) => l.placed.some((p) => p.compact)) ? 0.6 : 1) >= d[0].r * (d.some((l) => l.placed.some((p) => p.compact)) ? 0.6 : 1);
    const laid = sideways ? a : d;
    const panel = sideways ? across : down;
    const origin = (s: number) =>
      sideways
        ? { x: pad + s * (panel.w + arrow), y: pad + head }
        : { x: pad, y: pad + head + s * (panel.h + arrow + head) };

    content = (
      <svg width={size.w} height={size.h} className="absolute inset-0" aria-hidden>
        {laid.map((side, s) => {
          const o = origin(s);
          // Both sides start at the same height, so their titles line up.
          const tallest = sideways ? Math.max(...laid.map((l) => l.height)) : side.height;
          const top = o.y + Math.max(0, (panel.h - tallest) / 2);
          return (
            <g key={s}>
              <text x={o.x} y={top - Math.max(12, side.r)} className="text-xs" fill="var(--muted-foreground)">
                {s === 0 ? "What reacts" : "What forms"}
              </text>
              {side.placed.map(({ item, spots, compact, labelY }) => (
                <g key={item.index}>
                  <FormulaText
                    plain={`${item.count} ${item.term.formula.plain}`}
                    x={o.x}
                    y={top + labelY}
                    dy="0.35em"
                    fill="var(--foreground)"
                    className="text-sm font-semibold"
                  />
                  {spots.map((spot, k) => (
                    <ClusterShape
                      key={`${run}-${k}`}
                      cluster={item.cluster}
                      x={o.x + spot.x}
                      y={top + spot.y}
                      r={side.r}
                      inks={inks}
                      className={run ? "atom-pop" : undefined}
                      style={run ? { animationDelay: `${Math.min(k, 30) * 28 + item.index * 60}ms` } : undefined}
                    />
                  ))}
                  {compact && (
                    <text
                      x={o.x + spots[0].x + item.cluster.rx * side.r + 8}
                      y={top + spots[0].y}
                      dy="0.35em"
                      fill="var(--foreground)"
                      className="text-sm"
                    >
                      × {item.count}
                    </text>
                  )}
                </g>
              ))}
            </g>
          );
        })}
        <ArrowMark
          at={sideways ? { x: pad + panel.w + arrow / 2, y: pad + head + panel.h / 2 } : { x: size.w / 2, y: pad + head + panel.h + arrow / 2 + head / 2 }}
          down={!sideways}
          both={equation.arrow === "both"}
        />
      </svg>
    );
  }

  return (
    <div ref={ref} className="absolute inset-0" role="img" aria-label={particlesLabel(equation, coefficients)}>
      {content}
    </div>
  );
}

function ArrowMark({ at, down, both }: { at: { x: number; y: number }; down: boolean; both: boolean }) {
  const len = 11;
  const path = down
    ? `M${at.x} ${at.y - len}V${at.y + len}M${at.x - 5} ${at.y + len - 6}L${at.x} ${at.y + len}L${at.x + 5} ${at.y + len - 6}`
    : `M${at.x - len} ${at.y}H${at.x + len}M${at.x + len - 6} ${at.y - 5}L${at.x + len} ${at.y}L${at.x + len - 6} ${at.y + 5}`;
  const back = down
    ? `M${at.x - 5} ${at.y - len + 6}L${at.x} ${at.y - len}L${at.x + 5} ${at.y - len + 6}`
    : `M${at.x - len + 6} ${at.y - 5}L${at.x - len} ${at.y}L${at.x - len + 6} ${at.y + 5}`;
  return (
    <path d={both ? `${path}${back}` : path} fill="none" stroke="var(--foreground)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  );
}

function particlesLabel(equation: Equation, coefficients: number[]) {
  const side = (s: Term["side"]) =>
    equation.terms
      .map((t, i) => ({ t, n: coefficients[i] }))
      .filter(({ t }) => t.side === s)
      .map(({ t, n }) => `${n} of ${t.formula.plain}`)
      .join(", ");
  return `Particles. Reacting: ${side("left")}. Forming: ${side("right")}.`;
}

// ---------------------------------------------------------------- atom ledger

/** Each element's atoms on the left and right, as bars that meet in the middle. */
function Ledger({
  equation,
  coefficients,
  inks,
}: {
  equation: Equation;
  coefficients: number[];
  inks: Record<string, AtomInk>;
}) {
  const rows = tally(equation, rowsOf(equation), coefficients);
  const atoms = rows.filter((r) => r.label !== "charge");
  const most = Math.max(1, ...atoms.flatMap((r) => [r.left, r.right]));
  const off = rows.filter((r) => r.left !== r.right);

  return (
    <section aria-labelledby="ledger-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 id="ledger-heading" className="text-sm font-semibold">
          Atoms on each side
        </h3>
        <p className={cn("text-sm", off.length ? "text-destructive" : "text-muted-foreground")}>
          {off.length === 0
            ? "Every element matches."
            : `${listOf(off.map((r) => (r.label === "charge" ? "The charge" : r.label)))} ${off.length === 1 ? "doesn’t" : "don’t"} match yet.`}
        </p>
      </div>
      <table className="mt-2 w-full table-fixed border-collapse text-sm">
        <thead className="sr-only">
          <tr>
            <th>Element</th>
            <th>Left</th>
            <th>Match</th>
            <th>Right</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const same = row.left === row.right;
            const charge = row.label === "charge";
            return (
              <tr key={row.label} className="h-7">
                <th scope="row" className="w-14 pr-2 text-left font-semibold">
                  {charge ? (
                    <span className="font-normal text-muted-foreground">charge</span>
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <span
                        aria-hidden
                        className="size-2.5 shrink-0 rounded-full border"
                        style={{ background: inks[row.label].fill, borderColor: inks[row.label].stroke }}
                      />
                      {row.label}
                    </span>
                  )}
                </th>
                <td>
                  <div className="flex items-center justify-end gap-2">
                    <span className="tabular-nums">{charge ? signedCharge(row.left) : row.left}</span>
                    {!charge && <Bar value={row.left} most={most} ink={inks[row.label]} side="left" />}
                  </div>
                </td>
                <td className={cn("w-8 text-center text-base", same ? "text-muted-foreground" : "font-semibold text-destructive")}>
                  {same ? "=" : "≠"}
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    {!charge && <Bar value={row.right} most={most} ink={inks[row.label]} side="right" />}
                    <span className="tabular-nums">{charge ? signedCharge(row.right) : row.right}</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

const listOf = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : items[0];

function Bar({ value, most, ink, side }: { value: number; most: number; ink: AtomInk; side: "left" | "right" }) {
  return (
    <span className="relative h-3.5 w-[min(100%,14rem)] max-w-[calc(100%-2.5rem)]">
      <span
        className={cn(
          "absolute inset-y-0 rounded-[2px] border transition-[width] duration-500 ease-out",
          side === "left" ? "right-0" : "left-0",
        )}
        style={{ width: `${(value / most) * 100}%`, background: ink.fill, borderColor: ink.stroke }}
      />
    </span>
  );
}
