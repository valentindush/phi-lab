import { formatNumber, texEquals, texNumber } from "@/lib/format";

/** Units as LaTeX, with a thin space in front. */
export const U = {
  m: "\\,\\text{m}",
  mps: "\\,\\text{m/s}",
  mps2: "\\,\\text{m/s}^2",
  m2ps2: "\\,\\text{m}^2/\\text{s}^2",
  s: "\\,\\text{s}",
  hz: "\\,\\text{Hz}",
  radps: "\\,\\text{rad/s}",
  rad: "\\,\\text{rad}",
} as const;

/** The same units for plain text. */
export const PLAIN = {
  m: "m",
  mps: "m/s",
  mps2: "m/s²",
  s: "s",
  hz: "Hz",
  radps: "rad/s",
} as const;

export const N = texNumber;
/** A number inside a product, always bracketed: (2)(−3). */
export const B = (value: number) => `(${texNumber(value)})`;
/** "= 5 m" or "≈ 5.385 m". */
export const E = (value: number, unit = "") => `${texEquals(value)}${unit}`;
/** "5 m". */
export const W = (value: number, unit = "") => `${texNumber(value)}${unit}`;

export const plain = (value: number, unit: string) => `${formatNumber(value)} ${unit}`;
