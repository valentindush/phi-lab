import { type AngleUnit, texAngle, texAngleEquals } from "@/lib/format";
import { aligned, type Fact, type Step } from "@/lib/working";
import { type Moment, settle, type Vec2 } from "./kinematics";
import type { ProjectileProblem } from "./problem";
import { impossible, type MotionSolution } from "./solution";
import { B, E, N, PLAIN, plain, U, W } from "./units";

/** The numbers every question about a projectile starts from. */
export interface Flight {
  vx: number;
  vy: number;
  /** Time to the top. Zero when it is thrown level or downward. */
  rise: number;
  /** Highest point above the ground. */
  top: number;
  /** Time in the air. Zero when it starts on the ground heading down. */
  time: number;
  range: number;
  landing: Vec2;
}

export function flightOf({ speed, angle, height: h, g }: ProjectileProblem): Flight {
  const vx = settle(speed * Math.cos(angle), speed);
  const vy = settle(speed * Math.sin(angle), speed);
  const rise = vy > 0 ? vy / g : 0;
  const top = h + (vy > 0 ? (vy * vy) / (2 * g) : 0);
  const time = settle((vy + Math.sqrt(vy * vy + 2 * g * h)) / g, speed / g);
  return {
    vx,
    vy,
    rise,
    top,
    time,
    range: settle(vx * time, speed * time),
    landing: { x: vx, y: settle(vy - g * time, speed) },
  };
}

const step = (title: string, lines: string[], note?: string): Step => ({
  title,
  tex: [aligned(lines)],
  note,
});

