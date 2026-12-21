import { AVOGADRO } from "./elements";
import { parseEquation, type Term } from "./equation";
import { EXAMPLES, exampleFor, type ReactionExample } from "./examples";
import { parseFormula } from "./formula";
import { molarMass } from "./mass";
import {
  type AmountsQuestion,
  type AmountUnit,
  type MassQuestion,
  type Measured,
  type Mode,
  MODES,
  type ReactionProblem,
  type SampleUnit,
  sameProblem,
} from "./problem";

export interface MassInputs {
  formula: string;
  question: MassQuestion;
  value: number;
  unit: SampleUnit;
}

/** What you have of one reactant. In excess means "more than enough", with no amount. */
export interface Supply {
  value: number;
  unit: AmountUnit;
  excess: boolean;
}

export interface AmountsInputs {
  question: AmountsQuestion;
  /** Keyed by formula, so amounts survive edits to the rest of the equation. */
  supplies: Record<string, Supply>;
  /** The product to make. Null means the first one. */
  target: { key: string | null; value: number; unit: AmountUnit };
}

export interface ReactionsState {
  mode: Mode;
  mass: MassInputs;
  /** Shared by balancing and reacting amounts, so you can balance an equation and then use it. */
  equation: string;
  amounts: AmountsInputs;
  /** The inputs the current answer belongs to. */
  solved: ReactionProblem | null;
  live: boolean;
  /** Bumped on each explicit compute, to replay the reaction. */
  runs: number;
  exampleId: string | null;
}

export type ReactionsAction =
  | { type: "set-mode"; mode: Mode }
  | { type: "set-formula"; text: string }
  | { type: "set-mass-question"; question: MassQuestion }
  | { type: "set-sample"; value: number }
  | { type: "set-sample-unit"; unit: SampleUnit }
  | { type: "set-equation"; text: string }
  | { type: "set-amounts-question"; question: AmountsQuestion }
  | { type: "set-supply"; key: string; value: number }
  | { type: "set-supply-unit"; key: string; unit: AmountUnit | "excess" }
  | { type: "set-target"; key: string }
  | { type: "set-target-value"; value: number }
  | { type: "set-target-unit"; unit: AmountUnit }
  | { type: "set-live"; live: boolean }
  | { type: "compute" }
  | { type: "load"; exampleId: string };

const tidy = (value: number) => Number(value.toPrecision(6));

const DEFAULT_SUPPLY: Supply = { value: 10, unit: "g", excess: false };

/** The first reactant starts measured, the rest in excess, until you say otherwise. */
export const supplyOf = (inputs: AmountsInputs, key: string, position: number): Supply =>
  inputs.supplies[key] ?? { ...DEFAULT_SUPPLY, excess: position > 0 };

export function equationTerms(equation: string): { reactants: Term[]; products: Term[] } {
  const parsed = parseEquation(equation);
  if (!parsed.ok) return { reactants: [], products: [] };
  return {
    reactants: parsed.equation.terms.filter((t) => t.side === "left"),
    products: parsed.equation.terms.filter((t) => t.side === "right"),
  };
}

export function currentProblem(state: ReactionsState): ReactionProblem {
  switch (state.mode) {
    case "mass": {
      const { formula, question, value, unit } = state.mass;
      return { mode: "mass", formula, question, sample: question === "sample" ? { value, unit } : null };
    }
    case "balance":
      return { mode: "balance", equation: state.equation };
    case "amounts": {
      const { question, target } = state.amounts;
      const { reactants, products } = equationTerms(state.equation);
      const given: Measured[] =
        question === "react"
          ? reactants
              .map((t, i) => ({ key: t.formula.key, supply: supplyOf(state.amounts, t.formula.key, i) }))
              .filter(({ supply }) => !supply.excess)
              .map(({ key, supply }) => ({ key, value: supply.value, unit: supply.unit }))
          : [];
      const product = products.find((p) => p.formula.key === target.key) ?? products[0];
      return {
        mode: "amounts",
        equation: state.equation,
        question,
        given,
        target: question === "make" && product ? { key: product.formula.key, value: target.value, unit: target.unit } : null,
      };
    }
  }
}

export const isStale = (state: ReactionsState): boolean =>
  state.solved !== null && !sameProblem(state.solved, currentProblem(state));

export function initialState(mode: Mode): ReactionsState {
  const blank: ReactionsState = {
    mode,
    mass: { formula: "H2O", question: "molar", value: 1, unit: "g" },
    equation: "H2 + O2 -> H2O",
    amounts: { question: "react", supplies: {}, target: { key: null, value: 10, unit: "g" } },
    solved: null,
    live: false,
    runs: 0,
    exampleId: null,
  };
  // Every mode starts on its first example, so switching modes never lands on blanks.
  const seeded = MODES.reduce((state, m) => withExample(state, exampleFor(m)), blank);
  return withExample({ ...seeded, mode }, exampleFor(mode));
}

