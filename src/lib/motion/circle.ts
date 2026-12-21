import { type AngleUnit, texAngle, texAngleEquals } from "@/lib/format";
import { aligned, type Fact, type Step } from "@/lib/working";
import { settle } from "./kinematics";
import type { CircleProblem, Rate } from "./problem";
import { impossible, type MotionSolution } from "./solution";
import { B, E, N, PLAIN, plain, U, W } from "./units";

const TURN = 2 * Math.PI;

export const RATE_INFO: Record<Rate, { name: string; tex: string; unit: string; plain: string }> = {
  v: { name: "Speed", tex: "v", unit: U.mps, plain: PLAIN.mps },
  omega: { name: "Angular speed", tex: "\\omega", unit: U.radps, plain: PLAIN.radps },
  T: { name: "Period", tex: "T", unit: U.s, plain: PLAIN.s },
  f: { name: "Frequency", tex: "f", unit: U.hz, plain: PLAIN.hz },
};

export interface Spin {
  omega: number;
  v: number;
  T: number;
  f: number;
  ac: number;
}

/** Every way of describing how fast it goes round, from whichever one you know. */
export function spinOf(radius: number, rate: Rate, value: number): Spin {
  const omega =
    rate === "v" ? value / radius : rate === "omega" ? value : rate === "T" ? TURN / value : TURN * value;
  return {
    omega,
    v: rate === "v" ? value : omega * radius,
    T: rate === "T" ? value : rate === "f" ? 1 / value : TURN / omega,
    f: rate === "f" ? value : rate === "T" ? 1 / value : omega / TURN,
    ac: omega * omega * radius,
  };
}

/** Convert a rate to another kind, keeping the motion the same. */
export function convertRate(radius: number, from: Rate, value: number, to: Rate): number {
  const spin = spinOf(radius, from, value);
  return { v: spin.v, omega: spin.omega, T: spin.T, f: spin.f }[to];
}

const step = (title: string, lines: string[], note?: string): Step => ({
  title,
  tex: [aligned(lines)],
  note,
});