export function solveProjectile(problem: ProjectileProblem, unit: AngleUnit): MotionSolution {
  const { g, height: h, question, at } = problem;
  if (!(g > 0)) return impossible("Gravity has to pull down, so $g$ must be more than zero.");

  const f = flightOf(problem);
  const steps = [launchStep(problem, f, unit), splitStep(problem, f)];

  if (f.time === 0) {
    return impossible(
      "It starts on the ground and is aimed level or downward, so it lands straight away. Raise the launch height or aim upward.",
      steps,
    );
  }

  const moments: Moment[] = [];
  if (f.rise > 0) moments.push({ t: f.rise, label: "top" });
  moments.push({ t: f.time, label: "lands" });
  const motion = {
    path: { kind: "accel" as const, p0: { x: 0, y: h }, v0: { x: f.vx, y: f.vy }, a: { x: 0, y: -g } },
    duration: f.time,
    moments,
  };

  const flightSteps = [riseStep(f, g), topStep(problem, f), timeStep(problem, f)];

  switch (question) {
    case "flight": {
      const speed = Math.hypot(f.landing.x, f.landing.y);
      const below = Math.atan2(-f.landing.y, Math.abs(f.landing.x));
      return {
        headline: aligned([`R &${E(f.range, U.m)}`, `H &${E(f.top, U.m)}`, `T &${E(f.time, U.s)}`]),
        reading: readFlight(problem, f, unit),
        facts: [
          ...(f.rise > 0 ? [{ label: "Time to the top", tex: `t ${E(f.rise, U.s)}` }] : []),
          { label: "Landing speed", tex: `|\\vec v| ${E(speed, U.mps)}` },
          { label: "Landing angle, below level", tex: `\\alpha ${texAngleEquals(below, unit)}` },
        ],
        steps: [
          ...steps,
          ...flightSteps,
          step("Find the range", ["R &= v_{0x}\\,T", `&= ${B(f.vx)}${B(f.time)}`, `&${E(f.range, U.m)}`], "Sideways, it moves at a steady speed for the whole flight."),
          landingStep(problem, f, unit),
        ],
        motion,
        summary: `Range ${plain(f.range, PLAIN.m)}, highest point ${plain(f.top, PLAIN.m)}, time in the air ${plain(f.time, PLAIN.s)}.`,
      };
    }

    case "time": {
      const t = at ?? 0;
      if (t > f.time) {
        return impossible(
          `It lands after $T ${E(f.time, U.s)}$, before $t = ${W(t, U.s)}$. The equations would put it underground, where the ground stops it.`,
          [...steps, timeStep(problem, f)],
        );
      }
      moments.push({ t, label: "t" });
      const point = positionAt(problem, f, t);
      return {
        headline: aligned([`x &${E(point.x, U.m)}`, `y &${E(point.y, U.m)}`]),
        reading: readPoint(f, t, point, unit),
        facts: pointFacts(point, unit),
        steps: [...steps, ...pointSteps(problem, f, t, point, unit)],
        motion,
        summary: `At ${plain(t, PLAIN.s)} it is ${plain(point.x, PLAIN.m)} along and ${plain(point.y, PLAIN.m)} up, moving at ${plain(point.speed, PLAIN.mps)}.`,
      };
    }

    case "distance": {
      const x = at ?? 0;
      if (f.vx === 0) {
        return impossible("It goes straight up and down, so it never moves sideways.", steps);
      }
      const t = settle(x / f.vx, Math.abs(x / f.vx));
      const tStep = step(
        "Find when it gets there",
        ["t &= \\frac{x}{v_{0x}}", `&= \\frac{${N(x)}}{${N(f.vx)}}`, `&${E(t, U.s)}`],
        "Sideways the speed never changes, so time is distance over speed.",
      );
      if (t < 0) return impossible("That distance is behind the launch point, and it's moving away from it.", [...steps, tStep]);
      if (t > f.time) {
        return impossible(
          `It lands at $R ${E(f.range, U.m)}$, before reaching $x = ${W(x, U.m)}$.`,
          [...steps, timeStep(problem, f), tStep],
        );
      }
      moments.push({ t, label: "x" });
      const point = positionAt(problem, f, t);
      return {
        headline: aligned([`y &${E(point.y, U.m)}`, `t &${E(t, U.s)}`]),
        reading: readPoint(f, t, point, unit),
        facts: pointFacts(point, unit),
        steps: [...steps, tStep, ...pointSteps(problem, f, t, point, unit).slice(1)],
        motion,
        summary: `At ${plain(x, PLAIN.m)} along it is ${plain(point.y, PLAIN.m)} up, after ${plain(t, PLAIN.s)}.`,
      };
    }

    case "height": {
      const y = at ?? 0;
      const quadratic = step(
        "Set the height equation equal to y",
        [
          `${N(y)} &= ${N(h)} + ${B(f.vy)}t - \\tfrac{1}{2}${B(g)}t^2`,
          `0 &= ${N(g / 2)}t^2 - ${B(f.vy)}t + ${B(y - h)}`,
        ],
        "A quadratic in $t$. It can have two answers: once going up, once coming down.",
      );
      if (y < 0) return impossible("That height is below the ground.", steps);
      const disc = settle(f.vy * f.vy - 2 * g * (y - h), f.vy * f.vy + Math.abs(2 * g * (y - h)));
      if (disc < 0) {
        return impossible(
          `It never gets that high. The top of its flight is $H ${E(f.top, U.m)}$.`,
          [...steps, riseStep(f, g), topStep(problem, f)],
        );
      }
      const root = Math.sqrt(disc);
      const times = [...new Set([(f.vy - root) / g, (f.vy + root) / g])]
        .map((t) => settle(t, f.time))
        .filter((t) => t >= 0 && t <= f.time + 1e-9);
      if (times.length === 0) {
        return impossible("It is only at that height before the launch or after landing.", [...steps, quadratic]);
      }
      const points = times.map((t) => positionAt(problem, f, t));
      times.forEach((t, i) => moments.push({ t, label: times.length > 1 ? `t${i + 1}` : "y" }));
      const name = (i: number) => (times.length > 1 ? `t_${i + 1}` : "t");
      const xname = (i: number) => (times.length > 1 ? `x_${i + 1}` : "x");
      return {
        headline: aligned(times.map((t, i) => `${name(i)} &${E(t, U.s)}`)),
        reading:
          times.length > 1
            ? `It passes $y = ${W(y, U.m)}$ twice: going up after $${W(times[0], U.s)}$ and coming down after $${W(times[1], U.s)}$.`
            : `It passes $y = ${W(y, U.m)}$ once, after $${W(times[0], U.s)}$, ${points[0].vy > 0 ? "on the way up" : points[0].vy < 0 ? "on the way down" : "right at the top"}.`,
        facts: points.flatMap((p, i) => [
          { label: times.length > 1 ? `Distance along, ${i === 0 ? "first" : "second"} time` : "Distance along", tex: `${xname(i)} ${E(p.x, U.m)}` },
          { label: times.length > 1 ? `Speed, ${i === 0 ? "first" : "second"} time` : "Speed", tex: `|\\vec v| ${E(p.speed, U.mps)}` },
        ]),
        steps: [
          ...steps,
          quadratic,
          step(
            "Solve with the quadratic formula",
            [
              `t &= \\frac{${N(f.vy)} \\pm \\sqrt{${B(f.vy)}^2 - 4${B(g / 2)}${B(y - h)}}}{2${B(g / 2)}}`,
              `t &= \\frac{${N(f.vy)} \\pm ${N(root)}}{${N(g)}}`,
              times.map((t, i) => `${name(i)} ${E(t, U.s)}`).join(",\\quad "),
            ],
            times.length === 2
              ? undefined
              : "Only one root falls inside the flight, between launch and landing.",
          ),
          step(
            "Find how far along it is",
            times.map((t, i) => `${xname(i)} &= v_{0x}\\,${name(i)} = ${B(f.vx)}${B(t)} ${E(points[i].x, U.m)}`),
          ),
        ],
        motion,
        summary: `It is ${plain(y, PLAIN.m)} up at ${times.map((t) => plain(t, PLAIN.s)).join(" and ")}.`,
      };
    }
  }
}

