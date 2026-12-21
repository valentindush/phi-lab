import katex from "katex";
import { describe, expect, it } from "vitest";
import type { AngleUnit } from "@/lib/format";
import { convertRate, spinOf } from "./circle";
import { CONCEPTS } from "./concepts";
import { EXAMPLES } from "./examples";
import { stateAt } from "./kinematics";
import { evaluateLinear, solveLinear } from "./linear";
import {
  type CircleProblem,
  type Linear,
  type LinearProblem,
  MODES,
  type ProjectileProblem,
  QUANTITIES,
  type Quantity,
} from "./problem";
import { flightOf } from "./projectile";
import { solveMotion } from "./solve";
import type { MotionSolution } from "./solution";
import { currentProblem, initialState, isStale, type MotionState, motionReducer } from "./state";

const close = (a: number, b: number, digits = 6) => expect(a).toBeCloseTo(b, digits);
const deg = (d: number) => (d * Math.PI) / 180;

function linear(values: Linear, find: [Quantity, Quantity], mode: "line" | "fall" = "line"): LinearProblem {
  const given: Partial<Linear> = {};
  for (const q of QUANTITIES) if (!find.includes(q)) given[q] = values[q];
  return { mode, given, find };
}

/** All five constant-acceleration equations hold. */
function consistent({ s, u, v, a, t }: Linear) {
  close(v, u + a * t);
  close(s, u * t + 0.5 * a * t * t);
  close(v * v, u * u + 2 * a * s, 5);
  close(s, 0.5 * (u + v) * t);
  close(s, v * t - 0.5 * a * t * t);
}

const PAIRS = QUANTITIES.flatMap((p, i) =>
  QUANTITIES.slice(i + 1).map((q) => [p, q] as [Quantity, Quantity]),
);

describe("straight line", () => {
  // Starts forwards, slows, turns round and ends behind the start.
  const motion: Linear = { u: 3, a: -2, t: 5, v: -7, s: -10 };

  it.each(PAIRS)("finds %s and %s from the other three", (p, q) => {
    const values = evaluateLinear(linear(motion, [p, q]));
    expect(values).not.toBeNull();
    consistent(values!);
    for (const known of QUANTITIES.filter((x) => x !== p && x !== q)) close(values![known], motion[known]);
  });

  it("picks the earlier of two times and offers the other", () => {
    // Passing Δx = −10 on the way back: started at −3 m/s reaching it at t = 2, or at +3 m/s at t = 5.
    const values = evaluateLinear(linear(motion, ["u", "t"]))!;
    close(values.u, -3);
    close(values.t, 2);
    expect(solveLinear(linear(motion, ["u", "t"])).reading).toContain("second answer");
  });

  it("explains motions that cannot happen", () => {
    const stopsShort = solveLinear({ mode: "line", given: { s: 30, u: 10, a: -2 }, find: ["v", "t"] });
    expect(stopsShort.impossible).toBe(true);
    expect(stopsShort.reading).toContain("turns back");
    expect(stopsShort.motion).toBeNull();

    const wrongWay = solveLinear({ mode: "line", given: { u: 0, v: 10, a: -2 }, find: ["s", "t"] });
    expect(wrongWay.impossible).toBe(true);

    for (const given of [
      { u: 5, v: 5, a: 0 },
      { u: 5, v: 8, a: 0 },
    ]) {
      expect(solveLinear({ mode: "line", given, find: ["s", "t"] }).impossible).toBe(true);
    }
    expect(solveLinear({ mode: "line", given: { s: 4, u: 1, t: 0 }, find: ["v", "a"] }).impossible).toBe(
      true,
    );
  });

  it("notices a turn and counts the distance both ways", () => {
    const solution = solveLinear(linear(motion, ["s", "v"]));
    const labels = solution.facts.map((f) => f.label);
    expect(labels).toContain("Turns round at");
    // Out 2.25 m, then back 12.25 m.
    expect(solution.facts.find((f) => f.label === "Distance travelled")!.tex).toContain("14.5");
    expect(solution.motion!.moments[0].t).toBeCloseTo(1.5);
  });
});

