/** Pure vector maths. Angles are always radians here; the UI converts. */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type Dimension = 2 | 3;

/**
 * Magnitude and direction.
 * theta: angle from +x towards +y, measured in the xy-plane.
 * phi: angle down from +z. A vector lying in the xy-plane has phi = 90°.
 */
export interface Polar {
  mag: number;
  theta: number;
  phi: number;
}

export const ZERO: Vec3 = { x: 0, y: 0, z: 0 };
const TAU = Math.PI * 2;

/** Relative size below which a floating point leftover counts as zero. */
const EPS = 1e-10;

export const vec = (x: number, y: number, z = 0): Vec3 => ({ x, y, z });

export const add = (a: Vec3, b: Vec3): Vec3 => vec(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a: Vec3, b: Vec3): Vec3 => vec(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (a: Vec3, k: number): Vec3 => vec(a.x * k, a.y * k, a.z * k);
export const negate = (a: Vec3): Vec3 => scale(a, -1);
export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: Vec3, b: Vec3): Vec3 =>
  vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const magnitude = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
export const isZero = (a: Vec3): boolean => a.x === 0 && a.y === 0 && a.z === 0;

export function normalize(a: Vec3): Vec3 {
  const m = magnitude(a);
  return m === 0 ? ZERO : scale(a, 1 / m);
}

/**
 * Snap floating point leftovers to exactly zero, judged against the size of the
 * numbers that went into the calculation. 5·cos 90° should be 0, not 3e-16.
 */
export function settle(value: number, reference: number): number {
  return Math.abs(value) <= EPS * Math.abs(reference) ? 0 : value;
}

export function settleVec(a: Vec3, reference: number): Vec3 {
  return vec(settle(a.x, reference), settle(a.y, reference), settle(a.z, reference));
}

/** Wrap an angle into [0, 2π). */
export function wrapAngle(angle: number): number {
  const wrapped = ((angle % TAU) + TAU) % TAU;
  return TAU - wrapped < 1e-12 ? 0 : wrapped;
}

export function toPolar(a: Vec3): Polar {
  const mag = magnitude(a);
  if (mag === 0) return { mag: 0, theta: 0, phi: Math.PI / 2 };
  return {
    mag,
    theta: wrapAngle(Math.atan2(a.y, a.x)),
    phi: Math.atan2(Math.hypot(a.x, a.y), a.z),
  };
}

export function fromPolar({ mag, theta, phi }: Polar): Vec3 {
  const inPlane = mag * Math.sin(phi);
  return settleVec(
    vec(inPlane * Math.cos(theta), inPlane * Math.sin(theta), mag * Math.cos(phi)),
    mag,
  );
}

/**
 * Angle between two vectors, 0 to π. Uses atan2 rather than acos, which loses
 * precision when the vectors are nearly parallel. Null if either has no direction.
 */
export function angleBetween(a: Vec3, b: Vec3): number | null {
  if (isZero(a) || isZero(b)) return null;
  const u = normalize(a);
  const v = normalize(b);
  return Math.atan2(settle(magnitude(cross(u, v)), 1), settle(dot(u, v), 1));
}

/** The part of a that lies along b. Null if b has no direction. */
export function projectOnto(a: Vec3, b: Vec3): Vec3 | null {
  if (isZero(b)) return null;
  const u = normalize(b);
  return scale(u, settle(dot(a, u), magnitude(a)));
}

/** Angles to the +x, +y and +z axes. Null for the zero vector. */
export function directionAngles(a: Vec3): [number, number, number] | null {
  if (isZero(a)) return null;
  const u = normalize(a);
  const acos = (c: number) => Math.acos(Math.min(1, Math.max(-1, c)));
  return [acos(u.x), acos(u.y), acos(u.z)];
}

export const toDegrees = (rad: number): number => (rad * 180) / Math.PI;
export const toRadians = (deg: number): number => (deg * Math.PI) / 180;
