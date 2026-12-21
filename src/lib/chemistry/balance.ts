import { aligned, type Fact, type Step } from "@/lib/working";
import { type Equation, equationPlain, equationTex, parseEquation, type Term } from "./equation";
import { atomTotal, countOf, signedCharge } from "./formula";
import { div, type Fraction, nullSpace, texFraction, wholeNumbers } from "./fraction";
import { molarMass } from "./mass";
import type { BalanceProblem } from "./problem";
import { impossible, N, type ReactionWorking, U } from "./units";

/** One conservation law: an element's atoms, or the total charge. */
export interface Row {
  /** An element symbol, or "charge". */
  label: string;
  /** Per term: atoms in one unit, or the charge of one unit. */
  each: number[];
}

export type BalanceStatus =
  /** One way to balance it, with every substance taking part. */
  | "balanced"
  /** Only all-zero coefficients work. */
  | "none"
  /** It balances, but only with some substance left out. */
  | "unused"
  /** It balances, but only with some substance on the other side. */
  | "wrong-side"
  /** More than one independent way, so the coefficients aren't fixed. */
  | "many";

export interface Balance {
  status: BalanceStatus;
  rows: Row[];
  /** Lowest whole numbers, in term order. Only when balanced. */
  coefficients: number[] | null;
  /** The one solution up to scale, when there is exactly one. */
  vector: Fraction[] | null;
  /** How many independent solutions exist. */
  freedom: number;
}

export function rowsOf(equation: Equation): Row[] {
  const symbols: string[] = [];
  for (const term of equation.terms) {
    for (const [symbol] of term.formula.atoms) if (!symbols.includes(symbol)) symbols.push(symbol);
  }
  const rows = symbols.map((label) => ({ label, each: equation.terms.map((t) => countOf(t.formula, label)) }));
  if (equation.terms.some((t) => t.formula.charge !== 0)) {
    rows.push({ label: "charge", each: equation.terms.map((t) => t.formula.charge) });
  }
  return rows;
}

const signOf = (term: Term) => (term.side === "left" ? 1 : -1);

export function balance(equation: Equation): Balance {
  const rows = rowsOf(equation);
  const matrix = rows.map((row) => row.each.map((n, j) => n * signOf(equation.terms[j])));
  const basis = nullSpace(matrix, equation.terms.length);

  if (basis.length !== 1) {
    return { status: basis.length === 0 ? "none" : "many", rows, coefficients: null, vector: null, freedom: basis.length };
  }
  const whole = wholeNumbers(basis[0]);
  const flip = whole.some((n) => n > 0) ? 1 : -1;
  const coefficients = whole.map((n) => n * flip);
  const vector = basis[0].map((f) => ({ n: f.n * flip, d: f.d }));
  const status: BalanceStatus = coefficients.some((n) => n === 0)
    ? "unused"
    : coefficients.some((n) => n < 0)
      ? "wrong-side"
      : "balanced";
  return { status, rows, coefficients: status === "balanced" ? coefficients : null, vector, freedom: 1 };
}

/** Atoms (or charge) on each side for some coefficients. */
export function tally(equation: Equation, rows: Row[], coefficients: number[]) {
  return rows.map((row) => {
    let left = 0;
    let right = 0;
    row.each.forEach((n, j) => {
      if (equation.terms[j].side === "left") left += n * coefficients[j];
      else right += n * coefficients[j];
    });
    return { label: row.label, left, right };
  });
}

/** The coefficients typed in front of each term, with 1 for none. */
export const typedCoefficients = (equation: Equation) => equation.terms.map((t) => t.typed ?? 1);

// ---------------------------------------------------------------- working

/** Unknowns a, b, c… skipping letters that look like numbers or symbols already in use. */
export const LETTERS = ["a", "b", "c", "d", "f", "g", "h", "k", "m", "p"];

export interface BalanceSolution extends ReactionWorking {
  kind: "balance";
  equation: Equation | null;
  balance: Balance | null;
}

const rowName = (label: string) => (label === "charge" ? "\\text{charge}" : `\\mathrm{${label}}`);

/** One side of an element's equation, such as "2a + b". */
function sideTerms(equation: Equation, row: Row, side: Term["side"]): string {
  const parts: string[] = [];
  row.each.forEach((n, j) => {
    if (n === 0 || equation.terms[j].side !== side) return;
    const size = Math.abs(n);
    const body = `${size === 1 ? "" : size}${LETTERS[j]}`;
    parts.push(parts.length === 0 ? (n < 0 ? `-${body}` : body) : `${n < 0 ? "-" : "+"} ${body}`);
  });
  return parts.length ? parts.join(" ") : "0";
}

function systemOf(equation: Equation, rows: Row[]): string {
  return aligned(
    rows.map((row) => `${rowName(row.label)}:&\\quad ${sideTerms(equation, row, "left")} = ${sideTerms(equation, row, "right")}`),
  );
}

