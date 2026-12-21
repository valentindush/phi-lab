import { aligned, type Fact, type Step } from "@/lib/working";
import { AVOGADRO, elementOf } from "./elements";
import { atomTotal, type Formula, parseFormula } from "./formula";
import type { MassProblem, SampleUnit } from "./problem";
import { E, impossible, inline, N, percent, type ReactionWorking, spoken, texPercent, U, W } from "./units";

export interface MassPart {
  symbol: string;
  name: string;
  count: number;
  /** Relative atomic mass. */
  atomic: number;
  /** This element's grams in one mole of the substance. */
  contribution: number;
  /** Fraction of the mass, 0 to 1. */
  share: number;
}

export interface Sample {
  grams: number;
  moles: number;
  particles: number;
  atoms: number;
}

export interface MassSolution extends ReactionWorking {
  kind: "mass";
  formula: Formula | null;
  total: number;
  parts: MassPart[];
  sample: Sample | null;
}

export function molarMass(formula: Formula): { total: number; parts: MassPart[] } {
  const raw = formula.atoms.map(([symbol, count]) => {
    const element = elementOf(symbol)!;
    return { symbol, name: element.name, count, atomic: element.mass, contribution: count * element.mass };
  });
  // Sum in a fixed order and round off float dust, so 2.016 + 32.06 + 63.996 shows as 98.072.
  const total = Number(raw.reduce((sum, p) => sum + p.contribution, 0).toPrecision(12));
  return { total, parts: raw.map((p) => ({ ...p, share: total > 0 ? p.contribution / total : 0 })) };
}

/** A sample in any unit, in all of them. */
export function sampleOf(value: number, unit: SampleUnit, total: number, atomsEach: number): Sample {
  const moles = unit === "g" ? value / total : unit === "mol" ? value : value / AVOGADRO;
  return { grams: moles * total, moles, particles: moles * AVOGADRO, atoms: moles * AVOGADRO * atomsEach };
}

const EMPTY = { formula: null, total: 0, parts: [], sample: null, kind: "mass" as const };

