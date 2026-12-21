import type { Mode } from "@/lib/chemistry/problem";
import { ClusterShape, clusterOf, elementInks } from "./atoms";

const INKS = elementInks(["H", "O"]);
const WATER = clusterOf([
  ["H", 2],
  ["O", 1],
]);
const H2 = clusterOf([["H", 2]]);
const O2 = clusterOf([["O", 2]]);

/** Grid squares are 20 units, matching the squared paper behind it on the home page. */
export function ReactionFigure({ mode, className }: { mode: Mode; className?: string }) {
  return (
    <svg viewBox="0 0 260 180" aria-hidden className={className}>
      {FIGURES[mode]}
    </svg>
  );
}

const FIGURES: Record<Mode, React.ReactNode> = {
  // One water molecule, and a mole of it split by mass: mostly oxygen.
  mass: (
    <>
      <ClusterShape cluster={WATER} x={130} y={66} r={22} inks={INKS} />
      <rect x="40" y="128" width="180" height="18" fill="none" stroke="var(--ink-r)" strokeWidth="1.5" />
      <rect x="40" y="128" width="160" height="18" fill="var(--ink-b)" />
      <rect x="200" y="128" width="20" height="18" fill="var(--field)" stroke="var(--ink-r)" strokeWidth="1.5" />
    </>
  ),
  // 2 H₂ + O₂ → 2 H₂O, drawn as particles.
  balance: (
    <>
      <ClusterShape cluster={H2} x={46} y={58} r={11} inks={INKS} />
      <ClusterShape cluster={H2} x={46} y={112} r={11} inks={INKS} />
      <ClusterShape cluster={O2} x={98} y={85} r={11} inks={INKS} />
      <path d="M134 85H158M151 78L158 85L151 92" fill="none" stroke="var(--ink-r)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <ClusterShape cluster={WATER} x={204} y={52} r={11} inks={INKS} />
      <ClusterShape cluster={WATER} x={204} y={110} r={11} inks={INKS} />
    </>
  ),
  // Before and after: one reactant runs out, the other is left over, the product grows.
  amounts: (
    <>
      <path d="M20 150H240" stroke="var(--grid-axis)" strokeWidth="2" />
      <rect x="36" y="50" width="34" height="100" fill="none" stroke="var(--ink-a)" strokeWidth="1.5" strokeDasharray="4 3" />
      <rect x="36" y="110" width="34" height="40" fill="var(--ink-a)" />
      <rect x="90" y="70" width="34" height="80" fill="none" stroke="var(--ink-b)" strokeWidth="1.5" strokeDasharray="4 3" />
      <path d="M90 150H124" stroke="var(--ink-b)" strokeWidth="4" />
      <path d="M142 100H166M159 93L166 100L159 107" fill="none" stroke="var(--ink-r)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="186" y="30" width="34" height="120" fill="var(--ink-a)" />
    </>
  ),
};

/** A small line drawing of each mode, for the picker. Inherits the text colour. */
export function ReactionGlyph({ mode }: { mode: Mode }) {
  return (
    <svg viewBox="0 0 36 24" width="36" height="24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      {GLYPHS[mode]}
    </svg>
  );
}

const GLYPHS: Record<Mode, React.ReactNode> = {
  mass: (
    <>
      <circle cx="18" cy="10" r="5.5" fill="currentColor" stroke="none" />
      <circle cx="10.5" cy="15.5" r="3.5" />
      <circle cx="25.5" cy="15.5" r="3.5" />
    </>
  ),
  balance: (
    <>
      <path d="M18 4V20M12 20H24M6 8H30" />
      <path d="M6 8L2.5 15H9.5Z" />
      <path d="M30 8L26.5 15H33.5Z" />
    </>
  ),
  amounts: (
    <>
      <path d="M2 21H34" opacity="0.5" />
      <path d="M6 21V13M11 21V18" strokeWidth="3.5" />
      <path d="M15 12H20M18 9.5L20.5 12L18 14.5" />
      <path d="M27 21V5" strokeWidth="3.5" />
    </>
  ),
};
