/** Exact fractions for balancing, where 1/2 must stay 1/2 rather than 0.49999. */
export interface Fraction {
  n: number;
  d: number;
}

export function gcd(a: number, b: number): number {
  let [x, y] = [Math.abs(a), Math.abs(b)];
  while (y) [x, y] = [y, x % y];
  return x;
}

export const lcm = (a: number, b: number) => (a === 0 || b === 0 ? 0 : Math.abs(a * b) / gcd(a, b));

export function frac(n: number, d = 1): Fraction {
  if (d === 0) throw new Error("Division by zero");
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) throw new Error("Fraction too large");
  const sign = d < 0 ? -1 : 1;
  const g = gcd(n, d) || 1;
  return { n: (sign * n) / g || 0, d: (sign * d) / g };
}

export const ZERO = frac(0);
export const ONE = frac(1);

export const add = (a: Fraction, b: Fraction) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Fraction, b: Fraction) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Fraction, b: Fraction) => frac(a.n * b.n, a.d * b.d);
export const div = (a: Fraction, b: Fraction) => frac(a.n * b.d, a.d * b.n);
export const isZero = (a: Fraction) => a.n === 0;

export function texFraction(f: Fraction): string {
  if (f.d === 1) return String(f.n);
  return `${f.n < 0 ? "-" : ""}\\tfrac{${Math.abs(f.n)}}{${f.d}}`;
}

/**
 * The null space of a matrix: every vector x with Mx = 0, as a basis. Gauss–Jordan elimination
 * over exact fractions.
 */
export function nullSpace(matrix: number[][], columns: number): Fraction[][] {
  const rows = matrix.map((row) => row.map((v) => frac(v)));
  const pivots: number[] = [];
  let r = 0;
  for (let c = 0; c < columns && r < rows.length; c++) {
    const p = rows.findIndex((row, i) => i >= r && !isZero(row[c]));
    if (p === -1) continue;
    [rows[r], rows[p]] = [rows[p], rows[r]];
    const pivot = rows[r][c];
    rows[r] = rows[r].map((v) => div(v, pivot));
    for (let i = 0; i < rows.length; i++) {
      if (i === r || isZero(rows[i][c])) continue;
      const factor = rows[i][c];
      rows[i] = rows[i].map((v, j) => sub(v, mul(factor, rows[r][j])));
    }
    pivots.push(c);
    r++;
  }

  const free = Array.from({ length: columns }, (_, c) => c).filter((c) => !pivots.includes(c));
  return free.map((f) => {
    const v = Array.from({ length: columns }, () => ZERO);
    v[f] = ONE;
    pivots.forEach((c, i) => {
      v[c] = frac(-rows[i][f].n, rows[i][f].d);
    });
    return v;
  });
}

/** Scale a vector of fractions to the smallest whole numbers in the same ratio. */
export function wholeNumbers(v: Fraction[]): number[] {
  const denominator = v.reduce((m, f) => lcm(m, f.d), 1);
  const ints = v.map((f) => (f.n * denominator) / f.d);
  const divisor = ints.reduce((g, n) => gcd(g, n), 0) || 1;
  return ints.map((n) => n / divisor);
}
