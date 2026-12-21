import type {
  CircleQuestion,
  Linear,
  Mode,
  ProjectileQuestion,
  Quantity,
  Rate,
} from "./problem";

/**
 * Ready-made situations. Stories describe the setting and avoid quoting numbers, so they stay
 * true when the values are edited.
 */
interface Base {
  id: string;
  name: string;
  story: string;
  /** Gravity for this example. Defaults to Earth's. */
  g?: number;
}

export type MotionExample = Base &
  (
    | { mode: "line" | "fall"; values: Partial<Linear>; find: [Quantity, Quantity] }
    | {
        mode: "projectile";
        speed: number;
        degrees: number;
        height: number;
        question: ProjectileQuestion;
        at?: number;
      }
    | {
        mode: "circle";
        radius: number;
        rate: Rate;
        rateValue: number;
        clockwise: boolean;
        startDegrees: number;
        question: CircleQuestion;
        at?: number;
      }
  );

export const EARTH_G = 9.81;

export const EXAMPLES: MotionExample[] = [
  {
    id: "lights",
    name: "Pulling away from the lights",
    story: "A car waits at a red light, then speeds up steadily. How fast is it going after a few seconds, and how far has it gone?",
    mode: "line",
    values: { u: 0, a: 2.5, t: 6 },
    find: ["v", "s"],
  },
  {
    id: "braking",
    name: "Braking to a stop",
    story: "A car at motorway speed brakes hard. How far does it travel before it stops, and how long does that take?",
    mode: "line",
    values: { u: 25, v: 0, a: -6 },
    find: ["s", "t"],
  },
  {
    id: "runway",
    name: "Taking off",
    story: "A plane starts from rest and must reach take-off speed before the end of the runway. What acceleration does it need?",
    mode: "line",
    values: { u: 0, v: 80, s: 1800 },
    find: ["a", "t"],
  },
  {
    id: "ramp",
    name: "Rolling back down a ramp",
    story: "A trolley is pushed up a ramp, slows, and rolls back past where it started. Distance travelled and displacement are no longer the same.",
    mode: "line",
    values: { u: 6, a: -2, s: -7 },
    find: ["v", "t"],
  },
  {
    id: "throw-up",
    name: "Thrown straight up",
    story: "A ball is thrown straight up. How high does it go, and when does it stop rising?",
    mode: "fall",
    values: { u: 15, v: 0 },
    find: ["s", "t"],
  },
  {
    id: "drop",
    name: "Dropped from rest",
    story: "A stone is let go from a bridge. How far has it fallen, and how fast is it going, a moment later?",
    mode: "fall",
    values: { u: 0, t: 2.5 },
    find: ["s", "v"],
  },
  {
    id: "catch",
    name: "Back to your hand",
    story: "You throw a ball up and catch it at the same height. How long is it in the air?",
    mode: "fall",
    values: { u: 12, s: 0 },
    find: ["v", "t"],
  },
  {
    id: "cliff-throw",
    name: "Thrown up from a cliff",
    story: "A stone thrown upward from a cliff top rises, turns, and lands on the beach below.",
    mode: "fall",
    values: { u: 8, s: -30 },
    find: ["v", "t"],
  },
  {
    id: "kick",
    name: "A football kick",
    story: "A ball is kicked from the ground. How far does it go, how high, and for how long?",
    mode: "projectile",
    speed: 25,
    degrees: 40,
    height: 0,
    question: "flight",
  },
  {
    id: "cliff",
    name: "Thrown off a cliff",
    story: "A stone is thrown straight out from a cliff top. It keeps its sideways speed all the way down.",
    mode: "projectile",
    speed: 15,
    degrees: 0,
    height: 45,
    question: "flight",
  },
  {
    id: "wall",
    name: "Over the wall?",
    story: "A ball is kicked towards a wall some way off. How high is it when it gets there?",
    mode: "projectile",
    speed: 20,
    degrees: 35,
    height: 1.8,
    question: "distance",
    at: 30,
  },
  {
    id: "hoop",
    name: "A basketball shot",
    story: "A player shoots from above head height. When is the ball level with the hoop?",
    mode: "projectile",
    speed: 8.5,
    degrees: 52,
    height: 2.1,
    question: "height",
    at: 3.05,
  },
  {
    id: "moon",
    name: "Golf on the Moon",
    story: "The same swing on the Moon, where gravity is about a sixth as strong.",
    mode: "projectile",
    speed: 30,
    degrees: 45,
    height: 0,
    question: "flight",
    g: 1.62,
  },
  {
    id: "roundabout",
    name: "Round a roundabout",
    story: "A car goes round a roundabout at a steady speed. It is still accelerating, towards the centre.",
    mode: "circle",
    radius: 20,
    rate: "v",
    rateValue: 10,
    clockwise: false,
    startDegrees: 0,
    question: "motion",
  },
  {
    id: "spin",
    name: "Washing machine spin",
    story: "Clothes pressed against the drum of a washing machine on its fastest spin.",
    mode: "circle",
    radius: 0.25,
    rate: "f",
    rateValue: 20,
    clockwise: false,
    startDegrees: 0,
    question: "motion",
  },
  {
    id: "orbit",
    name: "Space station orbit",
    story: "The space station circles the Earth about every hour and a half. Its acceleration is gravity at that height.",
    mode: "circle",
    radius: 6.78e6,
    rate: "T",
    rateValue: 5560,
    clockwise: false,
    startDegrees: 0,
    question: "motion",
  },
  {
    id: "second-hand",
    name: "A clock's second hand",
    story: "The tip of a second hand, starting at twelve and going clockwise. Where is it after a while?",
    mode: "circle",
    radius: 0.15,
    rate: "T",
    rateValue: 60,
    clockwise: true,
    startDegrees: 90,
    question: "time",
    at: 20,
  },
];

const FIRST: Record<Mode, string> = {
  line: "lights",
  fall: "throw-up",
  projectile: "kick",
  circle: "roundabout",
};

export const exampleFor = (mode: Mode): MotionExample => EXAMPLES.find((e) => e.id === FIRST[mode])!;
