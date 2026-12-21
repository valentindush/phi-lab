import { type Formula, parseFormula, tidyChemistry } from "./formula";

/** One substance in an equation, with the coefficient typed in front of it (if any). */
export interface Term {
  side: "left" | "right";
  formula: Formula;
  /** What was typed in front, or null for none. Balancing ignores it; the bench compares it. */
  typed: number | null;
}

export type Arrow = "forward" | "both";

export interface Equation {
  terms: Term[];
  arrow: Arrow;
}

export type EquationResult = { ok: true; equation: Equation } | { ok: false; error: string };

export const MAX_TERMS = 10;

const ARROW = /<=>|<->|⇌|⇄|->|→|⟶|=>|=/;

/** Split one side on plus signs, keeping the + and - that belong to a charge. */
function splitTerms(side: string): string[] {
  const terms: string[] = [];
  let current = "";
  for (let i = 0; i < side.length; i++) {
    const c = side[i];
    if (c === "^") {
      const charge = /^\^(\d+[+-]|[+-]\d*)?/.exec(side.slice(i))![0];
      current += charge;
      i += charge.length - 1;
    } else if (c === "+") {
      terms.push(current);
      current = "";
    } else {
      current += c;
    }
  }
  terms.push(current);
  return terms.map((t) => t.trim());
}

export function parseEquation(text: string): EquationResult {
  const s = tidyChemistry(text).trim().replace(/\.$/, "");
  if (s === "") return { ok: false, error: "Type an equation, such as H2 + O2 -> H2O." };

  const match = ARROW.exec(s);
  if (!match) {
    return { ok: false, error: "Put an arrow -> between what reacts and what forms, as in H2 + O2 -> H2O." };
  }
  const before = s.slice(0, match.index);
  const after = s.slice(match.index + match[0].length);
  if (ARROW.test(after)) return { ok: false, error: "Use one arrow only." };
  const arrow: Arrow = /<|⇌|⇄/.test(match[0]) ? "both" : "forward";

  const terms: Term[] = [];
  for (const [side, part] of [
    ["left", before],
    ["right", after],
  ] as const) {
    if (part.trim() === "") {
      return {
        ok: false,
        error: side === "left" ? "Write what reacts before the arrow." : "Write what forms after the arrow.",
      };
    }
    for (const raw of splitTerms(part)) {
      if (raw === "") return { ok: false, error: "There is a + with nothing on one side of it." };
      const m = /^(\d+)\s*(.*)$/.exec(raw);
      const typed = m ? Number(m[1]) : null;
      const body = m ? m[2] : raw;
      if (typed === 0) return { ok: false, error: `A coefficient of 0 in front of ${body} means it isn’t there.` };
      if (typed !== null && typed > 999) return { ok: false, error: `${typed} is too large a coefficient.` };
      if (body.trim() === "") return { ok: false, error: `${typed} needs a formula after it.` };
      const result = parseFormula(body);
      if (!result.ok) return { ok: false, error: `${body.trim()}: ${result.error}` };
      const duplicate = terms.find((t) => t.side === side && t.formula.key === result.formula.key);
      if (duplicate) {
        return { ok: false, error: `${result.formula.plain} is written twice on one side. Write it once.` };
      }
      terms.push({ side, formula: result.formula, typed });
    }
  }

  if (terms.length > MAX_TERMS) return { ok: false, error: `This lab balances up to ${MAX_TERMS} substances.` };
  return { ok: true, equation: { terms, arrow } };
}

export const reactants = (equation: Equation) => equation.terms.filter((t) => t.side === "left");
export const products = (equation: Equation) => equation.terms.filter((t) => t.side === "right");

/**
 * The equation as LaTeX, with a label in front of each term: a number, a letter for an unknown,
 * or nothing (a coefficient of 1).
 */
export function equationTex(equation: Equation, labels: (string | number | null)[]): string {
  const side = (which: Term["side"]) =>
    equation.terms
      .map((term, i) => ({ term, label: labels[i] }))
      .filter(({ term }) => term.side === which)
      .map(({ term, label }) => {
        const shown = label === null || label === 1 || label === "" ? "" : `${label}\\,`;
        return `${shown}${term.formula.tex}`;
      })
      .join(" + ");
  return `${side("left")} ${equation.arrow === "both" ? "\\rightleftharpoons" : "\\longrightarrow"} ${side("right")}`;
}

/** Plain text, for screen readers: "2 H₂ + O₂ → 2 H₂O". */
export function equationPlain(equation: Equation, coefficients: (number | null)[]): string {
  const side = (which: Term["side"]) =>
    equation.terms
      .map((term, i) => ({ term, n: coefficients[i] }))
      .filter(({ term }) => term.side === which)
      .map(({ term, n }) => `${n && n !== 1 ? `${n} ` : ""}${term.formula.plain}`)
      .join(" + ");
  return `${side("left")} ${equation.arrow === "both" ? "⇌" : "→"} ${side("right")}`;
}
