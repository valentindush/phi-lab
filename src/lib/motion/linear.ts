import { formatNumber } from "@/lib/format";
import { aligned, type Fact, type Step } from "@/lib/working";
import { near, settle } from "./kinematics";
import { type Linear, type LinearProblem, QUANTITIES, type Quantity } from "./problem";
import { impossible, type MotionSolution } from "./solution";
import { B, E, N, PLAIN, plain, U, W } from "./units";

type Mode = LinearProblem["mode"];

/** LaTeX symbols. Free fall runs along y, so its displacement is Δy. */
export const symbolOf = (mode: Mode): Record<Quantity, string> => ({
  s: mode === "fall" ? "\\Delta y" : "\\Delta x",
  u: "v_0",
  v: "v",
  a: "a",
  t: "t",
});

export const plainSymbolOf = (mode: Mode): Record<Quantity, string> => ({
  s: mode === "fall" ? "Δy" : "Δx",
  u: "v₀",
  v: "v",
  a: "a",
  t: "t",
});

export const UNIT: Record<Quantity, string> = { s: U.m, u: U.mps, v: U.mps, a: U.mps2, t: U.s };
export const PLAIN_UNIT: Record<Quantity, string> = {
  s: PLAIN.m,
  u: PLAIN.mps,
  v: PLAIN.mps,
  a: PLAIN.mps2,
  t: PLAIN.s,
};

export const NAME: Record<Quantity, string> = {
  s: "displacement",
  u: "starting velocity",
  v: "final velocity",
  a: "acceleration",
  t: "time",
};

/** The five equations of constant acceleration, each missing one quantity. */
export function equations(mode: Mode): Record<Quantity, string> {
  const S = symbolOf(mode).s;
  return {
    s: "v = v_0 + at",
    v: `${S} = v_0 t + \\tfrac{1}{2}at^2`,
    t: `v^2 = v_0^2 + 2a\\,${S}`,
    a: `${S} = \\tfrac{1}{2}(v_0 + v)\\,t`,
    u: `${S} = vt - \\tfrac{1}{2}at^2`,
  };
}

/** Words for the positive and negative directions. */
function directions(mode: Mode) {
  return mode === "fall"
    ? { go: ["upwards", "downwards"], at: ["above", "below"] }
    : { go: ["forwards", "backwards"], at: ["ahead of", "behind"] };
}

interface Context {
  mode: Mode;
  S: string;
  g: Partial<Linear>;
}

type Outcome =
  | { kind: "found"; values: Linear; steps: Step[]; second?: Linear; signNote?: string }
  | { kind: "none"; reason: string; steps: Step[] };

const found = (values: Linear, steps: Step[]): Outcome => ({ kind: "found", values, steps });
const none = (reason: string, steps: Step[] = []): Outcome => ({ kind: "none", reason, steps });

function step(title: string, lines: string[], note?: string): Step {
  return { title, tex: [aligned(lines)], note };
}

/** "Leaves out Δx, which you don't know." */
const leavesOut = (c: Context, q: Quantity, extra = "") =>
  `This equation leaves out $${q === "s" ? c.S : symbolOf(c.mode)[q]}$${extra}.`;

export function solveLinear(problem: LinearProblem): MotionSolution {
  const { mode, given, find } = problem;
  const c: Context = { mode, S: symbolOf(mode).s, g: given };
  const intro = knownStep(problem);
  const outcome = route(c, find);

  if (outcome.kind === "none") return impossible(outcome.reason, [intro, ...outcome.steps]);

  const { values } = outcome;
  return {
    headline: aligned(
      orderOf(find).map((q) => `${symbolOf(mode)[q]} &${E(values[q], UNIT[q])}`),
    ),
    reading: readMotion(mode, values, outcome.second),
    facts: factsOf(mode, values),
    steps: [intro, ...outcome.steps],
    motion:
      values.t > 0
        ? {
            path:
              mode === "fall"
                ? { kind: "accel", p0: { x: 0, y: 0 }, v0: { x: 0, y: values.u }, a: { x: 0, y: values.a } }
                : { kind: "accel", p0: { x: 0, y: 0 }, v0: { x: values.u, y: 0 }, a: { x: values.a, y: 0 } },
            duration: values.t,
            moments: turnOf(values) ? [{ t: turnOf(values)!.t, label: turnLabel(mode, values) }] : [],
          }
        : null,
    summary: orderOf(find)
      .map((q) => `${plainSymbolOf(mode)[q]} = ${plain(values[q], PLAIN_UNIT[q])}`)
      .join(", "),
  };
}