export function solveCircle(problem: CircleProblem, unit: AngleUnit): MotionSolution {
  const { radius: r, rate, rateValue, clockwise, start, question, at } = problem;
  if (!(r > 0)) return impossible("A circle needs a radius bigger than zero.");
  if (!(rateValue > 0)) {
    return impossible(
      `${RATE_INFO[rate].name} must be more than zero. To go round the other way, switch the direction instead.`,
    );
  }

  const spin = spinOf(r, rate, rateValue);
  const { omega, v, T, f, ac } = spin;
  const sign = clockwise ? -1 : 1;
  const steps: Step[] = [];

  const omegaLine = {
    v: ["\\omega &= \\frac{v}{r}", `&= \\frac{${N(v)}}{${N(r)}} ${E(omega, U.radps)}`],
    omega: [],
    T: ["\\omega &= \\frac{2\\pi}{T}", `&= \\frac{2\\pi}{${N(T)}} ${E(omega, U.radps)}`],
    f: ["\\omega &= 2\\pi f", `&= 2\\pi${B(f)} ${E(omega, U.radps)}`],
  }[rate];
  if (omegaLine.length) {
    steps.push(
      step("Find the angular speed", omegaLine, "Angular speed is the angle turned each second, in radians."),
    );
  }
  if (rate !== "v") {
    steps.push(
      step(
        "Find the speed",
        ["v &= \\omega r", `&= ${B(omega)}${B(r)} ${E(v, U.mps)}`],
        "A radian of turn moves it one radius along the circle.",
      ),
    );
  }
  const timing = [
    ...(rate === "T" ? [] : [rate === "f" ? `T &= \\frac{1}{f} = \\frac{1}{${N(f)}} ${E(T, U.s)}` : `T &= \\frac{2\\pi}{\\omega} = \\frac{2\\pi}{${N(omega)}} ${E(T, U.s)}`]),
    ...(rate === "f" ? [] : [`f &= \\frac{1}{T} = \\frac{1}{${N(T)}} ${E(f, U.hz)}`]),
  ];
  steps.push(
    step("Find the period and frequency", timing, "The period is the time for one full turn; the frequency is turns per second."),
    step(
      "Find the centripetal acceleration",
      ["a_c &= \\frac{v^2}{r}", `&= \\frac{${B(v)}^2}{${N(r)}} ${E(ac, U.mps2)}`, `&= \\omega^2 r = ${B(omega)}^2${B(r)} ${E(ac, U.mps2)}`],
      "The speed never changes, but the direction does, so it is accelerating. The acceleration points at the centre.",
    ),
  );

  const signed = { kind: "circle" as const, r, omega: sign * omega, theta0: start };

  if (question === "motion") {
    const found = (["v", "omega", "T"] as Rate[]).filter((q) => q !== rate);
    return {
      headline: aligned([
        ...found.map((q) => `${RATE_INFO[q].tex} &${E(spin[q], RATE_INFO[q].unit)}`),
        `a_c &${E(ac, U.mps2)}`,
      ]),
      reading: `It goes round once every $${W(T, U.s)}$ at a steady $${W(v, U.mps)}$. The speed never changes, but the direction turns all the time, so it accelerates at $${W(ac, U.mps2)}$ towards the centre: ${gs(ac)}.`,
      facts: [
        { label: "Frequency", tex: `f ${E(f, U.hz)}` },
        { label: "Turns per minute", tex: `${E(f * 60)}\\,\\text{rpm}` },
        { label: "Once round", tex: `2\\pi r ${E(TURN * r, U.m)}` },
      ],
      steps,
      motion: { path: signed, duration: T, moments: [] },
      summary: `Speed ${plain(v, PLAIN.mps)}, period ${plain(T, PLAIN.s)}, centripetal acceleration ${plain(ac, PLAIN.mps2)}.`,
    };
  }

  const t = at ?? 0;
  const turned = omega * t;
  const theta = start + sign * turned;
  const [c, s] = [Math.cos(theta), Math.sin(theta)];
  const x = settle(r * c, r);
  const y = settle(r * s, r);
  const vel = { x: settle(-sign * v * s, v), y: settle(sign * v * c, v) };
  const acc = { x: settle(-ac * c, ac), y: settle(-ac * s, ac) };
  const where = ((theta % TURN) + TURN) % TURN;
  const turns = t / T;

  steps.push(
    step(
      "Find the angle turned",
      [
        `\\Delta\\theta &= \\omega t = ${B(omega)}${B(t)} ${E(turned, U.rad)}`,
        `\\theta &= \\theta_0 ${clockwise ? "-" : "+"} \\Delta\\theta = ${texAngle(start, unit)} ${clockwise ? "-" : "+"} ${texAngle(turned, unit)}`,
      ],
      `That is $${N(turns)}$ turns. ${clockwise ? "Clockwise, so the angle goes down." : "Anticlockwise, so the angle goes up."}`,
    ),
    step("Find the position", [
      `x &= r\\cos\\theta = ${N(r)}\\cos ${texAngle(theta, unit)} ${E(x, U.m)}`,
      `y &= r\\sin\\theta = ${N(r)}\\sin ${texAngle(theta, unit)} ${E(y, U.m)}`,
    ]),
    step(
      "Find the velocity",
      [
        `\\vec v &= ${clockwise ? "(v\\sin\\theta,\\; -v\\cos\\theta)" : "(-v\\sin\\theta,\\; v\\cos\\theta)"}`,
        `&= (${N(vel.x)},\\; ${N(vel.y)})${U.mps}`,
      ],
      "Along the circle, at right angles to the radius.",
    ),
    step(
      "Find the acceleration",
      [`\\vec a &= -\\omega^2 (x,\\; y)`, `&= (${N(acc.x)},\\; ${N(acc.y)})${U.mps2}`],
      "Opposite to the position, so it points straight at the centre.",
    ),
  );

  const facts: Fact[] = [
    { label: "Angle", tex: `\\theta ${texAngleEquals(where, unit)}` },
    { label: "Turns so far", tex: `n = \\frac{t}{T} ${E(turns)}` },
    { label: "Distance travelled", tex: `s = vt ${E(v * t, U.m)}` },
    { label: "Velocity", tex: `\\vec v = (${N(vel.x)},\\; ${N(vel.y)})${U.mps}` },
    { label: "Acceleration", tex: `\\vec a = (${N(acc.x)},\\; ${N(acc.y)})${U.mps2}` },
  ];

  return {
    headline: aligned([`x &${E(x, U.m)}`, `y &${E(y, U.m)}`]),
    reading: `After $${W(t, U.s)}$ it has gone ${turns >= 1 ? `round $${N(turns)}$ times` : `$${N(turns)}$ of the way round`} and is at $\\theta = ${texAngle(where, unit)}$. Its velocity points along the circle and its acceleration points at the centre, at right angles to each other.`,
    facts,
    steps,
    // The animation ends at t, so the end of the time axis already marks it.
    motion: { path: signed, duration: t > 0 ? t : T, moments: [] },
    summary: `At ${plain(t, PLAIN.s)} it is at x ${plain(x, PLAIN.m)}, y ${plain(y, PLAIN.m)}.`,
  };
}

/** A sense of scale: how the acceleration compares with gravity. */
function gs(ac: number): string {
  const ratio = ac / 9.81;
  if (ratio >= 0.95 && ratio <= 1.05) return "about the same as gravity";
  return ratio > 1 ? `$${W(ratio)}$ times gravity` : `$${W(ratio)}$ of gravity`;
}
