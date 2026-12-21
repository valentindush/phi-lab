import { aligned, type Fact, type Step } from "@/lib/working";
import { balance, typedCoefficients } from "./balance";
import { type Equation, equationTex, parseEquation, type Term } from "./equation";
import { molarMass } from "./mass";
import type { Amount, AmountsProblem } from "./problem";
import { E, impossible, N, type ReactionWorking, spoken, U } from "./units";

export interface SpeciesAmount {
  /** Position in the equation. */
  index: number;
  term: Term;
  coefficient: number;
  /** g/mol. */
  molar: number;
  /** Moles at the start. Null for a reactant in excess, whose amount wasn't measured. */
  start: number | null;
  /** Moles used (reactants) or formed (products) by the end. */
  change: number;
  /** Moles at the end. Null for a reactant in excess. */
  end: number | null;
}

export interface AmountsSolution extends ReactionWorking {
  kind: "amounts";
  equation: Equation | null;
  coefficients: number[] | null;
  species: SpeciesAmount[];
  /** Moles of reaction: how many times the equation, read in moles, runs. */
  runs: number;
  /** The reactant that runs out first, by position. Null when making a target. */
  limiting: number | null;
  massUnit: "g" | "kg";
}

export const toMoles = ({ value, unit }: Amount, molar: number) =>
  unit === "mol" ? value : (unit === "kg" ? value * 1000 : value) / molar;

/** Everything that follows from the inputs without solving: the balanced equation and the starting amounts. */
export type Setup =
  | { ok: true; equation: Equation; coefficients: number[]; species: SpeciesAmount[] }
  | { ok: false; error: string; plain: string; equation: Equation | null };

export function setUp(problem: AmountsProblem): Setup {
  const parsed = parseEquation(problem.equation);
  if (!parsed.ok) {
    return { ok: false, error: `The equation can’t be read. ${parsed.error}`, plain: parsed.error, equation: null };
  }
  const equation = parsed.equation;
  if (equation.terms.some((t) => t.formula.electron)) {
    const error = "This equation has electrons in it, which can’t be weighed out. Balance it in Balancing instead.";
    return { ok: false, error, plain: error, equation };
  }
  const result = balance(equation);
  if (result.status !== "balanced") {
    const error = "This equation can’t be balanced, so there is no ratio to work with. Open it in Balancing to see why.";
    return { ok: false, error, plain: error, equation };
  }
  const coefficients = result.coefficients!;
  const species = equation.terms.map((term, index): SpeciesAmount => {
    const molar = molarMass(term.formula).total;
    const measured = problem.question === "react" ? problem.given.find((g) => g.key === term.formula.key) : undefined;
    const start = term.side === "right" ? 0 : measured ? toMoles(measured, molar) : null;
    return { index, term, coefficient: coefficients[index], molar, start, change: 0, end: start };
  });
  return { ok: true, equation, coefficients, species };
}

const name = (s: SpeciesAmount) => s.term.formula.tex;
const of = (symbol: string, s: SpeciesAmount, sub = "") => `${symbol}(${name(s)})${sub ? `_{\\text{${sub}}}` : ""}`;
const list = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : items[0]);