describe("free fall", () => {
  const g = 9.81;

  it("finds the top of a throw", () => {
    const values = evaluateLinear({ mode: "fall", given: { u: 15, v: 0, a: -g }, find: ["s", "t"] })!;
    close(values.s, (15 * 15) / (2 * g));
    close(values.t, 15 / g);
  });

  it("brings a ball back to the hand, not at the start", () => {
    const values = evaluateLinear({ mode: "fall", given: { s: 0, u: 12, a: -g }, find: ["v", "t"] })!;
    close(values.t, 24 / g);
    close(values.v, -12);
  });

  it("lands a stone thrown up from a cliff", () => {
    const values = evaluateLinear({ mode: "fall", given: { s: -30, u: 8, a: -g }, find: ["v", "t"] })!;
    consistent(values);
    expect(values.v).toBeLessThan(0);
    expect(values.t).toBeGreaterThan(0);
  });
});

describe("projectile", () => {
  const launch = (degrees: number, speed: number, height = 0): ProjectileProblem => ({
    mode: "projectile",
    speed,
    angle: deg(degrees),
    entered: "polar",
    height,
    g: 9.81,
    question: "flight",
    at: null,
  });

  it("matches the textbook range and height from level ground", () => {
    const f = flightOf(launch(40, 25));
    close(f.range, (25 * 25 * Math.sin(deg(80))) / 9.81, 5);
    close(f.top, (25 * Math.sin(deg(40))) ** 2 / (2 * 9.81), 5);
    close(f.time, 2 * f.rise, 9);
  });

  it("lands complementary angles in the same place", () => {
    close(flightOf(launch(30, 20)).range, flightOf(launch(60, 20)).range, 9);
  });

  it("falls from a cliff in the same time as a dropped stone", () => {
    const f = flightOf(launch(0, 15, 45));
    close(f.time, Math.sqrt((2 * 45) / 9.81));
    close(f.range, 15 * f.time);
  });

  it("finds both times at a height and refuses heights it never reaches", () => {
    const shot = { ...launch(52, 8.5, 2.1), question: "height" as const, at: 3.05 };
    const solution = solveMotion(shot, "deg");
    expect(solution.impossible).toBeFalsy();
    const times = solution.motion!.moments.filter((m) => /^t\d$/.test(m.label));
    expect(times).toHaveLength(2);
    for (const { t } of times) close(stateAt(solution.motion!.path, t).p.y, 3.05);

    expect(solveMotion({ ...shot, at: 50 }, "deg").impossible).toBe(true);
  });

  it("refuses a time after landing and a distance past the range", () => {
    const kick = launch(40, 25);
    const f = flightOf(kick);
    expect(solveMotion({ ...kick, question: "time", at: f.time + 1 }, "deg").impossible).toBe(true);
    expect(solveMotion({ ...kick, question: "distance", at: f.range + 1 }, "deg").impossible).toBe(true);
    expect(solveMotion({ ...kick, angle: 0 }, "deg").impossible).toBe(true);
  });
});

describe("circular", () => {
  const circle = (over: Partial<CircleProblem> = {}): CircleProblem => ({
    mode: "circle",
    radius: 20,
    rate: "v",
    rateValue: 10,
    clockwise: false,
    start: 0,
    question: "motion",
    at: null,
    ...over,
  });

  it("ties speed, angular speed, period and frequency together", () => {
    const spin = spinOf(20, "v", 10);
    close(spin.omega, 0.5);
    close(spin.T, 4 * Math.PI);
    close(spin.ac, 5);
    for (const to of ["v", "omega", "T", "f"] as const) {
      const value = convertRate(20, "v", 10, to);
      close(spinOf(20, to, value).v, 10);
    }
  });

  it("moves a clockwise second hand from twelve", () => {
    const solution = solveMotion(
      circle({ radius: 0.15, rate: "T", rateValue: 60, clockwise: true, start: deg(90), question: "time", at: 20 }),
      "deg",
    );
    const { p, v, a } = stateAt(solution.motion!.path, 20);
    close(p.x, 0.15 * Math.cos(deg(-30)));
    close(p.y, 0.15 * Math.sin(deg(-30)));
    // Velocity along the circle, acceleration at the centre.
    close(p.x * v.x + p.y * v.y, 0);
    close(a.x * p.y - a.y * p.x, 0);
  });
});

