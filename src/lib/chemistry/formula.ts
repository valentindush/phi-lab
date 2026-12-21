import { elementOf } from "./elements";

/**
 * Reading chemical formulas: H2O, Ca(OH)2, [Cu(NH3)4]SO4, CuSO4·5H2O, SO4^2-, NaCl(aq), e^-.
 * Unicode subscripts and superscripts (H₂O, Fe³⁺) are accepted too.
 */

export type PhysicalState = "s" | "l" | "g" | "aq";

export interface FormulaPart {
  /** How many of this unit: 1 for the main part, 5 in ·5H2O. */
  multiplier: number;
  /** Atoms in one unit, in order of first appearance. */
  atoms: [string, number][];
}

export interface Formula {
  /** Canonical ASCII, such as "CuSO4·5H2O" or "SO4^2-". Identifies the substance. */
  key: string;
  /** LaTeX, upright, with subscripts. */
  tex: string;
  /** Plain text with Unicode subscripts, such as "H₂SO₄". */
  plain: string;
  /** Total atoms of each element, in order of first appearance. */
  atoms: [string, number][];
  /** The main part, then any water (or other units) added after a dot. */
  parts: FormulaPart[];
  charge: number;
  state: PhysicalState | null;
  electron: boolean;
  /** A number after a bracket multiplies what is inside, worth saying in the working. */
  brackets: boolean;
}

export type FormulaResult = { ok: true; formula: Formula } | { ok: false; error: string };

class FormulaError extends Error {}

const SUBSCRIPTS = "₀₁₂₃₄₅₆₇₈₉";
const SUPERSCRIPTS: Record<string, string> = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9",
  "⁺": "+",
  "⁻": "-",
};

/** Turn typographic characters into the ASCII the parser reads. Spaces are kept. */
export function tidyChemistry(text: string): string {
  return text
    .replace(/[₀-₉]/g, (c) => String(SUBSCRIPTS.indexOf(c)))
    .replace(/[⁰¹²³⁴-⁹⁺⁻]+/g, (run) => `^${[...run].map((c) => SUPERSCRIPTS[c]).join("")}`)
    .replace(/\^+/g, "^")
    .replace(/[−–]/g, "-")
    .replace(/[•∙⋅*]/g, "·");
}

const subscript = (n: number) => (n === 1 ? "" : [...String(n)].map((d) => SUBSCRIPTS[Number(d)]).join(""));

const superscript = (charge: number) => {
  if (charge === 0) return "";
  const size = Math.abs(charge);
  const digits = size === 1 ? "" : [...String(size)].map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]).join("");
  return digits + (charge > 0 ? "⁺" : "⁻");
};

const chargeText = (charge: number) =>
  charge === 0 ? "" : `^${Math.abs(charge) === 1 ? "" : Math.abs(charge)}${charge > 0 ? "+" : "-"}`;

export const chargeTex = (charge: number) =>
  charge === 0 ? "" : `^{${Math.abs(charge) === 1 ? "" : Math.abs(charge)}${charge > 0 ? "+" : "-"}}`;

/** A charge as a signed number for the working, such as +2 or −1. */
export const signedCharge = (charge: number) => (charge > 0 ? `+${charge}` : charge < 0 ? `-${-charge}` : "0");

const MAX_COUNT = 9999;

interface Piece {
  counts: Map<string, number>;
  tex: string;
  plain: string;
  ascii: string;
}

class Reader {
  i = 0;
  brackets = false;
  constructor(readonly s: string) {}

  get rest() {
    return this.s.slice(this.i);
  }

  count(): number | null {
    const match = /^\d+/.exec(this.rest);
    if (!match) return null;
    this.i += match[0].length;
    const n = Number(match[0]);
    if (n > MAX_COUNT) throw new FormulaError(`${n} is more atoms than this lab counts.`);
    return n;
  }
}

const add = (into: Map<string, number>, symbol: string, n: number) =>
  into.set(symbol, (into.get(symbol) ?? 0) + n);

const STATE = /^\((s|l|g|aq)\)$/;

function sequence(r: Reader, closer: string | null): Piece {
  const piece: Piece = { counts: new Map(), tex: "", plain: "", ascii: "" };

  while (r.i < r.s.length) {
    const c = r.s[r.i];

    if (c >= "A" && c <= "Z") {
      const next = r.s[r.i + 1];
      const symbol = next >= "a" && next <= "z" ? c + next : c;
      if (!elementOf(symbol)) throw new FormulaError(`There is no element ${symbol}.`);
      r.i += symbol.length;
      if (r.s[r.i] >= "a" && r.s[r.i] <= "z") {
        throw new FormulaError(`There is no element ${symbol}${r.s[r.i]}. Symbols have at most two letters.`);
      }
      const n = r.count() ?? 1;
      if (n === 0) throw new FormulaError(`A count of 0 means no ${symbol}: leave it out.`);
      add(piece.counts, symbol, n);
      piece.tex += n === 1 ? symbol : `${symbol}_{${n}}`;
      piece.plain += symbol + subscript(n);
      piece.ascii += n === 1 ? symbol : `${symbol}${n}`;
      continue;
    }

    if (c === "(" || c === "[") {
      if (c === "(" && STATE.test(r.rest)) break;
      const close = c === "(" ? ")" : "]";
      r.i += 1;
      const inner = sequence(r, close);
      if (r.s[r.i] !== close) throw new FormulaError(`A bracket opens but never closes. Add a ${close}.`);
      r.i += 1;
      if (inner.counts.size === 0) throw new FormulaError("There is nothing inside the brackets.");
      const n = r.count() ?? 1;
      if (n === 0) throw new FormulaError("A count of 0 after a bracket means none of it: leave it out.");
      for (const [symbol, k] of inner.counts) add(piece.counts, symbol, k * n);
      r.brackets ||= n > 1;
      const [open, shut] = c === "(" ? ["(", ")"] : ["[", "]"];
      piece.tex += `${open}${inner.tex}${shut}${n === 1 ? "" : `_{${n}}`}`;
      piece.plain += `${open}${inner.plain}${shut}${subscript(n)}`;
      piece.ascii += `${open}${inner.ascii}${shut}${n === 1 ? "" : n}`;
      continue;
    }

    if (c === closer) break;
    if (c === ")" || c === "]") throw new FormulaError(`There is a ${c} with no bracket before it to close.`);
    if (c >= "a" && c <= "z") {
      throw new FormulaError("Element symbols start with a capital letter, as in Na, Cl or H.");
    }
    if (c >= "0" && c <= "9") {
      throw new FormulaError(
        piece.counts.size === 0
          ? "Leave out the number in front. It counts whole molecules, not the atoms in one."
          : "A number goes straight after the symbol it counts, as in H2O.",
      );
    }
    break;
  }
  return piece;
}