// ---------------------------------------------------------------- working

function launchStep({ speed, angle, entered }: ProjectileProblem, f: Flight, unit: AngleUnit): Step {
  if (entered === "components") {
    return step(
      "Find the launch speed and angle",
      [
        `v_0 &= \\sqrt{v_{0x}^2 + v_{0y}^2} = \\sqrt{${B(f.vx)}^2 + ${B(f.vy)}^2} ${E(speed, U.mps)}`,
        `\\theta &= \\tan^{-1}\\frac{v_{0y}}{v_{0x}} ${texAngleEquals(angle, unit)}`,
      ],
      "You gave the launch velocity in components, which is what the rest of the working uses.",
    );
  }
  return step(
    "Split the launch velocity into components",
    [
      `v_{0x} &= v_0\\cos\\theta = ${N(speed)}\\cos ${texAngle(angle, unit)} ${E(f.vx, U.mps)}`,
      `v_{0y} &= v_0\\sin\\theta = ${N(speed)}\\sin ${texAngle(angle, unit)} ${E(f.vy, U.mps)}`,
    ],
    "Sideways and upward motion are handled separately from here on.",
  );
}

function splitStep({ height: h, g }: ProjectileProblem, f: Flight): Step {
  return step(
    "Write each direction on its own",
    [
      `x &= v_{0x}\\,t = ${N(f.vx)}\\,t`,
      `y &= h + v_{0y}\\,t - \\tfrac{1}{2}g t^2`,
      `&= ${N(h)} + ${B(f.vy)}t - ${N(g / 2)}t^2`,
      `v_y &= v_{0y} - g t = ${N(f.vy)} - ${N(g)}\\,t`,
    ],
    "Nothing pushes it sideways, so $v_x$ stays at $v_{0x}$. Up and down, it is in free fall.",
  );
}

function riseStep(f: Flight, g: number): Step {
  return f.vy > 0
    ? step(
        "Find the time to the top",
        ["0 &= v_{0y} - g\\,t_{\\text{top}}", `t_{\\text{top}} &= \\frac{v_{0y}}{g} = \\frac{${N(f.vy)}}{${N(g)}} ${E(f.rise, U.s)}`],
        "At the top it stops rising for an instant, so $v_y = 0$.",
      )
    : step("No rise", ["v_{0y} \\le 0"], "It's thrown level or downward, so the launch point is its highest.");
}

function topStep({ height: h, g }: ProjectileProblem, f: Flight): Step {
  return step(
    "Find the highest point",
    f.vy > 0
      ? [`H &= h + \\frac{v_{0y}^2}{2g}`, `&= ${N(h)} + \\frac{${B(f.vy)}^2}{2${B(g)}}`, `&${E(f.top, U.m)}`]
      : [`H &= h = ${W(h, U.m)}`],
    f.vy > 0 ? "From $v_y^2 = v_{0y}^2 - 2g\\,\\Delta y$ with $v_y = 0$ at the top." : undefined,
  );
}

function timeStep({ height: h, g }: ProjectileProblem, f: Flight): Step {
  if (h === 0) {
    return step(
      "Find the time in the air",
      ["0 &= v_{0y}T - \\tfrac{1}{2}gT^2", "T &= \\frac{2v_{0y}}{g}", `&= \\frac{2${B(f.vy)}}{${N(g)}} ${E(f.time, U.s)}`],
      "It lands when $y$ is back to zero. On level ground the fall takes as long as the rise, so $T = 2t_{\\text{top}}$.",
    );
  }
  return step(
    "Find the time in the air",
    [
      "0 &= h + v_{0y}T - \\tfrac{1}{2}gT^2",
      "T &= \\frac{v_{0y} + \\sqrt{v_{0y}^2 + 2gh}}{g}",
      `&= \\frac{${N(f.vy)} + \\sqrt{${B(f.vy)}^2 + 2${B(g)}${B(h)}}}{${N(g)}}`,
      `&${E(f.time, U.s)}`,
    ],
    "It lands when $y = 0$. The quadratic formula gives two roots; the other is negative, before the launch.",
  );
}

