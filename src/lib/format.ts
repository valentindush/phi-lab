const toDegrees = (rad: number) => (rad * 180) / Math.PI;

export type AngleUnit = "deg" | "rad";

const DECIMALS = 3;

interface Rounded {
  mantissa: string;
  exponent: number | null;
  exact: boolean;
}

const trim = (s: string) => (s.includes(".") ? s.replace(/\.?0+$/, "") : s);

function round(value: number, decimals = DECIMALS): Rounded {
  if (value === 0) return { mantissa: "0", exponent: null, exact: true };
  const size = Math.abs(value);

  if (size >= 1e6 || size < 1e-2) {
    const [m, e] = value.toExponential(decimals).split("e");
    const mantissa = trim(m);
    const exponent = Number(e);
    const shown = Number(`${mantissa}e${exponent}`);
    return { mantissa, exponent, exact: isSame(shown, value) };
  }

  const mantissa = trim(value.toFixed(decimals));
  return { mantissa, exponent: null, exact: isSame(Number(mantissa), value) };
}

const isSame = (a: number, b: number) =>
  Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b));

/** Plain text, for plot labels and screen readers. Uses a real minus sign. */
export function formatNumber(value: number, decimals = DECIMALS): string {
  const { mantissa, exponent } = round(value, decimals);
  const body = exponent === null ? mantissa : `${mantissa}e${exponent}`;
  return body.replaceAll("-", "−");
}

/**
 * What goes into an input field: ASCII only, so it can be parsed again. Very large and very
 * small numbers keep their digits while editing (no `decimals`) and turn compact at rest.
 */
export function formatInput(value: number, decimals?: number): string {
  if (value === 0) return "0";
  const size = Math.abs(value);
  if (size >= 1e6 || size < 10 ** -(decimals ?? 4)) {
    return decimals === undefined
      ? String(Number(value.toPrecision(10)))
      : String(value.toExponential(2)).replace(/\.?0+e/, "e").replace("+", "");
  }
  return trim(value.toFixed(decimals ?? 4));
}

/** LaTeX for a number. */
export function texNumber(value: number, decimals = DECIMALS): string {
  const { mantissa, exponent } = round(value, decimals);
  return exponent === null ? mantissa : `${mantissa} \\times 10^{${exponent}}`;
}

/** LaTeX for a number being substituted into a product: negatives get brackets. */
export function texFactor(value: number): string {
  const body = texNumber(value);
  return value < 0 || body.includes("times") ? `(${body})` : body;
}

/** "= 5" when the shown digits are the whole story, "≈ 5.385" when rounded. */
export function texEquals(value: number, decimals = DECIMALS): string {
  return `${round(value, decimals).exact ? "=" : "\\approx"} ${texNumber(value, decimals)}`;
}

export function formatAngle(rad: number, unit: AngleUnit): string {
  return unit === "deg" ? `${formatNumber(toDegrees(rad), 1)}°` : `${formatNumber(rad, 2)} rad`;
}

export function texAngle(rad: number, unit: AngleUnit): string {
  return unit === "deg"
    ? `${texFixed(toDegrees(rad), 2)}^\\circ`
    : `${texFixed(rad, 4)}\\text{ rad}`;
}

export function texAngleEquals(rad: number, unit: AngleUnit): string {
  const value = unit === "deg" ? toDegrees(rad) : rad;
  const shown = Number(value.toFixed(unit === "deg" ? 2 : 4));
  const exact = value === 0 || isSame(shown, value);
  return `${exact ? "=" : "\\approx"} ${texAngle(rad, unit)}`;
}

const texFixed = (value: number, decimals: number) => trim(value.toFixed(decimals));

/**
 * Parse what someone typed. Accepts a comma as the decimal mark and a typographic
 * minus. Returns null for anything that is not a complete number.
 */
export function parseNumber(text: string): number | null {
  const cleaned = text.trim().replace(/−/g, "-").replace(",", ".");
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}