describe("working", () => {
  const check = (solution: MotionSolution) => {
    const tex = [
      solution.headline,
      ...solution.facts.map((f) => f.tex),
      ...solution.steps.flatMap((s) => s.tex),
      ...[solution.reading, ...solution.steps.map((s) => s.note ?? "")].flatMap((text) =>
        text.split("$").filter((_, i) => i % 2 === 1),
      ),
    ].filter(Boolean);
    for (const t of tex) {
      expect(() => katex.renderToString(t, { throwOnError: true, strict: "error" }), t).not.toThrow();
    }
    expect(solution.summary).not.toMatch(/\\|\$/);
  };

  it.each(["deg", "rad"] as AngleUnit[])("typesets every example (%s)", (unit) => {
    for (const example of EXAMPLES) {
      const state = motionReducer(initialState(example.mode), { type: "load", exampleId: example.id });
      check(solveMotion(currentProblem(state), unit));
    }
  });

  it("typesets every pair of unknowns, awkward numbers included", () => {
    for (const values of [
      { u: 3, a: -2, t: 5, v: -7, s: -10 },
      { u: 0, a: 1e-7, t: 2e6, v: 0.2, s: 2e5 },
      { u: -1234567, a: 3, t: 0.5, v: -1234565.5, s: -617283.125 },
    ]) {
      for (const pair of PAIRS) check(solveLinear(linear(values, pair)));
    }
  });

  it("gives every mode a concept that typesets", () => {
    for (const mode of MODES) {
      for (const tex of CONCEPTS[mode].formulas) {
        expect(() => katex.renderToString(tex, { throwOnError: true, strict: "error" })).not.toThrow();
      }
    }
  });
});

describe("state", () => {
  const run = (state: MotionState, ...actions: Parameters<typeof motionReducer>[1][]) =>
    actions.reduce(motionReducer, state);

  it("keeps the same motion when the unknowns change", () => {
    // Given v0, a and t, find v and Δx. Then ask for t instead: v becomes known, with its answer.
    let state = initialState("line");
    const before = evaluateLinear(currentProblem(state) as LinearProblem)!;
    state = run(state, { type: "set-find", quantity: "t" });
    const problem = currentProblem(state) as LinearProblem;
    expect(problem.find).toEqual(["s", "t"]);
    close(problem.given.v!, before.v);
    close(evaluateLinear(problem)!.s, before.s, 4);
  });

  it("never asks for a in free fall, where it is always −g", () => {
    const state = initialState("fall");
    expect(run(state, { type: "set-find", quantity: "a" })).toBe(state);
    expect((currentProblem(state) as LinearProblem).given.a).toBe(-9.81);
  });

  it("turns typed components into speed and angle", () => {
    const state = run(
      initialState("projectile"),
      { type: "set-launch", part: "vx", value: 3 },
      { type: "set-launch", part: "vy", value: 4 },
    );
    close(state.projectile.speed, 5);
    close(state.projectile.angle, Math.atan2(4, 3));
    expect(state.projectile.entered).toBe("components");
  });

  it("converts the rate when you switch what you know", () => {
    const state = run(initialState("circle"), { type: "set-rate-kind", rate: "T" });
    close(state.circle.rateValue, 4 * Math.PI, 4);
  });

  it("goes stale on an edit, or follows it when live", () => {
    let state = run(initialState("projectile"), { type: "compute" });
    expect(run(state, { type: "set-height", value: 3 }).solved).not.toBeNull();
    expect(isStale(run(state, { type: "set-height", value: 3 }))).toBe(true);
    state = run(state, { type: "set-live", live: true }, { type: "set-height", value: 3 });
    expect(isStale(state)).toBe(false);
  });
});
