import { Fragment } from "react";

/**
 * In chemistry, colour means an element. The inks follow the usual model-kit colours where the
 * palette allows (carbon black, oxygen red, nitrogen blue, sulfur yellow, chlorine green) and
 * hand the rest out in order. Hydrogen is a white ball. Every atom also carries its symbol.
 */
export interface AtomInk {
  fill: string;
  text: string;
  stroke: string;
}

type InkName = "a" | "b" | "c" | "d" | "e" | "r";

const PREFERRED: Record<string, InkName> = {
  C: "r",
  O: "b",
  N: "a",
  S: "c",
  P: "c",
  Cl: "e",
  F: "e",
  Br: "b",
  I: "d",
};

/** Metals and the rest take whatever is free, in this order. */
const FALLBACK: InkName[] = ["d", "e", "a", "c", "b", "r"];

const HYDROGEN: AtomInk = { fill: "var(--field)", text: "var(--foreground)", stroke: "var(--foreground)" };
const OVERFLOW: AtomInk = { fill: "var(--muted-foreground)", text: "var(--background)", stroke: "var(--muted-foreground)" };

const ink = (name: InkName): AtomInk => ({ fill: `var(--ink-${name})`, text: "var(--background)", stroke: `var(--ink-${name})` });

/** Inks for the elements in view. Keep the order stable so colours don't jump while typing. */
export function elementInks(symbols: string[]): Record<string, AtomInk> {
  const taken = new Set<InkName>();
  const result: Record<string, AtomInk> = {};
  for (const symbol of symbols) {
    if (symbol === "H") {
      result[symbol] = HYDROGEN;
      continue;
    }
    const preferred = PREFERRED[symbol];
    const choice = preferred && !taken.has(preferred) ? preferred : FALLBACK.find((n) => !taken.has(n));
    if (choice) {
      taken.add(choice);
      result[symbol] = ink(choice);
    } else {
      result[symbol] = OVERFLOW;
    }
  }
  return result;
}

// ---------------------------------------------------------------- molecule clusters

export interface Placed {
  symbol: string;
  /** In atom radii from the centre of the cluster. */
  x: number;
  y: number;
}

export interface Cluster {
  atoms: Placed[];
  /** Half-width and half-height, in atom radii, including the atoms themselves. */
  rx: number;
  ry: number;
}

/** Distance between bonded atom centres, in radii. A little under 2 so they overlap like a model. */
const BOND = 1.8;

/**
 * Lay one formula unit out as a cluster of touching balls. It is not the real shape: the central
 * atom goes in the middle, then the rest around it, hydrogen last. Small molecules get a tidy
 * arrangement (water comes out bent); larger ones fill rings of a honeycomb.
 */
export function clusterOf(atoms: [string, number][]): Cluster {
  const order = atoms
    .map(([symbol, count], i) => ({ symbol, count, i }))
    .sort((a, b) => Number(a.symbol === "H") - Number(b.symbol === "H") || a.count - b.count || a.i - b.i);
  const list = order.flatMap(({ symbol, count }) => Array.from({ length: count }, () => symbol));
  if (list.length === 0) return { atoms: [], rx: 0, ry: 0 };

  const placed: Placed[] = [];
  const n = list.length;
  if (n <= 7) {
    placed.push({ symbol: list[0], x: 0, y: 0 });
    const around = n - 1;
    const centre = list[0];
    const angles =
      around === 1
        ? [0]
        : around === 2
          ? ["O", "S", "Se"].includes(centre)
            ? [150, 30]
            : [180, 0]
          : around === 4
            ? [225, 315, 45, 135]
            : Array.from({ length: around }, (_, k) => -90 + (360 * k) / around);
    angles.forEach((deg, k) => {
      const rad = (deg * Math.PI) / 180;
      placed.push({ symbol: list[k + 1], x: BOND * Math.cos(rad), y: BOND * Math.sin(rad) });
    });
  } else {
    // A honeycomb, filled ring by ring outwards. A partial outer ring is spread evenly.
    const reach = Math.ceil(Math.sqrt(n)) + 1;
    const spots: { x: number; y: number; d: number; a: number }[] = [];
    for (let q = -reach; q <= reach; q++) {
      for (let r = -reach; r <= reach; r++) {
        const x = BOND * (q + r / 2);
        const y = BOND * ((r * Math.sqrt(3)) / 2);
        spots.push({ x, y, d: Math.round(Math.hypot(x, y) * 1000), a: Math.atan2(y, x) });
      }
    }
    const shells = new Map<number, typeof spots>();
    for (const spot of spots) shells.set(spot.d, [...(shells.get(spot.d) ?? []), spot]);
    let next = 0;
    for (const d of [...shells.keys()].sort((a, b) => a - b)) {
      if (next >= n) break;
      const shell = shells.get(d)!.sort((a, b) => a.a - b.a);
      const take = Math.min(shell.length, n - next);
      for (let k = 0; k < take; k++) {
        const spot = shell[Math.floor((k * shell.length) / take)];
        placed.push({ symbol: list[next++], x: spot.x, y: spot.y });
      }
    }
  }

  // Centre the cluster on its bounding box, so a lopsided one (H2, bent water) sits evenly.
  const xs = placed.map((p) => p.x);
  const ys = placed.map((p) => p.y);
  const [midX, midY] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const centred = placed.map((p) => ({ ...p, x: p.x - midX, y: p.y - midY }));
  const rx = Math.max(...centred.map((p) => Math.abs(p.x))) + 1;
  const ry = Math.max(...centred.map((p) => Math.abs(p.y))) + 1;
  return { atoms: centred, rx, ry };
}