/** One side of the check, such as "2 × 2 + 1 × 1". */
function checkSide(equation: Equation, row: Row, coefficients: number[], side: Term["side"]): string {
  const parts = row.each
    .map((n, j) => ({ n, j }))
    .filter(({ n, j }) => n !== 0 && equation.terms[j].side === side)
    .map(({ n, j }) => `${coefficients[j]} \\times ${row.label === "charge" ? `(${signedCharge(n)})` : n}`);
  return parts.length ? parts.join(" + ") : "0";
}

const countsSentence = (rows: { label: string; left: number }[]) => {
  const atoms = rows.filter((r) => r.label !== "charge").map((r) => `${r.left} ${r.label}`);
  const charge = rows.find((r) => r.label === "charge");
  const list = atoms.length > 1 ? `${atoms.slice(0, -1).join(", ")} and ${atoms.at(-1)}` : atoms[0];
  return charge ? `${list}, with a total charge of ${signedCharge(charge.left)}` : list;
};

export function solveBalance(problem: BalanceProblem): BalanceSolution {
  const parsed = parseEquation(problem.equation);
  if (!parsed.ok) {
    return impossible<BalanceSolution>(`The equation can’t be read. ${parsed.error}`, parsed.error, {
      kind: "balance",
      equation: null,
      balance: null,
    });
  }
  const equation = parsed.equation;
  const result = balance(equation);
  const { rows } = result;
  const letters = equation.terms.map((_, j) => LETTERS[j]);
  const extra = { kind: "balance" as const, equation, balance: result };

  const steps: Step[] = [
    {
      title: "Give each substance an unknown number",
      tex: [equationTex(equation, letters)],
      note: "Only these numbers in front may change. Changing a small number inside a formula would make a different substance.",
    },
    {
      title: "Make the atoms of each element match",
      tex: [systemOf(equation, rows)],
      note:
        rows.some((r) => r.label === "charge")
          ? "Atoms can’t be made or destroyed, so each element needs the same count on both sides. Charge is conserved too."
          : "Atoms can’t be made or destroyed, so each element needs the same count on both sides.",
    },
  ];

  const plainName = (j: number) => equation.terms[j].formula.plain;
  const texName = (j: number) => `$${equation.terms[j].formula.tex}$`;

  if (result.status === "none") {
    const lonely = rows.find((row) => {
      const sides = new Set(row.each.map((n, j) => (n !== 0 ? equation.terms[j].side : null)).filter(Boolean));
      return sides.size === 1;
    });
    if (lonely && lonely.label !== "charge") {
      const side = equation.terms[lonely.each.findIndex((n) => n !== 0)].side;
      const reason = `${lonely.label} appears only on the ${side === "left" ? "left" : "right"}. Nothing on the other side contains it, so its atoms can never match. Check the formulas, or add the missing substance.`;
      return impossible<BalanceSolution>(reason, reason, extra, steps);
    }
    if (lonely) {
      const reason = "Only one side carries a charge, so the charges can never match. Check the charges, or add electrons (e^-).";
      return impossible<BalanceSolution>(reason, reason, extra, steps);
    }
    const reason = "Every element appears on both sides, but no set of numbers makes all of them match at once. Check the formulas.";
    return impossible<BalanceSolution>(reason, reason, extra, steps);
  }

  if (result.status === "many") {
    const reason = `There is more than one way to balance these, so the numbers aren’t fixed. Usually that means two reactions are written as one: try splitting it, or removing a substance.`;
    steps.push({
      title: "Too few conditions",
      tex: [],
      note: `There are ${equation.terms.length} unknowns, but the conditions only fix ${equation.terms.length - result.freedom} of them once one is chosen. ${result.freedom} can be picked freely.`,
    });
    return impossible<BalanceSolution>(reason, reason, extra, steps);
  }

  if (result.status === "unused") {
    const out = result.vector!.map((f, j) => (f.n === 0 ? j : -1)).filter((j) => j >= 0);
    const reason = `It balances only if ${out.map(texName).join(" and ")} ${out.length === 1 ? "takes" : "take"} no part, so ${out.length === 1 ? "it doesn’t" : "they don’t"} belong in this equation. Remove ${out.length === 1 ? "it" : "them"}, or check the formulas.`;
    const plain = `It balances only if ${out.map(plainName).join(" and ")} take no part. Remove them, or check the formulas.`;
    return impossible<BalanceSolution>(reason, plain, extra, steps);
  }

  if (result.status === "wrong-side") {
    const vector = result.vector!;
    const sign = (j: number) => Math.sign(vector[j].n);
    // Most substances sit on the right side; name the ones whose numbers come out the other sign.
    const majority = Math.sign(vector.reduce((s, _, j) => s + sign(j), 0)) || sign(0);
    const wrong = vector.map((_, j) => j).filter((j) => sign(j) !== majority && vector[j].n !== 0);
    const reason = `The atoms match only with ${wrong.map(texName).join(" and ")} on the other side of the arrow. Move ${wrong.length === 1 ? "it" : "them"} across, then balance again.`;
    const plain = `The atoms match only with ${wrong.map(plainName).join(" and ")} on the other side of the arrow.`;
    return impossible<BalanceSolution>(reason, plain, extra, steps);
  }

  // Balanced: set the largest substance to 1, solve, then clear fractions.
  const coefficients = result.coefficients!;
  const vector = result.vector!;
  const anchor = equation.terms.reduce(
    (best, term, j) => (atomTotal(term.formula) > atomTotal(equation.terms[best].formula) ? j : best),
    0,
  );
  const relative = vector.map((f) => div(f, vector[anchor]));
  const hasFractions = relative.some((f) => f.d !== 1);
  const list = (values: string[]) => values.map((v, j) => `${letters[j]} = ${v}`).join(",\\quad ");

  const most = atomTotal(equation.terms[anchor].formula);
  const alone = equation.terms.filter((t) => atomTotal(t.formula) === most).length === 1;
  steps.push({
    title: "Choose one number and solve for the rest",
    tex: [list(relative.map(texFraction))],
    note: `Start with $${letters[anchor]} = 1$ for ${texName(anchor)}${alone ? ", the substance with the most atoms" : ""}, then use the conditions one at a time to find the others.`,
  });
  if (hasFractions) {
    const lcd = relative.reduce((m, f) => (m * f.d) / gcdOf(m, f.d), 1);
    steps.push({
      title: "Clear the fractions",
      tex: [list(coefficients.map(String))],
      note: `Multiply every number by ${lcd}, the lowest common denominator, to get the smallest whole numbers.`,
    });
  }

  const totals = tally(equation, rows, coefficients);
  steps.push({
    title: "Check every element",
    tex: [
      aligned(
        rows.map(
          (row, i) =>
            `${rowName(row.label)}:&\\quad ${checkSide(equation, row, coefficients, "left")} = ${checkSide(equation, row, coefficients, "right")} = ${row.label === "charge" ? signedCharge(totals[i].left) : totals[i].left}`,
        ),
      ),
    ],
  });

  const molecules = (side: Term["side"]) =>
    equation.terms.reduce((s, t, j) => (t.side === side ? s + coefficients[j] : s), 0);
  const leftMass = equation.terms.reduce(
    (s, t, j) => (t.side === "left" ? s + coefficients[j] * molarMass(t.formula).total : s),
    0,
  );
  const facts: Fact[] = [
    { label: "Each side has", tex: countsTex(totals) },
    { label: "Particles, before and after", tex: `${molecules("left")} \\longrightarrow ${molecules("right")}` },
  ];
  if (!equation.terms.some((t) => t.formula.electron)) {
    facts.push({ label: "Mass on each side, counted in moles", tex: `${N(leftMass)}${U.g}` });
  }

  const typed = typedCoefficients(equation);
  const attempted = equation.terms.some((t) => t.typed !== null);
  let verdict = "";
  if (attempted) {
    const ratio = typed[0] / coefficients[0];
    const multiple = Number.isInteger(ratio) && typed.every((n, j) => n === coefficients[j] * ratio);
    if (multiple && ratio === 1) verdict = " Your numbers were already right.";
    else if (multiple) verdict = ` Your numbers balance too, but they share a factor of ${ratio}. Divide it out for the smallest whole numbers.`;
    else {
      const off = tally(equation, rows, typed).find((r) => r.left !== r.right)!;
      verdict =
        off.label === "charge"
          ? ` With your numbers the charge came to ${signedCharge(off.left)} on the left and ${signedCharge(off.right)} on the right.`
          : ` With your numbers ${off.label} came to ${off.left} on the left and ${off.right} on the right.`;
    }
  }

  const sentence = describeCoefficients(equation, coefficients);
  return {
    ...extra,
    headline: equationTex(equation, coefficients),
    reading: `${sentence.tex} Each side has ${countsSentence(totals)}, so no atom is made or lost.${verdict}`,
    facts,
    steps,
    summary: `Balanced: ${equationPlain(equation, coefficients)}.${verdict}`,
  };
}

const gcdOf = (a: number, b: number): number => (b === 0 ? a : gcdOf(b, a % b));

function countsTex(totals: { label: string; left: number }[]): string {
  return totals
    .map((t) => (t.label === "charge" ? `\\text{charge } ${signedCharge(t.left)}` : `${t.left}\\,\\mathrm{${t.label}}`))
    .join(",\\;\\; ");
}

/** "2 H₂ and 1 O₂ make 2 H₂O." */
function describeCoefficients(equation: Equation, coefficients: number[]) {
  const side = (which: Term["side"]) => {
    const items = equation.terms
      .map((t, j) => ({ t, n: coefficients[j] }))
      .filter(({ t }) => t.side === which)
      .map(({ t, n }) => `${n} $${t.formula.tex}$`);
    return items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : items[0];
  };
  return { tex: `${side("left")} ${equation.terms.filter((t) => t.side === "left").length > 1 || coefficients[0] > 1 ? "make" : "makes"} ${side("right")}.` };
}