function withExample(state: ReactionsState, example: ReactionExample): ReactionsState {
  const next: ReactionsState = { ...state, mode: example.mode, solved: null, exampleId: example.id };
  switch (example.mode) {
    case "mass":
      next.mass = {
        formula: example.formula,
        question: example.question,
        value: example.sample?.value ?? state.mass.value,
        unit: example.sample?.unit ?? state.mass.unit,
      };
      break;
    case "balance":
      next.equation = example.equation;
      break;
    case "amounts": {
      next.equation = example.equation;
      const { reactants } = equationTerms(example.equation);
      if (example.question === "react") {
        const supplies: Record<string, Supply> = { ...state.amounts.supplies };
        for (const t of reactants) {
          const given = example.given[t.formula.key];
          supplies[t.formula.key] = given ? { ...given, excess: false } : { ...DEFAULT_SUPPLY, excess: true };
        }
        next.amounts = { ...state.amounts, question: "react", supplies };
      } else {
        next.amounts = { ...state.amounts, question: "make", target: example.target };
      }
      break;
    }
  }
  return next;
}

/** Molar mass of a formula key, or null if it can't be read. */
function molarOf(key: string): number | null {
  const parsed = parseFormula(key);
  if (!parsed.ok || parsed.formula.electron) return null;
  return molarMass(parsed.formula).total || null;
}

/** Re-express an amount in another unit, keeping the same quantity of substance. */
function convertAmount(value: number, from: AmountUnit, to: AmountUnit, molar: number | null): number {
  if (from === to) return value;
  const grams = from === "kg" ? value * 1000 : from === "g" ? value : molar ? value * molar : null;
  if (grams === null) return value;
  if (to === "g") return tidy(grams);
  if (to === "kg") return tidy(grams / 1000);
  return molar ? tidy(grams / molar) : value;
}

export function reactionsReducer(state: ReactionsState, action: ReactionsAction): ReactionsState {
  const next = apply(state, action);
  if (next === state || action.type === "compute") return next;
  // With live results on, the answer follows every edit instead of going stale.
  return next.live && next.solved && isStale(next) ? { ...next, solved: currentProblem(next) } : next;
}

function apply(state: ReactionsState, action: ReactionsAction): ReactionsState {
  switch (action.type) {
    case "set-mode":
      return action.mode === state.mode ? state : { ...state, mode: action.mode, solved: null, exampleId: null };

    // A different substance is a different story, so the example's text goes.
    case "set-formula":
      return { ...state, mass: { ...state.mass, formula: action.text }, exampleId: null };

    case "set-mass-question":
      return { ...state, mass: { ...state.mass, question: action.question } };

    case "set-sample":
      return { ...state, mass: { ...state.mass, value: action.value } };

    case "set-sample-unit": {
      const { value, unit, formula } = state.mass;
      if (action.unit === unit) return state;
      const molar = molarOf(formula);
      let converted = value;
      if (molar) {
        const moles = unit === "g" ? value / molar : unit === "mol" ? value : value / AVOGADRO;
        converted = tidy(action.unit === "g" ? moles * molar : action.unit === "mol" ? moles : moles * AVOGADRO);
      }
      return { ...state, mass: { ...state.mass, unit: action.unit, value: converted } };
    }

    case "set-equation":
      return { ...state, equation: action.text, exampleId: null };

    case "set-amounts-question":
      return { ...state, amounts: { ...state.amounts, question: action.question } };

    case "set-supply": {
      const position = equationTerms(state.equation).reactants.findIndex((t) => t.formula.key === action.key);
      const supply = supplyOf(state.amounts, action.key, Math.max(0, position));
      return {
        ...state,
        amounts: { ...state.amounts, supplies: { ...state.amounts.supplies, [action.key]: { ...supply, value: action.value } } },
      };
    }

    case "set-supply-unit": {
      const position = equationTerms(state.equation).reactants.findIndex((t) => t.formula.key === action.key);
      const supply = supplyOf(state.amounts, action.key, Math.max(0, position));
      const updated: Supply =
        action.unit === "excess"
          ? { ...supply, excess: true }
          : {
              excess: false,
              unit: action.unit,
              value: convertAmount(supply.value, supply.unit, action.unit, molarOf(action.key)),
            };
      return { ...state, amounts: { ...state.amounts, supplies: { ...state.amounts.supplies, [action.key]: updated } } };
    }

    case "set-target":
      return { ...state, amounts: { ...state.amounts, target: { ...state.amounts.target, key: action.key } } };

    case "set-target-value":
      return { ...state, amounts: { ...state.amounts, target: { ...state.amounts.target, value: action.value } } };

    case "set-target-unit": {
      const { target } = state.amounts;
      const { products } = equationTerms(state.equation);
      const key = (products.find((p) => p.formula.key === target.key) ?? products[0])?.formula.key;
      const value = convertAmount(target.value, target.unit, action.unit, key ? molarOf(key) : null);
      return { ...state, amounts: { ...state.amounts, target: { ...target, unit: action.unit, value } } };
    }

    case "set-live":
      return { ...state, live: action.live };

    case "compute":
      return { ...state, solved: currentProblem(state), runs: state.runs + 1 };

    case "load": {
      const example = EXAMPLES.find((e) => e.id === action.exampleId);
      return example ? withExample(state, example) : state;
    }
  }
}
