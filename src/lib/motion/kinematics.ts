export interface Vec2 {
  x: number;
  y: number;
}

/**
 * Every motion on the bench is one of two shapes. Straight-line motion, free fall and
 * projectiles all have constant acceleration; circular motion turns at a steady rate.
 */
export type Path =
  | { kind: "accel"; p0: Vec2; v0: Vec2; a: Vec2 }
  | { kind: "circle"; r: number; omega: number; theta0: number };

/** A moment worth marking on the plots, such as the top of a throw. */
export interface Moment {
  t: number;
  label: string;
}

export interface Motion {
  path: Path;
  /** How many seconds the plots show and the animation plays. */
  duration: number;
  moments: Moment[];
}

export interface Kinematic {
  p: Vec2;
  v: Vec2;
  a: Vec2;
}

export function stateAt(path: Path, t: number): Kinematic {
  if (path.kind === "accel") {
    const { p0, v0, a } = path;
    return {
      p: { x: p0.x + v0.x * t + 0.5 * a.x * t * t, y: p0.y + v0.y * t + 0.5 * a.y * t * t },
      v: { x: v0.x + a.x * t, y: v0.y + a.y * t },
      a,
    };
  }
  const { r, omega, theta0 } = path;
  const theta = theta0 + omega * t;
  const [c, s] = [Math.cos(theta), Math.sin(theta)];
  return {
    p: { x: r * c, y: r * s },
    v: { x: -r * omega * s, y: r * omega * c },
    a: { x: -r * omega * omega * c, y: -r * omega * omega * s },
  };
}

export const length = (v: Vec2) => Math.hypot(v.x, v.y);

/** Rounding noise relative to the numbers involved becomes exactly zero. */
export function settle(value: number, scale = 1): number {
  return Math.abs(value) <= 1e-10 * Math.max(1, Math.abs(scale)) ? 0 : value;
}

/** Equal to within rounding, relative to the size of the numbers. */
export function near(a: number, b: number, scale = 0): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b), Math.abs(scale));
}

/** The furthest each coordinate reaches during the motion, sampled finely enough to see turns. */
export function extent(motion: Motion): { x: [number, number]; y: [number, number] } {
  const x: [number, number] = [Infinity, -Infinity];
  const y: [number, number] = [Infinity, -Infinity];
  const include = (p: Vec2) => {
    x[0] = Math.min(x[0], p.x);
    x[1] = Math.max(x[1], p.x);
    y[0] = Math.min(y[0], p.y);
    y[1] = Math.max(y[1], p.y);
  };
  const samples = 96;
  for (let i = 0; i <= samples; i++) include(stateAt(motion.path, (motion.duration * i) / samples).p);
  for (const m of motion.moments) include(stateAt(motion.path, m.t).p);
  return { x, y };
}