function landingStep({ g }: ProjectileProblem, f: Flight, unit: AngleUnit): Step {
  const speed = Math.hypot(f.landing.x, f.landing.y);
  const below = Math.atan2(-f.landing.y, Math.abs(f.landing.x));
  return step(
    "Find the landing velocity",
    [
      `v_x &= v_{0x} ${E(f.vx, U.mps)}`,
      `v_y &= v_{0y} - gT = ${N(f.vy)} - ${B(g)}${B(f.time)} ${E(f.landing.y, U.mps)}`,
      `|\\vec v| &= \\sqrt{v_x^2 + v_y^2} ${E(speed, U.mps)}`,
      `\\alpha &= \\tan^{-1}\\frac{|v_y|}{|v_x|} ${texAngleEquals(below, unit)}`,
    ],
    "$\\alpha$ is how steeply it comes down, measured below the horizontal.",
  );
}

interface Point {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  /** Direction of travel, anticlockwise from +x. */
  heading: number;
}

function positionAt({ height: h, g }: ProjectileProblem, f: Flight, t: number): Point {
  const x = settle(f.vx * t, Math.abs(f.vx * t));
  const y = settle(h + f.vy * t - 0.5 * g * t * t, Math.max(h, Math.abs(f.vy * t), g * t * t));
  const vy = settle(f.vy - g * t, Math.max(Math.abs(f.vy), g * t));
  return { x, y, vx: f.vx, vy, speed: Math.hypot(f.vx, vy), heading: Math.atan2(vy, f.vx) };
}

function pointSteps(
  { height: h, g }: ProjectileProblem,
  f: Flight,
  t: number,
  p: Point,
  unit: AngleUnit,
): Step[] {
  return [
    step("Find how far along it is", ["x &= v_{0x}\\,t", `&= ${B(f.vx)}${B(t)} ${E(p.x, U.m)}`]),
    step("Find the height", [
      "y &= h + v_{0y}\\,t - \\tfrac{1}{2}gt^2",
      `&= ${N(h)} + ${B(f.vy)}${B(t)} - \\tfrac{1}{2}${B(g)}${B(t)}^2`,
      `&${E(p.y, U.m)}`,
    ]),
    step(
      "Find the velocity",
      [
        `v_x &= v_{0x} ${E(f.vx, U.mps)}`,
        `v_y &= v_{0y} - gt = ${N(f.vy)} - ${B(g)}${B(t)} ${E(p.vy, U.mps)}`,
        `|\\vec v| &= \\sqrt{v_x^2 + v_y^2} ${E(p.speed, U.mps)}`,
        `\\theta &= \\tan^{-1}\\frac{v_y}{v_x} ${texAngleEquals(p.heading, unit)}`,
      ],
      p.vy > 0 ? "$v_y$ is positive, so it is still rising." : p.vy < 0 ? "$v_y$ is negative, so it is falling." : "$v_y$ is zero: this is the top.",
    ),
  ];
}

function pointFacts(p: Point, unit: AngleUnit): Fact[] {
  return [
    { label: "Velocity", tex: `(v_x, v_y) = (${N(p.vx)}, ${N(p.vy)})${U.mps}` },
    { label: "Speed", tex: `|\\vec v| ${E(p.speed, U.mps)}` },
    { label: "Heading", tex: `\\theta ${texAngleEquals(p.heading, unit)}` },
  ];
}

function readPoint(f: Flight, t: number, p: Point, unit: AngleUnit): string {
  const phase = p.vy > 0 ? "still rising" : p.vy < 0 ? "falling" : "at the top";
  return `After $${W(t, U.s)}$ it is $${W(p.x, U.m)}$ along and $${W(p.y, U.m)}$ up, ${phase}. Its sideways speed is still $${W(f.vx, U.mps)}$; only the vertical part has changed. It is heading at $${texAngle(p.heading, unit)}$.`;
}

function readFlight({ height: h, angle }: ProjectileProblem, f: Flight, unit: AngleUnit): string {
  const parts: string[] = [];
  if (f.rise > 0) {
    parts.push(
      `It rises for $${W(f.rise, U.s)}$ to $${W(f.top, U.m)}$ above the ground, then falls for $${W(f.time - f.rise, U.s)}$.`,
    );
  } else {
    parts.push(`Launched ${angle < 0 ? "downward" : "level"}, it falls for the whole $${W(f.time, U.s)}$.`);
  }
  parts.push(`Sideways it covers the same $${W(Math.abs(f.vx), U.mps)}$ every second, landing $${W(Math.abs(f.range), U.m)}$ away.`);
  if (h === 0 && f.rise > 0 && f.vx > 0) {
    const best = Math.PI / 4;
    if (Math.abs(angle - best) < 1e-3) {
      parts.push(`From level ground, $${texAngle(best, unit)}$ gives the longest range for this speed.`);
    } else {
      parts.push(`Launched at $${texAngle(Math.PI / 2 - angle, unit)}$ instead, it would land in the same place.`);
    }
  }
  return parts.join(" ");
}