export function solveAmounts(problem: AmountsProblem): AmountsSolution {
  const setup = setUp(problem);
  const blank = { kind: "amounts" as const, coefficients: null, species: [], runs: 0, limiting: null, massUnit: "g" as const };
  if (!setup.ok) return impossible<AmountsSolution>(setup.error, setup.plain, { ...blank, equation: setup.equation });

  const { equation, coefficients } = setup;
  const species = setup.species;
  const reactantList = species.filter((s) => s.term.side === "left");
  const productList = species.filter((s) => s.term.side === "right");
  const massUnit: "g" | "kg" =
    problem.question === "make"
      ? problem.target?.unit === "kg"
        ? "kg"
        : "g"
      : problem.given.length > 0 && problem.given.every((g) => g.unit === "kg")
        ? "kg"
        : "g";
  const scale = massUnit === "kg" ? 1000 : 1;
  const mass = (grams: number) => `${N(grams / scale)}${U[massUnit]}`;
  const massEq = (grams: number) => `${E(grams / scale)}${U[massUnit]}`;
  const massPlain = (grams: number) => `${spoken(grams / scale)} ${massUnit}`;
  const extra = { ...blank, equation, coefficients, massUnit };

  // 1 and 2: the equation and the molar masses, the same for both questions.
  const typed = typedCoefficients(equation);
  const retyped = equation.terms.some((t) => t.typed !== null) && typed.some((n, j) => n !== coefficients[j]);
  const ratio = `${list(species.filter((s) => s.term.side === "left").map((s) => `${s.coefficient} mol of $${name(s)}$`))} ${reactantList.length > 1 ? "react" : "reacts"} to make ${list(productList.map((s) => `${s.coefficient} mol of $${name(s)}$`))}.`;
  const steps: Step[] = [
    {
      title: "Balance the equation",
      tex: [equationTex(equation, coefficients)],
      note: `Read the numbers in moles: ${ratio}${retyped ? " Your numbers in front didn’t balance, so these replace them." : ""}`,
    },
    {
      title: "Look up the molar masses",
      tex: [aligned(species.map((s) => `${of("M", s)} &= ${N(s.molar)}${U.molar}`))],
      note: "Each is the formula’s atomic masses added up, as in Molar mass.",
    },
  ];

  const toMolesLine = (s: SpeciesAmount, amount: Amount) => {
    const moles = toMoles(amount, s.molar);
    if (amount.unit === "mol") return `${of("n", s)} &= ${N(amount.value)}${U.mol}`;
    const grams = amount.unit === "kg" ? amount.value * 1000 : amount.value;
    return `${of("n", s)} &= \\frac{m}{M} = \\frac{${N(grams)}${U.g}}{${N(s.molar)}${U.molar}} ${E(moles)}${U.mol}`;
  };

  if (problem.question === "make") {
    const target = productList.find((s) => s.term.formula.key === problem.target?.key) ?? productList[0];
    const amount = problem.target ?? { value: 0, unit: "g" as const, key: target.term.formula.key };
    if (amount.value <= 0) {
      const reason = "Making nothing takes nothing. Ask for an amount greater than zero.";
      return impossible<AmountsSolution>(reason, reason, extra, steps);
    }
    const wanted = toMoles(amount, target.molar);
    const runs = wanted / target.coefficient;
    for (const s of species) {
      s.change = s.coefficient * runs;
      s.start = s.term.side === "left" ? s.change : 0;
      s.end = s.term.side === "left" ? 0 : s.change;
    }

    steps.push({
      title: "Turn the target into moles",
      tex: [aligned([toMolesLine(target, amount)])],
      note: amount.unit === "kg" ? "A kilogram is 1000 g." : undefined,
    });
    const ratioLine = (s: SpeciesAmount) =>
      `${of("n", s)} &= ${N(wanted)} \\times \\tfrac{${s.coefficient}}{${target.coefficient}} ${E(s.change)}${U.mol}`;
    const massLine = (s: SpeciesAmount) => `${of("m", s)} &= ${N(s.change)} \\times ${N(s.molar)} ${massEq(s.change * s.molar)}`;
    steps.push({
      title: "Work out what you need",
      tex: [aligned(reactantList.flatMap((s) => [ratioLine(s), massLine(s)]))],
      note: `The equation’s numbers give the mole ratio: ${list(reactantList.map((s) => `${s.coefficient} $${name(s)}$`))} for every ${target.coefficient} $${name(target)}$.`,
    });
    const others = productList.filter((s) => s !== target);
    if (others.length) {
      steps.push({
        title: "Work out what else forms",
        tex: [aligned(others.flatMap((s) => [ratioLine(s), massLine(s)]))],
      });
    }
    steps.push(checkStep(species, mass, massEq));

    const needs = reactantList.map((s) => `${of("m", s)} &${massEq(s.change * s.molar)}`);
    const alsoPlain = others.map((s) => `${massPlain(s.change * s.molar)} of ${s.term.formula.plain}`);
    return {
      ...extra,
      species,
      runs,
      limiting: null,
      headline: needs.length > 1 ? aligned(needs) : needs[0].replace(" &", " "),
      reading:
        `To make $${massOrMoles(amount)}$ of $${name(target)}$ you need ${list(reactantList.map((s) => `$${mass(s.change * s.molar)}$ of $${name(s)}$`))}.` +
        (others.length ? ` It also makes ${list(others.map((s) => `$${mass(s.change * s.molar)}$ of $${name(s)}$`))}.` : ""),
      facts: [
        { label: `Moles of ${target.term.formula.plain}`, tex: `${N(wanted)}${U.mol}` },
        ...reactantList.map((s) => ({ label: `Moles of ${s.term.formula.plain} needed`, tex: `${N(s.change)}${U.mol}` })),
      ],
      steps,
      summary:
        `To make ${spoken(amount.value)} ${amount.unit} of ${target.term.formula.plain} you need ${list(reactantList.map((s) => `${massPlain(s.change * s.molar)} of ${s.term.formula.plain}`))}.` +
        (others.length ? ` It also makes ${list(alsoPlain)}.` : ""),
    };
  }

  // What you have: find the limiting reactant.
  const measured = reactantList.filter((s) => s.start !== null);
  if (measured.length === 0) {
    const reason = "Give the amount of at least one reactant. The others can be in excess, meaning there is more than enough.";
    return impossible<AmountsSolution>(reason, reason, extra, steps);
  }
  const empty = measured.find((s) => s.start === 0);
  if (empty) {
    const reason = `With no $${name(empty)}$ there is nothing for the others to react with, so nothing forms.`;
    return impossible<AmountsSolution>(reason, `With no ${empty.term.formula.plain}, nothing forms.`, extra, steps);
  }

  steps.push({
    title: "Turn what you have into moles",
    tex: [
      aligned(
        measured.map((s) => {
          const given = problem.question === "react" ? problem.given.find((g) => g.key === s.term.formula.key)! : null;
          return toMolesLine(s, given!);
        }),
      ),
    ],
    note: measured.some((s) => problem.given.find((g) => g.key === s.term.formula.key)?.unit === "kg")
      ? "A kilogram is 1000 g."
      : undefined,
  });

  const share = (s: SpeciesAmount) => s.start! / s.coefficient;
  const runs = Math.min(...measured.map(share));
  const limiting = measured.find((s) => share(s) === runs)!;
  const together = measured.filter((s) => s !== limiting && Math.abs(share(s) - runs) <= 1e-9 * runs);

  if (measured.length > 1) {
    steps.push({
      title: "Find which runs out first",
      tex: [aligned(measured.map((s) => `\\frac{${of("n", s)}}{${s.coefficient}} &${E(share(s))}`))],
      note:
        `Dividing by the number in the equation gives how many times the reaction, read in moles, could run on that reactant alone. ` +
        (together.length
          ? `${list([limiting, ...together].map((s) => `$${name(s)}$`))} run out together: they are in exactly the right ratio.`
          : `$${name(limiting)}$ gives the fewest, so it runs out first. It is the limiting reactant.`),
    });
  } else {
    steps.push({
      title: "Find the limiting reactant",
      tex: [`\\frac{${of("n", limiting)}}{${limiting.coefficient}} ${E(runs)}${U.mol}`],
      note: `Only $${name(limiting)}$ is measured. The others are in excess, so $${name(limiting)}$ runs out first and decides how far the reaction goes.`,
    });
  }

  for (const s of species) {
    s.change = s.coefficient * runs;
    if (s.term.side === "right") s.end = s.change;
    else if (s.start !== null) s.end = Math.max(0, s.start - s.change);
  }
  const nLim = limiting.start!;
  const fromLimiting = (s: SpeciesAmount, sub = "") =>
    `${of("n", s, sub)} &= ${N(nLim)} \\times \\tfrac{${s.coefficient}}{${limiting.coefficient}} ${E(s.change)}${U.mol}`;

  steps.push({
    title: "Work out what forms",
    tex: [
      aligned(
        productList.flatMap((s) => [
          fromLimiting(s),
          `${of("m", s)} &= ${N(s.change)} \\times ${N(s.molar)} ${massEq(s.change * s.molar)}`,
        ]),
      ),
    ],
    note: `The equation’s numbers give the mole ratio: ${list(productList.map((s) => `${s.coefficient} $${name(s)}$`))} for every ${limiting.coefficient} $${name(limiting)}$.`,
  });

  const rest = reactantList.filter((s) => s !== limiting);
  if (rest.length) {
    steps.push({
      title: "Work out what is left over",
      tex: [
        aligned(
          rest.flatMap((s) =>
            s.start === null
              ? [fromLimiting(s, "used"), `${of("m", s, "used")} &= ${N(s.change)} \\times ${N(s.molar)} ${massEq(s.change * s.molar)}`]
              : [
                  fromLimiting(s, "used"),
                  `${of("n", s, "left")} &= ${N(s.start)} - ${N(s.change)} ${E(s.end!)}${U.mol}`,
                  `${of("m", s, "left")} &= ${N(s.end!)} \\times ${N(s.molar)} ${massEq(s.end! * s.molar)}`,
                ],
          ),
        ),
      ],
      note: rest.some((s) => s.start === null)
        ? `${list(rest.filter((s) => s.start === null).map((s) => `$${name(s)}$`))} ${rest.filter((s) => s.start === null).length === 1 ? "is" : "are"} in excess, so only the amount used can be worked out.`
        : undefined,
    });
  }
  steps.push(checkStep(species, mass, massEq));

  const leftovers = rest.filter((s) => s.start !== null && s.end! > 1e-12 * s.start);
  const used = rest.filter((s) => s.start === null);
  const reading =
    (together.length
      ? `${list([limiting, ...together].map((s) => `$${name(s)}$`))} run out together, so nothing is left over from them. `
      : `$${name(limiting)}$ runs out first, so it limits the reaction. `) +
    `${list(productList.map((s) => `$${mass(s.change * s.molar)}$ of $${name(s)}$`))} ${productList.length > 1 ? "form" : "forms"}` +
    (leftovers.length ? `, and ${list(leftovers.map((s) => `$${mass(s.end! * s.molar)}$ of $${name(s)}$`))} ${leftovers.length > 1 ? "are" : "is"} left over.` : ".") +
    (used.length ? ` It uses ${list(used.map((s) => `$${mass(s.change * s.molar)}$ of $${name(s)}$`))}, which ${used.length > 1 ? "are" : "is"} in excess.` : "");

  const facts: Fact[] = [
    { label: "Limiting reactant", tex: together.length ? [limiting, ...together].map(name).join(",\\;") : name(limiting) },
    ...productList.map((s) => ({ label: `Moles of ${s.term.formula.plain} formed`, tex: `${N(s.change)}${U.mol}` })),
    ...leftovers.map((s) => ({ label: `${s.term.formula.plain} left over`, tex: `${N(s.end!)}${U.mol}` })),
  ];

  return {
    ...extra,
    species,
    runs,
    limiting: limiting.index,
    headline:
      productList.length > 1
        ? aligned(productList.map((s) => `${of("m", s)} &${massEq(s.change * s.molar)}`))
        : `${of("m", productList[0])} ${massEq(productList[0].change * productList[0].molar)}`,
    reading,
    facts,
    steps,
    summary:
      `${limiting.term.formula.plain} runs out first. ` +
      `${list(productList.map((s) => `${massPlain(s.change * s.molar)} of ${s.term.formula.plain}`))} ${productList.length > 1 ? "form" : "forms"}` +
      (leftovers.length
        ? `, and ${list(leftovers.map((s) => `${massPlain(s.end! * s.molar)} of ${s.term.formula.plain}`))} ${leftovers.length > 1 ? "are" : "is"} left over.`
        : "."),
  };
}

const massOrMoles = (amount: Amount) => `${N(amount.value)}${U[amount.unit]}`;

function checkStep(species: SpeciesAmount[], mass: (g: number) => string, massEq: (g: number) => string): Step {
  const side = (which: Term["side"]) => species.filter((s) => s.term.side === which);
  const grams = (s: SpeciesAmount) => s.change * s.molar;
  const sum = (items: SpeciesAmount[]) => items.reduce((t, s) => t + grams(s), 0);
  const line = (label: string, items: SpeciesAmount[]) =>
    items.length > 1
      ? `m_{\\text{${label}}} &= ${items.map((s) => mass(grams(s)).replace(/\\,\\text\{k?g\}$/, "")).join(" + ")} ${massEq(sum(items))}`
      : `m_{\\text{${label}}} &${massEq(sum(items))}`;
  return {
    title: "Check that mass is conserved",
    tex: [aligned([line("used", side("left")), line("formed", side("right"))])],
    note: "What reacts weighs the same as what forms, because the same atoms are only rearranged. Leftovers don’t take part.",
  };
}