const pairs = <T,>(items: T[]): T[][] =>
  items.flatMap((item, i) => (i % 2 === 0 ? [items.slice(i, i + 2)] : []));

const orderOf = (find: [Quantity, Quantity]) =>
  [...find].sort((p, q) => QUANTITIES.indexOf(p) - QUANTITIES.indexOf(q));

function knownStep({ mode, given, find }: LinearProblem): Step {
  const symbols = symbolOf(mode);
  const known = QUANTITIES.filter((q) => given[q] !== undefined).map((q) =>
    mode === "fall" && q === "a"
      ? `a = -g = ${W(given.a!, U.mps2)}`
      : `${symbols[q]} = ${W(given[q]!, UNIT[q])}`,
  );
  const wanted = orderOf(find).map((q) => `${symbols[q]} = \\,?`);
  return {
    title: "Write down what you know",
    // Two to a line, so the list fits a narrow column.
    tex: [...pairs(known).map((line) => line.join(",\\quad ")), wanted.join(",\\quad ")],
    note:
      (mode === "fall" ? "Up is positive, so gravity's acceleration is negative. " : "") +
      "Each equation of constant acceleration leaves out one of the five quantities. For each unknown, use one that leaves out the other unknown.",
  };
}

function route(c: Context, find: [Quantity, Quantity]): Outcome {
  const key = orderOf(find).join("");
  switch (key) {
    case "sv":
      return findSV(c);
    case "su":
      return findSU(c);
    case "sa":
      return findSA(c);
    case "st":
      return findST(c);
    case "uv":
      return findUV(c);
    case "va":
      return findVA(c);
    case "ua":
      return findUA(c);
    case "at":
      return findAT(c);
    case "vt":
      return findVT(c);
    case "ut":
      return findUT(c);
    default:
      throw new Error(`Unknown pair ${key}`);
  }
}

// ---------------------------------------------------------------- the ten cases

function findSV(c: Context): Outcome {
  const { u, a, t } = c.g as Linear;
  const v = settle(u + a * t, Math.max(Math.abs(u), Math.abs(a * t)));
  const s = settle(u * t + 0.5 * a * t * t, Math.max(Math.abs(u * t), Math.abs(a * t * t)));
  return found({ s, u, v, a, t }, [
    step(
      "Find the final velocity",
      ["v &= v_0 + at", `&= ${N(u)} + ${B(a)}${B(t)}`, `&${E(v, U.mps)}`],
      leavesOut(c, "s"),
    ),
    step(
      "Find the displacement",
      [`${c.S} &= v_0 t + \\tfrac{1}{2}at^2`, `&= ${B(u)}${B(t)} + \\tfrac{1}{2}${B(a)}${B(t)}^2`, `&${E(s, U.m)}`],
      leavesOut(c, "v", ", so only the given values go in"),
    ),
  ]);
}

function findSU(c: Context): Outcome {
  const { v, a, t } = c.g as Linear;
  const u = settle(v - a * t, Math.max(Math.abs(v), Math.abs(a * t)));
  const s = settle(v * t - 0.5 * a * t * t, Math.max(Math.abs(v * t), Math.abs(a * t * t)));
  return found({ s, u, v, a, t }, [
    step(
      "Find the starting velocity",
      ["v_0 &= v - at", `&= ${N(v)} - ${B(a)}${B(t)}`, `&${E(u, U.mps)}`],
      `Rearranged from $v = v_0 + at$. ${leavesOut(c, "s")}`,
    ),
    step(
      "Find the displacement",
      [`${c.S} &= vt - \\tfrac{1}{2}at^2`, `&= ${B(v)}${B(t)} - \\tfrac{1}{2}${B(a)}${B(t)}^2`, `&${E(s, U.m)}`],
      leavesOut(c, "u", ", so only the given values go in"),
    ),
  ]);
}

