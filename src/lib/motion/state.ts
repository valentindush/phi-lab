import type { AngleUnit } from "@/lib/format";
import { convertRate } from "./circle";
import { EARTH_G, EXAMPLES, exampleFor, type MotionExample } from "./examples";
import { evaluateLinear } from "./linear";
import {
  type CircleQuestion,
  type Linear,
  type Mode,
  type MotionProblem,
  type ProjectileQuestion,
  QUANTITIES,
  type Quantity,
  type Rate,
  sameProblem,
} from "./problem";

export interface LinearInputs {
  /** Every quantity keeps a value, so switching what to find brings the old one back. */
  values: Linear;
  find: [Quantity, Quantity];
}

export interface ProjectileInputs {
  speed: number;
  angle: number;
  entered: "polar" | "components";
  height: number;
  question: ProjectileQuestion;
  /** The time, distance and height asked about, each kept for when you switch back. */
  at: Record<Exclude<ProjectileQuestion, "flight">, number>;
}

export interface CircleInputs {
  radius: number;
  rate: Rate;
  rateValue: number;
  clockwise: boolean;
  start: number;
  question: CircleQuestion;
  at: number;
}

export interface MotionState {
  mode: Mode;
  unit: AngleUnit;
  /** Shared by free fall and projectiles. */
  g: number;
  line: LinearInputs;
  fall: LinearInputs;
  projectile: ProjectileInputs;
  circle: CircleInputs;
  /** The inputs the current answer belongs to. */
  solved: MotionProblem | null;
  live: boolean;
  /** Bumped on each explicit compute, to replay the motion. */
  runs: number;
  exampleId: string | null;
}

export type LaunchPart = "speed" | "angle" | "vx" | "vy";

export type MotionAction =
  | { type: "set-mode"; mode: Mode }
  | { type: "set-unit"; unit: AngleUnit }
  | { type: "set-g"; value: number }
  | { type: "set-linear"; quantity: Quantity; value: number }
  | { type: "set-find"; quantity: Quantity }
  | { type: "set-launch"; part: LaunchPart; value: number }
  | { type: "set-height"; value: number }
  | { type: "set-question"; question: ProjectileQuestion | CircleQuestion }
  | { type: "set-at"; value: number }
  | { type: "set-radius"; value: number }
  | { type: "set-rate-kind"; rate: Rate }
  | { type: "set-rate"; value: number }
  | { type: "set-direction"; clockwise: boolean }
  | { type: "set-start"; value: number }
  | { type: "set-live"; live: boolean }
  | { type: "compute" }
  | { type: "load"; exampleId: string };

const tidy = (value: number) => Number(value.toPrecision(6));
const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function currentProblem(state: MotionState): MotionProblem {
  const { mode, g } = state;
  switch (mode) {
    case "line":
    case "fall": {
      const { values, find } = state[mode];
      const given: Partial<Linear> = {};
      for (const q of QUANTITIES) {
        if (find.includes(q)) continue;
        if (mode === "fall" && q === "a") given.a = -g;
        else given[q] = values[q];
      }
      const order = (q: Quantity) => QUANTITIES.indexOf(q);
      return { mode, given, find: [...find].sort((p, q) => order(p) - order(q)) as [Quantity, Quantity] };
    }
    case "projectile": {
      const { speed, angle, entered, height, question, at } = state.projectile;
      return {
        mode,
        speed,
        angle,
        entered,
        height,
        g,
        question,
        at: question === "flight" ? null : at[question],
      };
    }
    case "circle": {
      const { radius, rate, rateValue, clockwise, start, question, at } = state.circle;
      return {
        mode,
        radius,
        rate,
        rateValue,
        clockwise,
        start,
        question,
        at: question === "time" ? at : null,
      };
    }
  }
}

export const isStale = (state: MotionState): boolean =>
  state.solved !== null && !sameProblem(state.solved, currentProblem(state));

export function initialState(mode: Mode): MotionState {
  const blank: MotionState = {
    mode,
    unit: "deg",
    g: EARTH_G,
    line: { values: { s: 0, u: 0, v: 0, a: 0, t: 1 }, find: ["v", "s"] },
    fall: { values: { s: 0, u: 0, v: 0, a: -EARTH_G, t: 1 }, find: ["s", "t"] },
    projectile: {
      speed: 20,
      angle: radians(45),
      entered: "polar",
      height: 0,
      question: "flight",
      at: { time: 1, distance: 10, height: 2 },
    },
    circle: {
      radius: 1,
      rate: "v",
      rateValue: 1,
      clockwise: false,
      start: 0,
      question: "motion",
      at: 1,
    },
    solved: null,
    live: false,
    runs: 0,
    exampleId: null,
  };
  // Every mode starts on its first example, so switching modes never lands on blanks.
  const seeded = (["line", "fall", "projectile", "circle"] as Mode[]).reduce(
    (state, m) => withExample(state, exampleFor(m)),
    blank,
  );
  return withExample({ ...seeded, mode }, exampleFor(mode));
}