/** A cluster drawn at (x, y) with atoms of radius r. */
export function ClusterShape({
  cluster,
  x,
  y,
  r,
  inks,
  className,
  style,
}: {
  cluster: Cluster;
  x: number;
  y: number;
  r: number;
  inks: Record<string, AtomInk>;
  className?: string;
  style?: React.CSSProperties;
}) {
  const showSymbols = r >= 7;
  // Draw hydrogens first so the heavier atoms sit on top, as in a space-filling model.
  const atoms = [...cluster.atoms].sort((a, b) => Number(b.symbol === "H") - Number(a.symbol === "H"));
  return (
    <g className={className} style={style}>
      {atoms.map((atom, i) => {
        const tone = inks[atom.symbol] ?? OVERFLOW;
        const cx = x + atom.x * r;
        const cy = y + atom.y * r;
        return (
          <Fragment key={i}>
            <circle cx={cx} cy={cy} r={r} fill={tone.fill} stroke={tone.stroke} strokeWidth={Math.max(1, r * 0.09)} />
            {showSymbols && (
              <text
                x={cx}
                y={cy}
                dy="0.35em"
                textAnchor="middle"
                fill={tone.text}
                fontSize={atom.symbol.length > 1 ? r * 0.85 : r * 1.05}
                fontWeight={600}
              >
                {atom.symbol}
              </text>
            )}
          </Fragment>
        );
      })}
    </g>
  );
}

// ---------------------------------------------------------------- formulas as SVG text

const SUBS = "₀₁₂₃₄₅₆₇₈₉";
const SUPS = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻";
const SUP_ASCII = "0123456789+−";

/**
 * A formula's plain text (H₂SO₄, Fe³⁺) set in SVG with real subscripts and superscripts, which
 * reads better than Unicode sub-digits in most fonts.
 */
export function FormulaText({ plain, ...props }: { plain: string } & React.SVGProps<SVGTextElement>) {
  const runs: { kind: "base" | "sub" | "sup"; text: string }[] = [];
  for (const ch of plain) {
    const kind = SUBS.includes(ch) ? "sub" : SUPS.includes(ch) ? "sup" : "base";
    const text = kind === "sub" ? String(SUBS.indexOf(ch)) : kind === "sup" ? SUP_ASCII[SUPS.indexOf(ch)] : ch;
    const last = runs.at(-1);
    if (last && last.kind === kind) last.text += text;
    else runs.push({ kind, text });
  }
  let shift = 0;
  return (
    <text {...props}>
      {runs.map((run, i) => {
        // Shifts are worked out in the base size, then expressed in the run's own (smaller) em.
        const target = run.kind === "sub" ? 0.32 : run.kind === "sup" ? -0.45 : 0;
        const scale = run.kind === "base" ? 1 : 0.72;
        const dy = (target - shift) / scale;
        shift = target;
        return (
          <tspan key={i} dy={`${dy.toFixed(3)}em`} fontSize={run.kind === "base" ? undefined : "0.72em"}>
            {run.text}
          </tspan>
        );
      })}
    </text>
  );
}