function findSA(c: Context): Outcome {
  const { u, v, t } = c.g as Linear;
  if (t === 0) {
    return none(
      near(u, v)
        ? "No time passes, so there is nothing to tell the acceleration from. Give a time longer than zero."
        : "The velocity can't change from $v_0$ to $v$ in no time at all. Give a time longer than zero.",
    );
  }
  const a = settle((v - u) / t, Math.max(Math.abs(v), Math.abs(u)) / t);
  const s = settle(0.5 * (u + v) * t, Math.max(Math.abs(u), Math.abs(v)) * t);
  return found({ s, u, v, a, t }, [
    step(
      "Find the acceleration",
      ["a &= \\frac{v - v_0}{t}", `&= \\frac{${N(v)} - ${B(u)}}{${N(t)}}`, `&${E(a, U.mps2)}`],
      `Rearranged from $v = v_0 + at$. ${leavesOut(c, "s")}`,
    ),
    step(
      "Find the displacement",
      [`${c.S} &= \\tfrac{1}{2}(v_0 + v)\\,t`, `&= \\tfrac{1}{2}(${N(u)} + ${B(v)})${B(t)}`, `&${E(s, U.m)}`],
      `${leavesOut(c, "a")} The average of the two velocities, times the time.`,
    ),
  ]);
}

function findST(c: Context): Outcome {
  const { u, v, a } = c.g as Linear;
  if (a === 0) {
    return none(
      near(u, v)
        ? "With no acceleration the velocity stays at $v_0$ forever, so any time fits. Give the time or the displacement as well."
        : "With no acceleration the velocity never changes, so it can't go from $v_0$ to $v$.",
    );
  }
  const t = settle((v - u) / a, Math.max(Math.abs(u), Math.abs(v)) / Math.abs(a));
  const tStep = step(
    "Find the time",
    ["t &= \\frac{v - v_0}{a}", `&= \\frac{${N(v)} - ${B(u)}}{${N(a)}}`, `&${E(t, U.s)}`],
    `Rearranged from $v = v_0 + at$. ${leavesOut(c, "s")}`,
  );
  if (t < 0) {
    return none(
      "The acceleration pushes the velocity away from $v$, so it never gets there after the start. The negative time means it had that velocity before the start.",
      [tStep],
    );
  }
  const s = settle((v * v - u * u) / (2 * a), Math.max(v * v, u * u) / Math.abs(a));
  return found({ s, u, v, a, t }, [
    tStep,
    step(
      "Find the displacement",
      [`${c.S} &= \\frac{v^2 - v_0^2}{2a}`, `&= \\frac{${B(v)}^2 - ${B(u)}^2}{2${B(a)}}`, `&${E(s, U.m)}`],
      `Rearranged from $v^2 = v_0^2 + 2a\\,${c.S}$. ${leavesOut(c, "t", ", so only the given values go in")}`,
    ),
  ]);
}

function noTime(c: Context, s: number): Outcome {
  return none(
    s === 0
      ? "No time passes and it doesn't move, so the velocities could be anything. Give a time longer than zero."
      : `It can't cover $${c.S}$ in no time at all. Give a time longer than zero.`,
  );
}

function findUV(c: Context): Outcome {
  const { s, a, t } = c.g as Linear;
  if (t === 0) return noTime(c, s);
  const half = 0.5 * a * t * t;
  const u = settle((s - half) / t, Math.max(Math.abs(s), Math.abs(half)) / t);
  const v = settle((s + half) / t, Math.max(Math.abs(s), Math.abs(half)) / t);
  return found({ s, u, v, a, t }, [
    step(
      "Find the starting velocity",
      [
        `v_0 &= \\frac{${c.S} - \\tfrac{1}{2}at^2}{t}`,
        `&= \\frac{${N(s)} - \\tfrac{1}{2}${B(a)}${B(t)}^2}{${N(t)}}`,
        `&${E(u, U.mps)}`,
      ],
      `Rearranged from $${c.S} = v_0 t + \\tfrac{1}{2}at^2$. ${leavesOut(c, "v")}`,
    ),
    step(
      "Find the final velocity",
      [
        `v &= \\frac{${c.S} + \\tfrac{1}{2}at^2}{t}`,
        `&= \\frac{${N(s)} + \\tfrac{1}{2}${B(a)}${B(t)}^2}{${N(t)}}`,
        `&${E(v, U.mps)}`,
      ],
      `Rearranged from $${c.S} = vt - \\tfrac{1}{2}at^2$. ${leavesOut(c, "u")}`,
    ),
  ]);
}

