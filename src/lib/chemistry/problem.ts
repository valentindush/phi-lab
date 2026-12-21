/** The three kinds of calculation on the bench. */
export const MODES = ["mass", "balance", "amounts"] as const;
export type Mode = (typeof MODES)[number];

export const isMode = (value: unknown): value is Mode => MODES.includes(value as Mode);

export const MODE_INFO: Record<Mode, { name: string; short: string; summary: string }> = {
  mass: {
    name: "Molar mass",
    short: "Mass",
    summary: "What a mole of a substance weighs, and how many particles a sample holds",
  },
  balance: {
    name: "Balancing",
    short: "Balance",
    summary: "The numbers in front that make every atom add up",
  },
  amounts: {
    name: "Reacting amounts",
    short: "Amounts",
    summary: "Which reactant runs out first, and how much forms",
  },
};

// ---------------------------------------------------------------- molar mass

export const SAMPLE_UNITS = ["g", "mol", "particles"] as const;
export type SampleUnit = (typeof SAMPLE_UNITS)[number];

export type MassQuestion = "molar" | "sample";

export interface MassProblem {
  mode: "mass";
  formula: string;
  question: MassQuestion;
  /** The sample to convert, for the "sample" question. */
  sample: { value: number; unit: SampleUnit } | null;
}

// ---------------------------------------------------------------- balancing

export interface BalanceProblem {
  mode: "balance";
  equation: string;
}

// ---------------------------------------------------------------- reacting amounts

export const AMOUNT_UNITS = ["g", "kg", "mol"] as const;
export type AmountUnit = (typeof AMOUNT_UNITS)[number];

export interface Amount {
  value: number;
  unit: AmountUnit;
}

/** An amount of one substance, named by its formula key. */
export type Measured = Amount & { key: string };

export type AmountsQuestion = "react" | "make";

export interface AmountsProblem {
  mode: "amounts";
  equation: string;
  question: AmountsQuestion;
  /** For "react": the reactants you have measured. Any not listed are in excess. */
  given: Measured[];
  /** For "make": the product you want, and how much. */
  target: Measured | null;
}

export type ReactionProblem = MassProblem | BalanceProblem | AmountsProblem;

export const sameProblem = (a: ReactionProblem, b: ReactionProblem) => JSON.stringify(a) === JSON.stringify(b);
