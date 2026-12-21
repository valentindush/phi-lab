import type { Operation } from "@/lib/vectors/problem";

type Point = [number, number];

/** Grid squares are 20 units. The origin sits on a grid line so the arrows do too. */
const O: Point = [60, 140];
const A: Point = [180, 120];
const B: Point = [100, 40];
const SUM: Point = [220, 20];

/** A small static drawing of each operation, for links into the experiment. */
export function OperationFigure({ op, className }: { op: Operation; className?: string }) {
  return (
    <svg viewBox="0 0 260 180" aria-hidden className={className}>
      {DRAWINGS[op]}
    </svg>
  );
}

const DRAWINGS: Record<Operation, React.ReactNode> = {
  add: (
    <>
      <Arrow from={O} to={A} color="var(--ink-a)" />
      <Arrow from={A} to={SUM} color="var(--ink-b)" />
      <Arrow from={O} to={SUM} color="var(--ink-r)" width={4} />
    </>
  ),
  subtract: (
    <>
      <Arrow from={O} to={[200, 100]} color="var(--ink-a)" />
      <Arrow from={O} to={B} color="var(--ink-b)" />
      <Arrow from={B} to={[200, 100]} color="var(--ink-r)" width={4} />
    </>
  ),
  dot: (
    <>
      <path d="M160 60V140" stroke="var(--ink-a)" strokeWidth="1.75" strokeDasharray="4 4" />
      <Arrow from={O} to={[220, 140]} color="var(--ink-b)" />
      <path d="M60 140H160" stroke="var(--ink-r)" strokeWidth="7" strokeLinecap="round" />
      <Arrow from={O} to={[160, 60]} color="var(--ink-a)" />
      <path d="M96 140A36 36 0 0 0 88 117.5" stroke="var(--ink-r)" strokeWidth="1.75" fill="none" />
    </>
  ),
  cross: (
    <>
      <path
        d="M60 140L180 120L220 20L100 40Z"
        fill="var(--ink-r)"
        fillOpacity="0.1"
        stroke="var(--ink-r)"
        strokeOpacity="0.45"
        strokeDasharray="4 4"
      />
      <Arrow from={O} to={A} color="var(--ink-a)" />
      <Arrow from={O} to={B} color="var(--ink-b)" />
      <circle cx="60" cy="140" r="12" fill="var(--sheet)" stroke="var(--ink-r)" strokeWidth="2.5" />
      <circle cx="60" cy="140" r="3" fill="var(--ink-r)" />
    </>
  ),
};

function Arrow({
  from,
  to,
  color,
  width = 2.75,
}: {
  from: Point;
  to: Point;
  color: string;
  width?: number;
}) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [x, y] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const head = 8 + width * 2.2;
  const half = head * 0.38;
  const [bx, by] = [to[0] - x * head, to[1] - y * head];
  const f = (n: number) => n.toFixed(2);
  return (
    <>
      <path d={`M${from}L${f(bx + x)} ${f(by + y)}`} stroke={color} strokeWidth={width} />
      <path
        d={`M${to}L${f(bx - y * half)} ${f(by + x * half)}L${f(bx + y * half)} ${f(by - x * half)}Z`}
        fill={color}
      />
    </>
  );
}
