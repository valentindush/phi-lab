import type { Mode } from "@/lib/motion/problem";

type Point = [number, number];

const V = "var(--ink-a)";
const A = "var(--ink-b)";
const INKED = "var(--ink-r)";

/** Grid squares are 20 units, matching the squared paper behind it on the home page. */
export function ModeFigure({ mode, className }: { mode: Mode; className?: string }) {
  return (
    <svg viewBox="0 0 260 180" aria-hidden className={className}>
      {FIGURES[mode]}
    </svg>
  );
}

/** Equal-time dots along a path, the way a strobe photograph shows motion. */
function Dots({ points }: { points: Point[] }) {
  return (
    <>
      {points.map(([x, y]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r="5" fill="var(--sheet)" stroke={INKED} strokeWidth="2" />
      ))}
    </>
  );
}

function Ball({ at: [x, y] }: { at: Point }) {
  return <circle cx={x} cy={y} r="9" fill={INKED} />;
}

const FIGURES: Record<Mode, React.ReactNode> = {
  // Speeding up: the gaps between equal-time dots grow.
  line: (
    <>
      <path d="M20 120H240" stroke="var(--grid-axis)" strokeWidth="2.5" />
      <Dots points={[[40, 120], [48, 120], [64, 120], [88, 120], [120, 120], [160, 120]]} />
      <Ball at={[208, 120]} />
      <Arrow from={[208, 96]} to={[248, 96]} color={V} />
      <Arrow from={[208, 72]} to={[234, 72]} color={A} />
    </>
  ),
  // Thrown up, slowing to the top, then falling back down a second column.
  fall: (
    <>
      <path d="M60 160H200" stroke="var(--grid-axis)" strokeWidth="2.5" />
      <Dots points={[[110, 150], [110, 112], [110, 82], [110, 60]]} />
      <Dots points={[[150, 60], [150, 82], [150, 112]]} />
      <Ball at={[130, 40]} />
      <Arrow from={[130, 62]} to={[130, 96]} color={A} />
    </>
  ),
  // A parabola with dots evenly spaced sideways.
  projectile: (
    <>
      <path d="M10 160H250" stroke="var(--grid-axis)" strokeWidth="2.5" />
      <path d="M30 160Q130 -80 230 160" stroke={INKED} strokeWidth="2" strokeDasharray="3 5" fill="none" opacity="0.5" />
      <Dots points={[[30, 160], [50, 117], [70, 83], [90, 59], [110, 45], [130, 40]]} />
      <Ball at={[150, 45]} />
      <Arrow from={[150, 45]} to={[195, 67]} color={V} />
      <Arrow from={[150, 45]} to={[150, 83]} color={A} />
    </>
  ),
  // Velocity along the circle, acceleration at the centre.
  circle: (
    <>
      <circle cx="120" cy="100" r="60" fill="none" stroke={INKED} strokeWidth="2" strokeDasharray="3 5" opacity="0.55" />
      <path d="M120 100L162.4 57.6" stroke={INKED} strokeWidth="1.75" />
      <circle cx="120" cy="100" r="4" fill={INKED} />
      <Ball at={[162.4, 57.6]} />
      <Arrow from={[162.4, 57.6]} to={[204.8, 100]} color={V} />
      <Arrow from={[162.4, 57.6]} to={[138.4, 81.6]} color={A} />
    </>
  ),
};

function Arrow({ from, to, color, width = 2.75 }: { from: Point; to: Point; color: string; width?: number }) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [x, y] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const head = 8 + width * 2.2;
  const half = head * 0.38;
  const [bx, by] = [to[0] - x * head, to[1] - y * head];
  const f = (n: number) => n.toFixed(2);
  return (
    <>
      <path d={`M${from}L${f(bx + x)} ${f(by + y)}`} stroke={color} strokeWidth={width} />
      <path d={`M${to}L${f(bx - y * half)} ${f(by + x * half)}L${f(bx + y * half)} ${f(by - x * half)}Z`} fill={color} />
    </>
  );
}

/** A small line drawing of each motion, for the picker. Inherits the text colour. */
export function ModeGlyph({ mode }: { mode: Mode }) {
  return (
    <svg viewBox="0 0 36 24" width="36" height="24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
      {GLYPHS[mode]}
    </svg>
  );
}

const GLYPHS: Record<Mode, React.ReactNode> = {
  line: (
    <>
      <path d="M2 18H34" opacity="0.5" />
      <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="10" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="29" cy="12" r="3" fill="currentColor" stroke="none" />
    </>
  ),
  fall: (
    <>
      <path d="M8 22H28" opacity="0.5" />
      <circle cx="18" cy="4" r="3" fill="currentColor" stroke="none" />
      <circle cx="18" cy="10" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="18" cy="17" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  projectile: (
    <>
      <path d="M2 22H34" opacity="0.5" />
      <path d="M4 22Q18 -6 32 22" />
      <circle cx="25" cy="9" r="3" fill="currentColor" stroke="none" />
    </>
  ),
  circle: (
    <>
      <circle cx="18" cy="12" r="9" opacity="0.6" />
      <circle cx="18" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="24.4" cy="5.6" r="3" fill="currentColor" stroke="none" />
    </>
  ),
};