function withExample(state: MotionState, example: MotionExample): MotionState {
  const next: MotionState = {
    ...state,
    mode: example.mode,
    g: example.g ?? EARTH_G,
    solved: null,
    exampleId: example.id,
  };
  switch (example.mode) {
    case "line":
    case "fall":
      next[example.mode] = {
        values: { ...state[example.mode].values, ...example.values },
        find: example.find,
      };
      break;
    case "projectile": {
      const at = { ...state.projectile.at };
      if (example.question !== "flight" && example.at !== undefined) at[example.question] = example.at;
      next.projectile = {
        speed: example.speed,
        angle: radians(example.degrees),
        entered: "polar",
        height: example.height,
        question: example.question,
        at,
      };
      break;
    }
    case "circle":
      next.circle = {
        radius: example.radius,
        rate: example.rate,
        rateValue: example.rateValue,
        clockwise: example.clockwise,
        start: radians(example.startDegrees),
        question: example.question,
        at: example.at ?? state.circle.at,
      };
      break;
  }
  return next;
}

export function motionReducer(state: MotionState, action: MotionAction): MotionState {
  const next = apply(state, action);
  if (next === state || action.type === "compute") return next;
  // With live results on, the answer follows every edit instead of going stale.
  return next.live && next.solved && isStale(next) ? { ...next, solved: currentProblem(next) } : next;
}

function apply(state: MotionState, action: MotionAction): MotionState {
  switch (action.type) {
    case "set-mode":
      return action.mode === state.mode
        ? state
        : { ...state, mode: action.mode, solved: null, exampleId: null };

    case "set-unit":
      return { ...state, unit: action.unit };

    case "set-g":
      return { ...state, g: action.value };

    case "set-linear": {
      if (state.mode !== "line" && state.mode !== "fall") return state;
      const inputs = state[state.mode];
      return {
        ...state,
        [state.mode]: { ...inputs, values: { ...inputs.values, [action.quantity]: action.value } },
      };
    }

    case "set-find": {
      const mode = state.mode;
      if (mode !== "line" && mode !== "fall") return state;
      const inputs = state[mode];
      const q = action.quantity;
      if (inputs.find.includes(q) || (mode === "fall" && q === "a")) return state;
      // The older unknown becomes a known value. Fill it with the answer the current inputs give,
      // so the new question describes the same motion.
      const [dropped, kept] = inputs.find;
      const problem = currentProblem(state);
      const answer = problem.mode === mode ? evaluateLinear(problem) : null;
      const values = answer
        ? { ...inputs.values, [dropped]: tidy(answer[dropped]) }
        : inputs.values;
      return { ...state, [mode]: { values, find: [kept, q] } };
    }

    case "set-launch": {
      const p = state.projectile;
      if (action.part === "speed" || action.part === "angle") {
        return {
          ...state,
          projectile: { ...p, [action.part]: action.value, entered: "polar" },
        };
      }
      const parts = { vx: p.speed * Math.cos(p.angle), vy: p.speed * Math.sin(p.angle) };
      parts[action.part] = action.value;
      const speed = Math.hypot(parts.vx, parts.vy);
      return {
        ...state,
        projectile: {
          ...p,
          speed,
          // A launch at rest has no direction, so keep the last one.
          angle: speed === 0 ? p.angle : Math.atan2(parts.vy, parts.vx),
          entered: "components",
        },
      };
    }

    case "set-height":
      return { ...state, projectile: { ...state.projectile, height: action.value } };

    case "set-question":
      if (state.mode === "projectile") {
        return {
          ...state,
          projectile: { ...state.projectile, question: action.question as ProjectileQuestion },
        };
      }
      if (state.mode === "circle") {
        return { ...state, circle: { ...state.circle, question: action.question as CircleQuestion } };
      }
      return state;

    case "set-at":
      if (state.mode === "projectile") {
        const { question, at } = state.projectile;
        if (question === "flight") return state;
        return {
          ...state,
          projectile: { ...state.projectile, at: { ...at, [question]: action.value } },
        };
      }
      if (state.mode === "circle") return { ...state, circle: { ...state.circle, at: action.value } };
      return state;

    case "set-radius":
      return { ...state, circle: { ...state.circle, radius: action.value } };

    case "set-rate-kind": {
      const c = state.circle;
      if (action.rate === c.rate) return state;
      const usable = c.radius > 0 && c.rateValue > 0;
      return {
        ...state,
        circle: {
          ...c,
          rate: action.rate,
          rateValue: usable ? tidy(convertRate(c.radius, c.rate, c.rateValue, action.rate)) : c.rateValue,
        },
      };
    }

    case "set-rate":
      return { ...state, circle: { ...state.circle, rateValue: action.value } };

    case "set-direction":
      return { ...state, circle: { ...state.circle, clockwise: action.clockwise } };

    case "set-start":
      return { ...state, circle: { ...state.circle, start: action.value } };

    case "set-live":
      return { ...state, live: action.live };

    case "compute":
      return { ...state, solved: currentProblem(state), runs: state.runs + 1 };

    case "load": {
      const example = EXAMPLES.find((e) => e.id === action.exampleId);
      return example ? withExample(state, example) : state;
    }
  }
}
