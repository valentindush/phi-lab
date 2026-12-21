/** A round step (1, 2 or 5 times a power of ten) at least as large as `rough`. */
export function niceStep(rough: number): number {
  const power = 10 ** Math.floor(Math.log10(rough));
  const lead = rough / power;
  return (lead <= 1 ? 1 : lead <= 2 ? 2 : lead <= 5 ? 5 : 10) * power;
}

/** How many minor divisions read naturally inside one major step. */
export function minorDivisions(step: number): number {
  const lead = Math.round(step / 10 ** Math.floor(Math.log10(step) + 1e-9));
  return lead === 2 ? 4 : 5;
}

/** Multiples of `step` from lo to hi inclusive, free of accumulated rounding error. */
export function ticks(lo: number, hi: number, step: number): number[] {
  const first = Math.ceil(lo / step - 1e-9);
  const last = Math.floor(hi / step + 1e-9);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => {
    const n = first + i;
    return n === 0 ? 0 : Number((n * step).toPrecision(12));
  });
}