const ELECTRON: Formula = {
  key: "e^-",
  tex: "\\mathrm{e^{-}}",
  plain: "e⁻",
  atoms: [],
  parts: [],
  charge: -1,
  state: null,
  electron: true,
  brackets: false,
};

export function parseFormula(text: string): FormulaResult {
  const s = tidyChemistry(text).replace(/\s+/g, "").replace(/\./g, "·");
  if (s === "") return { ok: false, error: "Type a formula, such as H2O or NaCl." };
  if (s === "e^-" || s === "e^1-") return { ok: true, formula: ELECTRON };
  if (s === "e") return { ok: false, error: "For an electron, write e^- with its charge." };

  try {
    const r = new Reader(s);
    const main = sequence(r, null);
    if (main.counts.size === 0) {
      const c = s[r.i];
      throw new FormulaError(
        c === "·" ? "Start with the main formula, then the dot, as in CuSO4·5H2O." : `Can’t read “${c}” here.`,
      );
    }

    const parts: { multiplier: number; piece: Piece }[] = [{ multiplier: 1, piece: main }];
    let tex = main.tex;
    let plain = main.plain;
    let ascii = main.ascii;
    while (s[r.i] === "·") {
      r.i += 1;
      const n = r.count() ?? 1;
      if (n === 0) throw new FormulaError("A count of 0 after the dot means none: leave that part out.");
      const piece = sequence(r, null);
      if (piece.counts.size === 0) throw new FormulaError("Write what the dot adds, as in CuSO4·5H2O.");
      parts.push({ multiplier: n, piece });
      tex += `\\cdot ${n === 1 ? "" : n}${piece.tex}`;
      plain += `·${n === 1 ? "" : n}${piece.plain}`;
      ascii += `·${n === 1 ? "" : n}${piece.ascii}`;
    }

    let charge = 0;
    if (s[r.i] === "^") {
      const match = /^\^(?:(\d+)([+-])|([+-])(\d*))/.exec(r.rest);
      if (!match) throw new FormulaError("Write a charge after ^ as a number and a sign, as in SO4^2- or Na^+.");
      const size = Number(match[1] ?? (match[4] || 1));
      const sign = (match[2] ?? match[3]) === "+" ? 1 : -1;
      if (size === 0) throw new FormulaError("A charge of 0 needs no ^. Leave it off.");
      if (size > 9) throw new FormulaError("That charge is larger than any real ion carries.");
      charge = sign * size;
      r.i += match[0].length;
    } else if (s[r.i] === "+" || s[r.i] === "-") {
      throw new FormulaError("Write a charge after ^, as in Na^+ or SO4^2-.");
    }

    let state: PhysicalState | null = null;
    const stateMatch = STATE.exec(r.rest);
    if (stateMatch) {
      state = stateMatch[1] as PhysicalState;
      r.i = s.length;
    }

    if (r.i < s.length) {
      const c = s[r.i];
      throw new FormulaError(
        c === "("
          ? "Only (s), (l), (g) or (aq) can follow a charge or end a formula."
          : `Can’t read “${c}” here.`,
      );
    }

    const totals = new Map<string, number>();
    for (const { multiplier, piece } of parts) {
      for (const [symbol, n] of piece.counts) add(totals, symbol, n * multiplier);
    }

    const stateTex = state ? `\\,(\\mathrm{${state}})` : "";
    return {
      ok: true,
      formula: {
        key: ascii + chargeText(charge) + (state ? `(${state})` : ""),
        tex: `\\mathrm{${tex}${chargeTex(charge)}}${stateTex}`,
        plain: plain + superscript(charge) + (state ? `(${state})` : ""),
        atoms: [...totals],
        parts: parts.map(({ multiplier, piece }) => ({ multiplier, atoms: [...piece.counts] })),
        charge,
        state,
        electron: false,
        brackets: r.brackets,
      },
    };
  } catch (e) {
    if (e instanceof FormulaError) return { ok: false, error: e.message };
    throw e;
  }
}

/** Atoms in one formula unit. */
export const atomTotal = (formula: Formula) => formula.atoms.reduce((sum, [, n]) => sum + n, 0);

export const countOf = (formula: Formula, symbol: string) =>
  formula.atoms.find(([s]) => s === symbol)?.[1] ?? 0;