function findVA(c: Context): Outcome {
  const { s, u, t } = c.g as Linear;
  if (t === 0) return noTime(c, s);
  const a = settle((2 * (s - u * t)) / (t * t), Math.max(Math.abs(s), Math.abs(u * t)) / (t * t));
  const v = settle((2 * s) / t - u, Math.max(Math.abs(s / t), Math.abs(u)));
  return found({ s, u, v, a, t }, [
    step(
      "Find the acceleration",
      [
        `a &= \\frac{2(${c.S} - v_0 t)}{t^2}`,
        `&= \\frac{2(${N(s)} - ${B(u)}${B(t)})}{${B(t)}^2}`,
        `&${E(a, U.mps2)}`,
      ],
      `Rearranged from $${c.S} = v_0 t + \\tfrac{1}{2}at^2$. ${leavesOut(c, "v")}`,
    ),
    step(
      "Find the final velocity",
      [`v &= \\frac{2\\,${c.S}}{t} - v_0`, `&= \\frac{2${B(s)}}{${N(t)}} - ${B(u)}`, `&${E(v, U.mps)}`],
      `Rearranged from $${c.S} = \\tfrac{1}{2}(v_0 + v)\\,t$. ${leavesOut(c, "a")}`,
    ),
  ]);
}

function findUA(c: Context): Outcome {
  const { s, v, t } = c.g as Linear;
  if (t === 0) return noTime(c, s);
  const u = settle((2 * s) / t - v, Math.max(Math.abs(s / t), Math.abs(v)));
  const a = settle((2 * (v * t - s)) / (t * t), Math.max(Math.abs(s), Math.abs(v * t)) / (t * t));
  return found({ s, u, v, a, t }, [
    step(
      "Find the starting velocity",
      [`v_0 &= \\frac{2\\,${c.S}}{t} - v`, `&= \\frac{2${B(s)}}{${N(t)}} - ${B(v)}`, `&${E(u, U.mps)}`],
      `Rearranged from $${c.S} = \\tfrac{1}{2}(v_0 + v)\\,t$. ${leavesOut(c, "a")}`,
    ),
    step(
      "Find the acceleration",
      [
        `a &= \\frac{2(vt - ${c.S})}{t^2}`,
        `&= \\frac{2(${B(v)}${B(t)} - ${B(s)})}{${B(t)}^2}`,
        `&${E(a, U.mps2)}`,
      ],
      `Rearranged from $${c.S} = vt - \\tfrac{1}{2}at^2$. ${leavesOut(c, "u")}`,
    ),
  ]);
}

function findAT(c: Context): Outcome {
  const { s, u, v } = c.g as Linear;
  const sum = settle(u + v, Math.max(Math.abs(u), Math.abs(v)));
  if (sum === 0) {
    return none(
      s === 0
        ? "Ending where it started with $v = -v_0$ fits any acceleration. Give the acceleration or the time as well."
        : "With $v = -v_0$ the average velocity is zero, so it would end where it started, not at the displacement you gave.",
    );
  }
  const t = settle((2 * s) / sum, Math.abs(s / sum));
  const tStep = step(
    "Find the time",
    [`t &= \\frac{2\\,${c.S}}{v_0 + v}`, `&= \\frac{2${B(s)}}{${N(u)} + ${B(v)}}`, `&${E(t, U.s)}`],
    `Rearranged from $${c.S} = \\tfrac{1}{2}(v_0 + v)\\,t$. ${leavesOut(c, "a")}`,
  );
  if (t < 0) {
    return none(
      "The average velocity points away from that displacement, so it would take a negative time to get there.",
      [tStep],
    );
  }
  if (t === 0) {
    return none(
      near(u, v)
        ? "With no displacement and no change in velocity, no time passes, so the acceleration could be anything."
        : "With no displacement it would need no time, but the velocity can't change in no time.",
      [tStep],
    );
  }
  const a = settle((v * v - u * u) / (2 * s), Math.max(v * v, u * u) / Math.abs(s));
  return found({ s, u, v, a, t }, [
    tStep,
    step(
      "Find the acceleration",
      [`a &= \\frac{v^2 - v_0^2}{2\\,${c.S}}`, `&= \\frac{${B(v)}^2 - ${B(u)}^2}{2${B(s)}}`, `&${E(a, U.mps2)}`],
      `Rearranged from $v^2 = v_0^2 + 2a\\,${c.S}$. ${leavesOut(c, "t")}`,
    ),
  ]);
}