export function solveMass(problem: MassProblem): MassSolution {
  const parsed = parseFormula(problem.formula);
  if (!parsed.ok) {
    return impossible<MassSolution>(`The formula can’t be read. ${parsed.error}`, parsed.error, EMPTY);
  }
  const formula = parsed.formula;
  if (formula.electron) {
    const reason = "An electron is not made of atoms, so it has no formula mass to add up. Type a substance instead.";
    return impossible<MassSolution>(reason, reason, { ...EMPTY, formula });
  }

  const { total, parts } = molarMass(formula);
  const atomsEach = atomTotal(formula);
  const name = formula.tex;
  const steps: Step[] = [];

  // 1. Count the atoms.
  const counts = parts.map((p) => `${p.count}\\,\\mathrm{${p.symbol}}`);
  const countLines = [];
  for (let i = 0; i < counts.length; i += 4) countLines.push(counts.slice(i, i + 4).join(",\\;\\; "));
  const countNotes = [];
  if (formula.brackets) countNotes.push("A number after a bracket multiplies everything inside it.");
  if (formula.parts.length > 1) {
    const added = formula.plain.split("·").slice(1).map((part) => {
      const [, n, unit] = /^(\d*)(.*)$/.exec(part)!;
      return `${n || "1"} whole ${unit}`;
    });
    countNotes.push(`After the dot come ${added.join(" and ")}, so ${added.length === 1 ? "its" : "their"} atoms are counted that many times.`);
  }
  if (formula.charge !== 0) {
    countNotes.push(
      "The charge means electrons were gained or lost. An electron weighs about 1/1800 of a hydrogen atom, too little to change the answer.",
    );
  }
  steps.push({
    title: "Count the atoms in one formula unit",
    tex: [countLines.length === 1 ? `${name}:\\quad ${countLines[0]}` : aligned([`${name}:`, ...countLines.map((l) => `\\quad ${l}`)])],
    note: countNotes.join(" ") || undefined,
  });

  // 2. Add up the atomic masses.
  const unstable = parts.filter((p) => elementOf(p.symbol)!.unstable).map((p) => p.symbol);
  steps.push({
    title: "Add up the atomic masses",
    tex: [
      aligned(parts.map((p) => `\\mathrm{${p.symbol}}:&\\quad ${p.count} \\times ${N(p.atomic)} ${E(p.contribution)}`)),
      `M ${parts.length > 1 ? `= ${parts.map((p) => N(p.contribution)).join(" + ")} ` : ""}${E(total)}${U.molar}`,
    ],
    note:
      "Each relative atomic mass $A_r$ comes from the periodic table. A mole of the substance weighs that many grams." +
      (unstable.length
        ? ` ${unstable.join(", ")} ${unstable.length === 1 ? "has" : "have"} no stable isotope, so the value is the mass number of the longest-lived one.`
        : ""),
  });

  // 3. Composition.
  if (parts.length > 1) {
    steps.push({
      title: "Find each element’s share of the mass",
      tex: [
        aligned(
          parts.map(
            (p) => `\\%\\,\\mathrm{${p.symbol}} &= \\frac{${N(p.contribution)}}{${N(total)}} \\times 100\\% ${texPercent(p.share)}`,
          ),
        ),
      ],
      note: "The shares add up to 100%. A light element can make up a small share even when there are many of its atoms.",
    });
  }

  const heaviest = parts.reduce((a, b) => (b.contribution > a.contribution ? b : a));
  const facts: Fact[] = [
    { label: "Molar mass", tex: `${N(total)}${U.molar}` },
    { label: "Atoms in one unit", tex: N(atomsEach) },
    { label: "Mass of one unit", tex: `${N(total / AVOGADRO)}${U.g}` },
  ];

  if (problem.question === "molar" || !problem.sample) {
    const most =
      parts.length > 1
        ? ` The biggest share is ${heaviest.name.toLowerCase()}, at ${percent(heaviest.share)}.`
        : "";
    return {
      kind: "mass",
      formula,
      total,
      parts,
      sample: null,
      headline: `M(${name}) ${E(total)}${U.molar}`,
      reading: `A mole of ${inline(formula)}, which is $6.022 \\times 10^{23}$ formula units, has a mass of $${N(total)}\\,\\text{g}$.${most}`,
      facts,
      steps,
      summary: `The molar mass of ${formula.plain} is ${spoken(total)} grams per mole.${most}`,
    };
  }

  // 4. Convert the sample.
  const { value, unit } = problem.sample;
  if (value <= 0) {
    const reason = "A sample needs an amount greater than zero.";
    return impossible<MassSolution>(reason, reason, { ...EMPTY, formula, total, parts }, steps);
  }
  const sample = sampleOf(value, unit, total, atomsEach);
  const NA = "N_A";
  const avogadro = `${NA} = 6.022 \\times 10^{23}\\,\\text{mol}^{-1}`;

  if (unit === "g") {
    steps.push({
      title: "Turn grams into moles",
      tex: [`n = \\frac{m}{M} = \\frac{${W(value, "g")}}{${W(total, "molar")}} ${E(sample.moles)}${U.mol}`],
    });
  }
  if (unit === "particles") {
    steps.push({
      title: "Turn particles into moles",
      tex: [`n = \\frac{N}{${NA}} = \\frac{${N(value)}}{6.022 \\times 10^{23}\\,\\text{mol}^{-1}} ${E(sample.moles)}${U.mol}`],
      note: `A mole is ${"$"}${avogadro}${"$"} particles, the Avogadro constant.`,
    });
    steps.push({
      title: "Turn moles into grams",
      tex: [`m = nM = ${N(sample.moles)} \\times ${W(total, "molar")} ${E(sample.grams)}${U.g}`],
    });
  } else {
    steps.push({
      title: "Count the particles",
      tex: [`N = n${NA} = ${N(sample.moles)} \\times 6.022 \\times 10^{23} ${E(sample.particles)}`],
      note: `A mole is ${"$"}${avogadro}${"$"} particles, the Avogadro constant.`,
    });
  }
  if (unit === "mol") {
    steps.push({
      title: "Turn moles into grams",
      tex: [`m = nM = ${W(value, "mol")} \\times ${W(total, "molar")} ${E(sample.grams)}${U.g}`],
    });
  }
  if (atomsEach > 1) {
    steps.push({
      title: "Count the atoms",
      tex: [`${atomsEach} \\times ${N(sample.particles)} ${E(sample.atoms)}\\text{ atoms}`],
      note: `Each formula unit of ${inline(formula)} holds ${atomsEach} atoms.`,
    });
  }

  const found =
    unit === "g"
      ? [`n &${E(sample.moles)}${U.mol}`, `N &${E(sample.particles)}`]
      : unit === "mol"
        ? [`m &${E(sample.grams)}${U.g}`, `N &${E(sample.particles)}`]
        : [`n &${E(sample.moles)}${U.mol}`, `m &${E(sample.grams)}${U.g}`];
  const given = unit === "g" ? `$${W(value, "g")}$` : unit === "mol" ? `$${W(value, "mol")}$` : `$${N(value)}$ particles`;
  const givenPlain = unit === "particles" ? `${spoken(value)} particles` : `${spoken(value)} ${unit}`;
  const foundPlain = [
    unit !== "mol" && `${spoken(sample.moles)} moles`,
    unit !== "g" && `${spoken(sample.grams)} grams`,
    unit !== "particles" && `${spoken(sample.particles)} particles`,
  ].filter(Boolean);

  return {
    kind: "mass",
    formula,
    total,
    parts,
    sample,
    headline: aligned(found),
    reading:
      `${given} of ${inline(formula)} is ` +
      (unit === "g"
        ? `$${N(sample.moles)}\\,\\text{mol}$, which is $${N(sample.particles)}$ particles`
        : unit === "mol"
          ? `$${N(sample.grams)}\\,\\text{g}$, which is $${N(sample.particles)}$ particles`
          : `$${N(sample.moles)}\\,\\text{mol}$, with a mass of $${N(sample.grams)}\\,\\text{g}$`) +
      (atomsEach > 1 ? ` and $${N(sample.atoms)}$ atoms.` : "."),
    facts,
    steps,
    summary: `${givenPlain} of ${formula.plain} is ${foundPlain.join(", or ")}.`,
  };
}
