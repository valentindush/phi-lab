"use client";

import { useId, useRef } from "react";
import { useSize } from "@/components/lab/plane";
import { Tex } from "@/components/lab/tex";
import { PlayBar, usePlayback } from "@/components/motion/playback";
import { type AmountsSolution, setUp, type SpeciesAmount, toMoles } from "@/lib/chemistry/amounts";
import { equationTex } from "@/lib/chemistry/equation";
import type { AmountsProblem } from "@/lib/chemistry/problem";
import { formatNumber } from "@/lib/format";
import { FormulaText } from "./atoms";
import { BenchMessage } from "./mass-stage";

export type AmountView = "mol" | "g";

/** Before Compute: what you have, as bars. After: the reaction runs, draining reactants into products. */
export function AmountsStage({
  problem,
  answer,
  run,
  unit,
}: {
  problem: AmountsProblem;
  answer: AmountsSolution | null;
  run: number;
  unit: AmountView;
}) {
  const setup = setUp(problem);
  const reveal = answer !== null && !answer.impossible;
  const playback = usePlayback(reveal ? 1 : 0, run);
  if (!setup.ok) return <BenchMessage title="Nothing to react yet">{setup.error}</BenchMessage>;

  const species = reveal ? answer.species : setup.species;
  const target =
    problem.question === "make" && problem.target
      ? species.find((s) => s.term.formula.key === problem.target!.key) ?? null
      : null;
  const targetMoles = target && problem.target ? toMoles(problem.target, target.molar) : null;

  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="pad shrink-0 overflow-x-auto border-b px-4 py-3 text-center text-lg">
        <Tex>{equationTex(setup.equation, setup.coefficients)}</Tex>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {setup.equation.terms.some((t, i) => (t.typed ?? 1) !== setup.coefficients[i])
            ? "Balanced first. The numbers give the ratio in moles."
            : "The numbers give the ratio in moles."}
        </p>
      </div>
      <div className="pad relative min-h-0 flex-1">
        <Bars
          species={species}
          progress={reveal ? playback.time : 0}
          reveal={reveal}
          limiting={reveal ? answer.limiting : null}
          question={problem.question}
          targetMoles={targetMoles}
          target={target}
          unit={unit}
        />
      </div>
      <PlayBar
        playback={playback}
        duration={1}
        enabled={reveal}
        label="How far the reaction has gone"
        valueText={(t) => `${Math.round(t * 100)} percent`}
        readout={(t) => `${Math.round(t * 100)}% done`}
        idle="Press Compute to run the reaction."
        showRate={false}
      />
    </div>
  );
}

const READING = "fill-[var(--foreground)] text-[0.8125rem] tabular-nums";