interface Root {
  value: number;
  t: number;
}

/** Of the two roots, keep those in the future, earliest first. Leaving the start doesn't count as arriving. */
function futureRoots(roots: Root[], s: number): Root[] {
  const future = roots.filter((r) => r.t >= 0).sort((p, q) => p.t - q.t);
  const moving = future.filter((r) => r.t > 0);
  return s === 0 && moving.length > 0 ? moving : future;
}

function findVT(c: Context): Outcome {
  const { s, u, a } = c.g as Linear;
  const [forwards, backwards] = directions(c.mode).go;

  if (a === 0) {
    if (u === 0) {
      return none(
        s === 0
          ? "It isn't moving and nothing speeds it up, so it stays at the start whatever the time."
          : "It isn't moving and nothing speeds it up, so it never gets anywhere.",
      );
    }
    const t = settle(s / u, Math.abs(s / u));
    const vStep = step("With no acceleration, the velocity never changes", [`v &= v_0 = ${W(u, U.mps)}`]);
    const tStep = step(
      "Find the time",
      [`t &= \\frac{${c.S}}{v_0}`, `&= \\frac{${N(s)}}{${N(u)}}`, `&${E(t, U.s)}`],
      `Rearranged from $${c.S} = v_0 t$, which is what the equations become when $a = 0$.`,
    );
    if (t < 0) return none("It's moving away from that point and nothing turns it round.", [vStep, tStep]);
    return found({ s, u, v: u, a, t }, [vStep, tStep]);
  }

  const square = settle(u * u + 2 * a * s, Math.max(u * u, Math.abs(2 * a * s)));
  const squareStep = step(
    "Find the final velocity, squared",
    [`v^2 &= v_0^2 + 2a\\,${c.S}`, `&= ${B(u)}^2 + 2${B(a)}${B(s)}`, `&${E(square, U.m2ps2)}`],
    leavesOut(c, "t", ", which you don't know yet"),
  );

  if (square < 0) {
    const turn = (-u * u) / (2 * a);
    return none(
      u === 0
        ? `It starts at rest and accelerates the other way, so it never reaches $${c.S} = ${W(s, U.m)}$. No real velocity squares to a negative number.`
        : `It stops at $${c.S} ${E(turn, U.m)}$ and turns back, so it never reaches $${c.S} = ${W(s, U.m)}$. No real velocity squares to a negative number.`,
      [squareStep],
    );
  }

  const root = Math.sqrt(square);
  const roots = futureRoots(
    (root === 0 ? [0] : [root, -root]).map((value) => ({
      value,
      t: settle((value - u) / a, Math.max(Math.abs(value), Math.abs(u)) / Math.abs(a)),
    })),
    s,
  );
  if (roots.length === 0) {
    return none("It's moving away from that point and speeding up, so it was only there before the start.", [
      squareStep,
    ]);
  }

  const [first, second] = roots;
  const v = first.value;
  const t = first.t;
  const word = (x: number) => (x >= 0 ? forwards : backwards);
  const signNote =
    root === 0
      ? `It reaches $${c.S}$ just as it stops.`
      : second
        ? `Both signs work, because it passes this point twice: first moving ${word(first.value)}, then ${word(second.value)} on the way back. This is the first time.`
        : `The other sign would mean arriving before the start, so it's ruled out.`;

  return {
    kind: "found",
    values: { s, u, v, a, t },
    second: second && { s, u, v: second.value, a, t: second.t },
    steps: [
      squareStep,
      step(
        "Choose the sign of the velocity",
        [`v &= \\pm\\sqrt{${N(square)}} = \\pm ${N(root)}`, `v &${E(v, U.mps)}`],
        signNote,
      ),
      step(
        "Find the time",
        ["t &= \\frac{v - v_0}{a}", `&= \\frac{${N(v)} - ${B(u)}}{${N(a)}}`, `&${E(t, U.s)}`],
        "Rearranged from $v = v_0 + at$.",
      ),
    ],
  };
}

