/** The four kinds of motion on the bench. */
export const MODES = ["line", "fall", "projectile", "circle"] as const;
export type Mode = (typeof MODES)[number];

export const isMode = (value: unknown): value is Mode => MODES.includes(value as Mode);

export const MODE_INFO: Record<Mode, { name: string; short: string; summary: string }> = {
  line: {
    name: "Straight line",
    short: "Line",
    summary: "Constant acceleration along a road",
  },
  fall: {
    name: "Free fall",
    short: "Fall",
    summary: "Up and down under gravity alone",
  },
  projectile: {
    name: "Projectile",
    short: "Projectile",
    summary: "Thrown at an angle, landing on the ground",
  },
  circle: {
    name: "Circular",
    short: "Circle",
    summary: "Steady speed around a circle",
  },
};

// ---------------------------------------------------------------- straight line and free fall

/** Displacement, starting velocity, final velocity, acceleration, time. */
export const QUANTITIES = ["s", "u", "v", "a", "t"] as const;
export type Quantity = (typeof QUANTITIES)[number];
export type Linear = Record<Quantity, number>;

export interface LinearProblem {
  mode: "line" | "fall";
  /** The three quantities you know. In free fall `a` is always −g. */
  given: Partial<Linear>;
  /** The two quantities to find. */
  find: [Quantity, Quantity];
}

// ---------------------------------------------------------------- projectile

export const PROJECTILE_QUESTIONS = ["flight", "time", "distance", "height"] as const;
export type ProjectileQuestion = (typeof PROJECTILE_QUESTIONS)[number];

export interface ProjectileProblem {
  mode: "projectile";
  speed: number;
  /** Radians above the horizontal. */
  angle: number;
  /** How the launch velocity was typed, which decides the first step of the working. */
  entered: "polar" | "components";
  height: number;
  g: number;
  question: ProjectileQuestion;
  /** The time, distance or height the question asks about. Null for the whole flight. */
  at: number | null;
}

// ---------------------------------------------------------------- circular

export const RATES = ["v", "omega", "T", "f"] as const;
export type Rate = (typeof RATES)[number];

export const CIRCLE_QUESTIONS = ["motion", "time"] as const;
export type CircleQuestion = (typeof CIRCLE_QUESTIONS)[number];

export interface CircleProblem {
  mode: "circle";
  radius: number;
  /** Which of speed, angular speed, period or frequency you know, and its value. */
  rate: Rate;
  rateValue: number;
  clockwise: boolean;
  /** Radians anticlockwise from +x. */
  start: number;
  question: CircleQuestion;
  at: number | null;
}

export type MotionProblem = LinearProblem | ProjectileProblem | CircleProblem;

/** Problems are plain data built in a fixed key order, so this is a fair comparison. */
export const sameProblem = (a: MotionProblem, b: MotionProblem) =>
  JSON.stringify(a) === JSON.stringify(b);