function Bars({
  species,
  progress,
  reveal,
  limiting,
  question,
  target,
  targetMoles,
  unit,
}: {
  species: SpeciesAmount[];
  progress: number;
  reveal: boolean;
  limiting: number | null;
  question: AmountsProblem["question"];
  target: SpeciesAmount | null;
  targetMoles: number | null;
  unit: AmountView;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const size = useSize(ref);
  const hatch = `hatch-${useId().replace(/:/g, "")}`;

  const show = (s: SpeciesAmount, moles: number) => (unit === "g" ? moles * s.molar : moles);
  const label = (value: number) => {
    const shown = formatNumber(value, value >= 100 ? 1 : 3);
    return unit === "g" ? (value >= 999.5 ? `${formatNumber(value / 1000, 3)} kg` : `${shown} g`) : `${shown} mol`;
  };

  /** What the bar shows now, null when unknown (in excess, or not yet worked out). */
  const now = (s: SpeciesAmount): number | null => {
    if (!reveal) {
      if (s.term.side === "left") return question === "react" ? s.start : null;
      return null;
    }
    if (s.term.side === "right") return s.change * progress;
    return s.start === null ? null : Math.max(0, s.start - s.change * progress);
  };

  const scaleValues = species.flatMap((s) => {
    const values = [now(s), reveal ? s.start : null, reveal ? s.change : null, s === target ? targetMoles : null];
    return values.filter((v): v is number => v !== null).map((v) => show(s, v));
  });
  const top = Math.max(1e-12, ...scaleValues);

  let content = null;
  if (size) {
    const left = species.filter((s) => s.term.side === "left");
    const right = species.filter((s) => s.term.side === "right");
    const padX = 20;
    const gapArrow = 44;
    const head = 34;
    const foot = 58;
    const chartH = Math.max(40, size.h - head - foot);
    const col = Math.min(120, (size.w - 2 * padX - gapArrow) / species.length);
    const barW = Math.min(64, col * 0.58);
    const totalW = col * species.length + gapArrow;
    const x0 = (size.w - totalW) / 2;
    const base = head + chartH;
    const height = (value: number) => (value / top) * chartH * 0.86;
    const xOf = (s: SpeciesAmount) => {
      const i = species.indexOf(s);
      return x0 + i * col + (s.term.side === "right" ? gapArrow : 0) + col / 2;
    };

    content = (
      <svg width={size.w} height={size.h} className="absolute inset-0" aria-hidden>
        <defs>
          <pattern id={hatch} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="7" fill="var(--sheet)" />
            <line x1="0" y1="0" x2="0" y2="7" stroke="var(--ink-a)" strokeWidth="2.5" opacity="0.55" />
          </pattern>
        </defs>
        <line x1={x0 - 6} x2={x0 + totalW + 6} y1={base} y2={base} stroke="var(--grid-axis)" strokeWidth="1.5" />
        <text x={x0 + (left.length * col) / 2} y={18} textAnchor="middle" className="text-xs" fill="var(--muted-foreground)">
          Reactants
        </text>
        <text x={x0 + left.length * col + gapArrow + (right.length * col) / 2} y={18} textAnchor="middle" className="text-xs" fill="var(--muted-foreground)">
          Products
        </text>
        <path
          d={`M${x0 + left.length * col + 10} ${base - chartH / 2}h${gapArrow - 20}m-7 -6l7 6l-7 6`}
          fill="none"
          stroke="var(--foreground)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {species.map((s) => {
          const x = xOf(s);
          const value = now(s);
          const isLimiting = s.index === limiting;
          const fill = isLimiting ? "var(--ink-b)" : "var(--ink-a)";
          const excess = s.term.side === "left" && s.start === null && question === "react";
          const ghost =
            reveal && s.term.side === "left" && s.start !== null
              ? show(s, s.start)
              : reveal && s.term.side === "right"
                ? show(s, s.change)
                : s === target && targetMoles !== null
                  ? show(s, targetMoles)
                  : null;
          const h = value === null ? 0 : height(show(s, value));
          const ended = reveal && progress >= 1;

          return (
            <g key={s.index}>
              {excess ? (
                <>
                  <rect x={x - barW / 2} y={base - chartH * 0.9} width={barW} height={chartH * 0.9} fill={`url(#${hatch})`} />
                  <path
                    d={`M${x - barW / 2} ${base - chartH * 0.9}l${barW / 4} -6l${barW / 4} 6l${barW / 4} -6l${barW / 4} 6`}
                    fill="none"
                    stroke="var(--ink-a)"
                    strokeWidth="1.5"
                  />
                  <text x={x} y={base - chartH * 0.9 - 14} textAnchor="middle" className={READING}>
                    {reveal ? `uses ${label(show(s, s.change * progress))}` : "in excess"}
                  </text>
                </>
              ) : (
                <>
                  {ghost !== null && (
                    <rect
                      x={x - barW / 2}
                      y={base - height(ghost)}
                      width={barW}
                      height={height(ghost)}
                      fill="none"
                      stroke={fill}
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                      opacity="0.7"
                    />
                  )}
                  {value === null && ghost === null && (
                    <rect
                      x={x - barW / 2}
                      y={base - chartH * 0.25}
                      width={barW}
                      height={chartH * 0.25}
                      fill="none"
                      stroke="var(--input)"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                    />
                  )}
                  <rect x={x - barW / 2} y={base - h} width={barW} height={h} fill={fill} />
                  <text
                    x={x}
                    y={base - Math.max(h, ghost !== null ? height(ghost) : value === null ? chartH * 0.25 : 0) - 8}
                    textAnchor="middle"
                    className={READING}
                  >
                    {value === null
                      ? s === target && targetMoles !== null
                        ? `want ${label(show(s, targetMoles))}`
                        : "?"
                      : isLimiting && ended
                        ? "runs out"
                        : question === "make" && ended && s.term.side === "left"
                          ? `all ${label(show(s, s.change))} used`
                          : label(show(s, value))}
                  </text>
                </>
              )}
              <FormulaText
                plain={`${s.coefficient === 1 ? "" : `${s.coefficient} `}${s.term.formula.plain}`}
                x={x}
                y={base + 22}
                textAnchor="middle"
                fill="var(--foreground)"
                className="text-sm font-semibold"
              />
              {isLimiting && (
                <text x={x} y={base + 42} textAnchor="middle" className="text-xs font-semibold" fill="var(--ink-b)">
                  limiting
                </text>
              )}
            </g>
          );
        })}
      </svg>
    );
  }

  return (
    <div
      ref={ref}
      className="absolute inset-0"
      role="img"
      aria-label={`Amounts of each substance, in ${unit === "g" ? "grams" : "moles"}${reveal ? `, ${Math.round(progress * 100)}% of the way through the reaction` : ", before the reaction"}.`}
    >
      {content}
    </div>
  );
}
