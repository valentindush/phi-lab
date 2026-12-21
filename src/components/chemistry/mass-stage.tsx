"use client";

import { Fragment } from "react";
import { Tex } from "@/components/lab/tex";
import { AVOGADRO, elementOf } from "@/lib/chemistry/elements";
import { atomTotal, type Formula, parseFormula } from "@/lib/chemistry/formula";
import { type MassPart, type MassSolution, molarMass } from "@/lib/chemistry/mass";
import type { MassProblem } from "@/lib/chemistry/problem";
import { formatNumber, texNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { type AtomInk, ClusterShape, type Cluster, clusterOf, elementInks } from "./atoms";

/** Shown in the plot when the inputs can't be drawn yet. */
export function BenchMessage({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="pad absolute inset-0 grid place-items-center p-6">
      <div className="max-w-sm rounded-md bg-background/90 px-5 py-4 text-pretty">
        <p className="font-semibold">{title}</p>
        {children && <p className="mt-1 text-sm text-muted-foreground">{children}</p>}
      </div>
    </div>
  );
}

export function MassStage({
  problem,
  answer,
  run,
}: {
  problem: MassProblem;
  /** The current answer, or null before Compute and while stale. */
  answer: MassSolution | null;
  run: number;
}) {
  const parsed = parseFormula(problem.formula);
  if (!parsed.ok) return <BenchMessage title="Nothing to draw yet">{parsed.error}</BenchMessage>;
  const formula = parsed.formula;
  if (formula.electron) return <BenchMessage title="An electron has no atoms to draw" />;

  const inks = elementInks(formula.atoms.map(([s]) => s));
  const { total, parts } = molarMass(formula);
  const revealed = answer !== null && !answer.impossible;

  return (
    <div className="pad absolute inset-0 overflow-y-auto">
      <div className="mx-auto flex max-w-2xl flex-col gap-8 px-5 py-6 sm:px-8">
        <figure className="flex flex-col items-center gap-2">
          <FormulaUnit formula={formula} inks={inks} />
          <figcaption className="text-center">
            <Tex className="text-2xl">{formula.tex}</Tex>
            <span className="mt-1 block text-sm text-muted-foreground">
              One formula unit: {atomTotal(formula)} {atomTotal(formula) === 1 ? "atom" : "atoms"}
            </span>
          </figcaption>
        </figure>

        <ElementTiles parts={parts} inks={inks} revealed={revealed} />
        <Composition key={revealed ? run : "hidden"} parts={parts} inks={inks} total={total} revealed={revealed} />
        {problem.question === "sample" && problem.sample && (
          <Conversion
            sample={problem.sample}
            answer={revealed ? answer : null}
            atomsEach={atomTotal(formula)}
          />
        )}
      </div>
    </div>
  );
}

/** The main cluster, then any units after a hydrate dot as separate small molecules. */
function FormulaUnit({ formula, inks }: { formula: Formula; inks: Record<string, AtomInk> }) {
  const r = 16;
  const gap = r * 1.1;
  const [main, ...rest] = formula.parts.map((p) => ({ cluster: clusterOf(p.atoms), multiplier: p.multiplier }));
  const copies: Cluster[] = rest.flatMap((p) => Array.from({ length: p.multiplier }, () => p.cluster));

  const mainW = main.cluster.rx * 2 * r;
  const mainH = main.cluster.ry * 2 * r;
  const cellW = Math.max(0, ...copies.map((c) => c.rx * 2 * r));
  const cellH = Math.max(0, ...copies.map((c) => c.ry * 2 * r));
  // Water of crystallisation sits beside the main unit, at most three to a row.
  const cols = Math.min(3, copies.length);
  const rows = cols ? Math.ceil(copies.length / cols) : 0;
  const gridW = cols ? cols * cellW + (cols - 1) * gap : 0;
  const gridH = rows ? rows * cellH + (rows - 1) * gap * 0.5 : 0;
  const width = mainW + (cols ? gap * 1.6 + gridW : 0);
  const height = Math.max(mainH, gridH);
  const pad = 4;

  return (
    <svg
      viewBox={`${-pad} ${-pad} ${width + 2 * pad} ${height + 2 * pad}`}
      className="h-auto max-h-56 w-full"
      style={{ maxWidth: Math.min(560, (width + 2 * pad) * 1.7) }}
      role="img"
      aria-label={`A model of ${formula.plain}: ${formula.atoms.map(([s, n]) => `${n} ${elementOf(s)!.name.toLowerCase()}`).join(", ")}`}
    >
      <ClusterShape cluster={main.cluster} x={mainW / 2} y={height / 2} r={r} inks={inks} />
      {copies.length > 0 && (
        <text x={mainW + gap * 0.8} y={height / 2} dy="0.35em" textAnchor="middle" fill="var(--foreground)" fontSize={r * 1.6}>
          ·
        </text>
      )}
      {copies.map((cluster, k) => {
        const col = k % cols;
        const row = Math.floor(k / cols);
        const x0 = mainW + gap * 1.6 + col * (cellW + gap) + cellW / 2;
        const y0 = (height - gridH) / 2 + row * (cellH + gap * 0.5) + cellH / 2;
        return <ClusterShape key={k} cluster={cluster} x={x0} y={y0} r={r} inks={inks} />;
      })}
    </svg>
  );
}

/** Each element as a periodic-table square: symbol, name, relative atomic mass, and how many. */
function ElementTiles({ parts, inks, revealed }: { parts: MassPart[]; inks: Record<string, AtomInk>; revealed: boolean }) {
  return (
    <section aria-label="Atoms in one formula unit">
      <ul className="flex flex-wrap justify-center gap-3">
        {parts.map((p) => {
          const element = elementOf(p.symbol)!;
          return (
            <li key={p.symbol} className="flex flex-col items-center gap-1.5">
              <div className="relative flex h-[6.25rem] w-[5.75rem] flex-col items-center rounded-sm border border-input bg-field px-1 pt-1.5 pb-1">
                <span className="self-start pl-0.5 text-[0.6875rem] leading-none text-muted-foreground tabular-nums">{element.z}</span>
                <span
                  aria-hidden
                  className="absolute top-1.5 right-1.5 size-2.5 rounded-full border"
                  style={{ background: inks[p.symbol].fill, borderColor: inks[p.symbol].stroke }}
                />
                <span className="mt-1 text-2xl leading-none font-semibold">{p.symbol}</span>
                <span className="mt-1.5 max-w-full truncate text-[0.6875rem] leading-tight text-muted-foreground">{p.name}</span>
                <span className="mt-auto text-xs leading-tight tabular-nums">
                  {element.unstable ? `[${p.atomic}]` : formatNumber(p.atomic, 3)}
                </span>
              </div>
              <span className="text-sm tabular-nums">
                <span className="text-muted-foreground">×</span> {p.count}
              </span>
              <span
                className={cn(
                  "text-xs text-muted-foreground tabular-nums transition-opacity duration-300",
                  revealed ? "opacity-100" : "opacity-0",
                )}
                aria-hidden={!revealed}
              >
                {formatNumber(p.contribution, 3)} g/mol
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** One mole's mass split by element. Wipes in on Compute. */
function Composition({
  parts,
  inks,
  total,
  revealed,
}: {
  parts: MassPart[];
  inks: Record<string, AtomInk>;
  total: number;
  revealed: boolean;
}) {
  return (
    <section aria-labelledby="composition-heading">
      <div className="flex items-baseline justify-between gap-4">
        <h3 id="composition-heading" className="text-sm font-semibold">
          Mass of one mole, by element
        </h3>
        <span className="text-sm tabular-nums">{revealed ? `${formatNumber(total, 3)} g` : "? g"}</span>
      </div>
      {revealed ? (
        <>
          <div className="composition-wipe mt-2 flex h-9 overflow-hidden rounded-sm border border-input">
            {parts.map((p) => (
              <div
                key={p.symbol}
                className="h-full border-r border-background last:border-r-0"
                style={{ width: `${p.share * 100}%`, background: inks[p.symbol].fill }}
                title={`${p.symbol}: ${formatNumber(p.share * 100, 2)}%`}
              />
            ))}
          </div>
          <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {parts.map((p) => (
              <li key={p.symbol} className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-2.5 rounded-full border"
                  style={{ background: inks[p.symbol].fill, borderColor: inks[p.symbol].stroke }}
                />
                {p.name}
                <span className="text-muted-foreground tabular-nums">{formatNumber(p.share * 100, 2)}%</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="mt-2 grid h-9 place-items-center rounded-sm border border-dashed border-input text-sm text-muted-foreground">
          Press Compute to split the mass by element
        </div>
      )}
    </section>
  );
}

/** Mass, moles and particles in a row, with what turns one into the next. */
function Conversion({
  sample,
  answer,
  atomsEach,
}: {
  sample: NonNullable<MassProblem["sample"]>;
  answer: MassSolution | null;
  atomsEach: number;
}) {
  const found = answer?.sample ?? null;
  const nodes = [
    { key: "g", name: "Mass", symbol: "m", value: found?.grams, unit: "\\text{g}" },
    { key: "mol", name: "Amount", symbol: "n", value: found?.moles, unit: "\\text{mol}" },
    { key: "particles", name: "Particles", symbol: "N", value: found?.particles, unit: "" },
    ...(atomsEach > 1 ? [{ key: "atoms", name: "Atoms", symbol: "", value: found?.atoms, unit: "" }] : []),
  ];
  const links = ["\\div M", "\\times N_A", `\\times ${atomsEach}`];

  return (
    <section aria-label="From mass to particles">
      <ol className="grid grid-cols-2 gap-x-3 gap-y-5 sm:flex sm:items-stretch sm:gap-0">
        {nodes.map((node, i) => {
          const given = node.key === sample.unit;
          const value = given ? sample.value : node.value;
          return (
            <Fragment key={node.key}>
              {i > 0 && (
                <li aria-hidden className="hidden w-12 shrink-0 flex-col items-center justify-center text-xs text-muted-foreground sm:flex">
                  <Tex>{links[i - 1]}</Tex>
                  <span className="text-base leading-none text-foreground">→</span>
                </li>
              )}
              <li
                className={cn(
                  "min-w-0 flex-1 rounded-sm border px-3 py-2",
                  given ? "border-foreground bg-field" : value === undefined ? "border-dashed border-input" : "border-input bg-field",
                )}
              >
                <p className="text-xs text-muted-foreground">
                  {node.name}
                  {node.symbol && (
                    <>
                      {" "}
                      <Tex>{node.symbol}</Tex>
                    </>
                  )}
                  {given && " · given"}
                </p>
                <p className="mt-0.5 text-[0.9375rem] whitespace-nowrap tabular-nums">
                  {value === undefined ? (
                    <span className="text-muted-foreground">?</span>
                  ) : (
                    <Tex>{`${texNumber(value)}${node.unit ? `\\,${node.unit}` : ""}`}</Tex>
                  )}
                </p>
              </li>
            </Fragment>
          );
        })}
      </ol>
      <p className="mt-2 text-xs text-pretty text-muted-foreground">
        One mole is <Tex>{"N_A"}</Tex> = {formatNumber(AVOGADRO, 3).replace("e23", " × 10²³")} particles.
      </p>
    </section>
  );
}