function findUT(c: Context): Outcome {
  const { s, v, a } = c.g as Linear;
  const [forwards, backwards] = directions(c.mode).go;

  if (a === 0) {
    if (v === 0) {
      return none(
        s === 0
          ? "It isn't moving and nothing changes that, so any time fits."
          : "It ends at rest with no acceleration, so it was never moving and can't have covered any distance.",
      );
    }
    const t = settle(s / v, Math.abs(s / v));
    const uStep = step("With no acceleration, the velocity never changes", [`v_0 &= v = ${W(v, U.mps)}`]);
    const tStep = step(
      "Find the time",
      [`t &= \\frac{${c.S}}{v}`, `&= \\frac{${N(s)}}{${N(v)}}`, `&${E(t, U.s)}`],
      `Rearranged from $${c.S} = vt$, which is what the equations become when $a = 0$.`,
    );
    if (t < 0) return none("Moving at a steady velocity, it would have passed that point before the start.", [uStep, tStep]);
    return found({ s, u: v, v, a, t }, [uStep, tStep]);
  }

  const square = settle(v * v - 2 * a * s, Math.max(v * v, Math.abs(2 * a * s)));
  const squareStep = step(
    "Find the starting velocity, squared",
    [`v_0^2 &= v^2 - 2a\\,${c.S}`, `&= ${B(v)}^2 - 2${B(a)}${B(s)}`, `&${E(square, U.m2ps2)}`],
    `Rearranged from $v^2 = v_0^2 + 2a\\,${c.S}$. ${leavesOut(c, "t")}`,
  );
  if (square < 0) {
    return none(
      `No starting velocity works, because $v_0^2$ would have to be negative. With this acceleration it can't be moving at $${W(v, U.mps)}$ after $${c.S} = ${W(s, U.m)}$.`,
      [squareStep],
    );
  }

  const root = Math.sqrt(square);
  const roots = futureRoots(
    (root === 0 ? [0] : [root, -root]).map((value) => ({
      value,
      t: settle((v - value) / a, Math.max(Math.abs(value), Math.abs(v)) / Math.abs(a)),
    })),
    s,
  );
  if (roots.length === 0) {
    return none("Either starting velocity would mean reaching that point before the start.", [squareStep]);
  }

  const [first, second] = roots;
  const u = first.value;
  const t = first.t;
  const word = (x: number) => (x >= 0 ? forwards : backwards);
  const signNote =
    root === 0
      ? "It starts from rest."
      : second
        ? `Both signs work. Starting ${word(first.value)} gets there sooner; starting ${word(second.value)} gets there later. This is the sooner one.`
        : "The other sign would mean arriving before the start, so it's ruled out.";

  return {
    kind: "found",
    values: { s, u, v, a, t },
    second: second && { s, u: second.value, v, a, t: second.t },
    steps: [
      squareStep,
      step(
        "Choose the sign of the starting velocity",
        [`v_0 &= \\pm\\sqrt{${N(square)}} = \\pm ${N(root)}`, `v_0 &${E(u, U.mps)}`],
        signNote,
      ),
      step(
        "Find the time",
        ["t &= \\frac{v - v_0}{a}", `&= \\frac{${N(v)} - ${B(u)}}{${N(a)}}`, `&${E(t, U.s)}`],
        "Rearranged from $v = v_0 + at$.",
      ),
    ],
  };
}

// ---------------------------------------------------------------- what it means

