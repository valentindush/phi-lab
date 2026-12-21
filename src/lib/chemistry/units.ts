import { formatNumber, texEquals, texNumber } from "@/lib/format";
import type { Working } from "@/lib/working";
import type { Formula } from "./formula";

export const U = {
  g: "\\,\\text{g}",
  kg: "\\,\\text{kg}",
  mol: "\\,\\text{mol}",
  molar: "\\,\\text{g/mol}",
} as const;

/** Chemistry shows four decimal places, so an amount like 0.9995 mol isn't rounded to 1. */
const PLACES = 4;

export const N = (value: number) => texNumber(value, PLACES);
export const E = (value: number) => texEquals(value, PLACES);

/** Plain text, for screen readers: "8.357 × 10^24". */
export const spoken = (value: number) => formatNumber(value, PLACES).replace(/e(−?\d+)/, " × 10^$1");

/** A value with its unit, as LaTeX. */
export const W = (value: number, unit: keyof typeof U | "") => `${N(value)}${unit ? U[unit] : ""}`;

/** A percentage to two decimal places, as LaTeX, with "=" or "≈". */
export function texPercent(share: number): string {
  const value = share * 100;
  const shown = Number(value.toFixed(2));
  const exact = Math.abs(shown - value) < 1e-9;
  return `${exact ? "=" : "\\approx"} ${shown}\\%`;
}

export const percent = (share: number) => `${formatNumber(share * 100, 2)}%`;

/** "n(H₂O)" and friends. */
export const of = (symbol: string, formula: Formula) => `${symbol}(${formula.tex})`;

/** Turn a typed formula's plain name into inline maths for prose. */
export const inline = (formula: Formula) => `$${formula.tex}$`;

export interface ReactionWorking extends Working {
  /** One sentence for screen readers. */
  summary: string;
}

/**
 * An answer that explains why there is none. `reason` may hold $inline$ maths; `plain` is the
 * same sentence without it, for screen readers.
 */
export function impossible<T extends ReactionWorking>(
  reason: string,
  plain: string,
  extra: Omit<T, keyof ReactionWorking>,
  steps: Working["steps"] = [],
): T {
  return {
    headline: "",
    reading: reason,
    facts: [],
    steps,
    impossible: true,
    summary: `No answer. ${plain}`,
    ...extra,
  } as unknown as T;
}