/** Where and when the velocity passes through zero, if that happens part way through. */
export function turnOf({ u, a, t }: Linear): { t: number; s: number } | null {
  if (a === 0 || u === 0 || Math.sign(u) === Math.sign(a)) return null;
  const at = -u / a;
  if (at <= 0 || at >= t || near(at, t)) return null;
  return { t: at, s: (-u * u) / (2 * a) };
}

const turnLabel = (mode: Mode, { u }: Linear) =>
  mode === "fall" ? (u > 0 ? "top" : "bottom") : "turns";

function readMotion(mode: Mode, values: Linear, second?: Linear): string {
  const { s, u, v, a, t } = values;
  const { go, at } = directions(mode);
  const word = (x: number) => (x >= 0 ? go[0] : go[1]);
  const S = symbolOf(mode).s;
  const parts: string[] = [];

  parts.push(u === 0 ? "It starts from rest" : `It starts moving ${word(u)} at $${W(Math.abs(u), U.mps)}$`);

  const turn = turnOf(values);
  if (a === 0) {
    parts[0] += u === 0 ? " and stays there." : " and, with no acceleration, keeps that velocity.";
  } else if (u === 0) {
    parts[0] += ` and speeds up ${word(a)}.`;
  } else if (Math.sign(u) === Math.sign(a)) {
    parts[0] += " and keeps speeding up.";
  } else if (turn) {
    parts[0] += `. It slows down and stops at $t ${E(turn.t, U.s)}$, ${mode === "fall" && u > 0 ? "at the top" : `at $${S} ${E(turn.s, U.m)}$`}, then speeds up ${word(a)}.`;
  } else {
    parts[0] += near(-u / a, t) ? " and slows to a stop just as time runs out." : " and slows down the whole time.";
  }

  if (t > 0) {
    const where = s === 0 ? "back where it started" : `$${W(Math.abs(s), U.m)}$ ${at[s > 0 ? 0 : 1]} the start`;
    const moving = v === 0 ? "at rest" : `moving ${word(v)} at $${W(Math.abs(v), U.mps)}$`;
    parts.push(`After $${W(t, U.s)}$ it is ${where}, ${moving}.`);
  }

  if (second) {
    parts.push(
      `There is a second answer: $t ${E(second.t, U.s)}$, with $v_0 ${E(second.u, U.mps)}$ and $v ${E(second.v, U.mps)}$. The plot shows the first.`,
    );
  }
  return parts.join(" ");
}

function factsOf(mode: Mode, values: Linear): Fact[] {
  const { s, u, a, t } = values;
  const S = symbolOf(mode).s;
  const facts: Fact[] = [];
  if (t > 0) facts.push({ label: "Average velocity", tex: `\\bar{v} = \\frac{${S}}{t} ${E(s / t, U.mps)}` });
  const turn = turnOf(values);
  if (turn) {
    facts.push({
      label: mode === "fall" && u > 0 ? "Highest point" : "Turns round at",
      tex: `${S} ${E(turn.s, U.m)},\\; t ${E(turn.t, U.s)}`,
    });
    facts.push({
      label: "Distance travelled",
      tex: `d ${E(Math.abs(turn.s) + Math.abs(s - turn.s), U.m)}`,
    });
  }
  if (mode === "fall" && a !== 0) {
    facts.push({ label: "Acceleration throughout", tex: `a = -g = ${W(a, U.mps2)}` });
  }
  return facts;
}

/** The quantities as plain text, for the plot's description. */
export function describeLinear(mode: Mode, values: Partial<Linear>): string {
  const symbols = plainSymbolOf(mode);
  return QUANTITIES.filter((q) => values[q] !== undefined)
    .map((q) => `${symbols[q]} ${formatNumber(values[q]!)} ${PLAIN_UNIT[q]}`)
    .join(", ");
}

/** Just the numbers: the five quantities, or null when there is no answer. */
export function evaluateLinear(problem: LinearProblem): Linear | null {
  const c: Context = { mode: problem.mode, S: symbolOf(problem.mode).s, g: problem.given };
  const outcome = route(c, problem.find);
  return outcome.kind === "found" ? outcome.values : null;
}
