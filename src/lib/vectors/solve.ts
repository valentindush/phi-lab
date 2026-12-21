import {
  type AngleUnit,
  formatAngle,
  texAngle,
  texAngleEquals,
  texEquals,
  texFactor,
  texNumber,
} from "@/lib/format";
import {
  add,
  angleBetween,
  cross,
  type Dimension,
  directionAngles,
  dot,
  isZero,
  magnitude,
  normalize,
  settle,
  settleVec,
  sub,
  toPolar,
  type Vec3,
  ZERO,
} from "./math";
import { aligned, type Fact, type Step, type Working } from "@/lib/working";
import type { Operand, Problem } from "./problem";

export type { Fact, Step } from "@/lib/working";

export type Answer = { kind: "vector"; value: Vec3 } | { kind: "scalar"; value: number };

export interface Solution extends Working {
  answer: Answer;
}

type Axis = "x" | "y" | "z";

const axesOf = (dim: Dimension): Axis[] => (dim === 2 ? ["x", "y"] : ["x", "y", "z"]);
const arrow = (name: string) => `\\vec{${name}}`;
const size = (name: string) => `|\\vec{${name}}|`;

// ---------------------------------------------------------------- the numbers

export function evaluate({ op, operands }: Problem): Answer {
  const values = operands.map((o) => o.value);
  const [a, b] = values;

  switch (op) {
    case "add": {
      const reference = Math.max(...values.map(magnitude));
      return { kind: "vector", value: settleVec(values.reduce(add, ZERO), reference) };
    }
    case "subtract":
      return {
        kind: "vector",
        value: settleVec(sub(a, b), Math.max(magnitude(a), magnitude(b))),
      };
    case "dot":
      return { kind: "scalar", value: settle(dot(a, b), magnitude(a) * magnitude(b)) };
    case "cross":
      return {
        kind: "vector",
        value: settleVec(cross(a, b), magnitude(a) * magnitude(b)),
      };
  }
}

// ---------------------------------------------------------------- the working

export function solve(problem: Problem, unit: AngleUnit): Solution {
  const answer = evaluate(problem);
  const given = resolveSteps(problem, unit);

  if (answer.kind === "scalar") {
    return explainDot(problem, answer, given, unit);
  }
  return problem.op === "cross"
    ? explainCross(problem, answer, given, unit)
    : explainSum(problem, answer, given, unit);
}

/** Vectors entered as magnitude and angle need resolving into components first. */
function resolveSteps({ dim, operands }: Problem, unit: AngleUnit): Step[] {
  return operands.flatMap(({ id, value, given }) => {
    if (!given || given.mag === 0) return [];
    const m = texNumber(given.mag);
    const theta = texAngle(given.theta, unit);
    const phi = texAngle(given.phi, unit);

    const lines =
      dim === 2
        ? [
            `${id}_x &= ${size(id)}\\cos\\theta_${id} = ${m}\\cos ${theta} ${texEquals(value.x)}`,
            `${id}_y &= ${size(id)}\\sin\\theta_${id} = ${m}\\sin ${theta} ${texEquals(value.y)}`,
          ]
        : [
            `${id}_x &= ${size(id)}\\sin\\phi_${id}\\cos\\theta_${id}`,
            `&= ${m}\\sin ${phi}\\cos ${theta} ${texEquals(value.x)}`,
            `${id}_y &= ${size(id)}\\sin\\phi_${id}\\sin\\theta_${id}`,
            `&= ${m}\\sin ${phi}\\sin ${theta} ${texEquals(value.y)}`,
            `${id}_z &= ${size(id)}\\cos\\phi_${id}`,
            `&= ${m}\\cos ${phi} ${texEquals(value.z)}`,
          ];

    return [
      {
        title: `Resolve ${id} into components`,
        tex: [aligned(lines)],
        note: `You gave $${arrow(id)}$ as a magnitude and direction, so split it along the axes first.`,
      },
    ];
  });
}

function explainSum(
  { dim, op, operands }: Problem,
  answer: Extract<Answer, { kind: "vector" }>,
  given: Step[],
  unit: AngleUnit,
): Solution {
  const r = answer.value;
  const sign = op === "add" ? "+" : "-";
  const [a, b] = operands;
  const steps = [...given];

  if (op === "subtract") {
    steps.push({
      title: `Reverse ${b.id}`,
      tex: [
        `-${arrow(b.id)} = ${texTuple({ x: 0 - b.value.x, y: 0 - b.value.y, z: 0 - b.value.z }, dim)}`,
      ],
      note: `Subtracting $${arrow(b.id)}$ is the same as adding an equal arrow that points the other way.`,
    });
  }

  const long = operands.length > 2;
  steps.push({
    title: op === "add" ? "Add matching components" : "Subtract matching components",
    tex: [
      aligned(
        axesOf(dim).flatMap((axis) => {
          const symbols = operands.map((o) => `${o.id}_${axis}`).join(` ${sign} `);
          const numbers = operands
            .map((o, i) => (i === 0 ? texNumber : texFactor)(o.value[axis]))
            .join(` ${sign} `);
          const result = `${numbers} ${texEquals(r[axis])}`;
          return long
            ? [`R_${axis} &= ${symbols}`, `&= ${result}`]
            : [`R_${axis} &= ${symbols} = ${result}`];
        }),
      ),
    ],
  });

  steps.push(magnitudeStep("R", r, dim));
  const direction = directionStep("R", r, dim, unit);
  if (direction) steps.push(direction);

  return {
    answer,
    headline: `${arrow("R")} = ${texTuple(r, dim)}`,
    facts: vectorFacts("R", r, dim, unit),
    reading: op === "add" ? readSum(operands, r) : readDifference(a, b, r),
    steps,
  };
}

function explainDot(
  { dim, operands: [a, b] }: Problem,
  answer: Extract<Answer, { kind: "scalar" }>,
  given: Step[],
  unit: AngleUnit,
): Solution {
  const product = `${arrow(a.id)} \\cdot ${arrow(b.id)}`;
  const ma = magnitude(a.value);
  const mb = magnitude(b.value);
  const angle = angleBetween(a.value, b.value);
  const axes = axesOf(dim);
  const products = axes.map((axis) => a.value[axis] * b.value[axis]);

  const steps: Step[] = [
    ...given,
    {
      title: "Multiply matching components, then add",
      tex: [
        aligned([
          `${product} &= ${axes.map((x) => `${a.id}_${x}${b.id}_${x}`).join(" + ")}`,
          `&= ${axes.map((x) => `(${texNumber(a.value[x])})(${texNumber(b.value[x])})`).join(" + ")}`,
          `&= ${products.map((p, i) => (i === 0 ? texNumber(p) : texFactor(p))).join(" + ")}`,
          `&${texEquals(answer.value)}`,
        ]),
      ],
      note: "The products are plain numbers, so the answer has a size and a sign but no direction.",
    },
  ];

  const facts: Fact[] = [];

  if (angle !== null) {
    const projection = answer.value / mb;
    steps.push(
      {
        title: "Find both magnitudes",
        tex: [
          aligned([
            `${size(a.id)} &= ${texRoot(a.value, dim)} ${texEquals(ma)}`,
            `${size(b.id)} &= ${texRoot(b.value, dim)} ${texEquals(mb)}`,
          ]),
        ],
      },
      {
        title: "Find the angle between them",
        tex: [
          aligned([
            `\\cos\\theta &= \\frac{${product}}{${size(a.id)}\\,${size(b.id)}}`,
            `&= \\frac{${texNumber(answer.value)}}{(${texNumber(ma)})(${texNumber(mb)})} ${texEquals(Math.cos(angle))}`,
            `\\theta &${texAngleEquals(angle, unit)}`,
          ]),
        ],
        note: `This comes from setting the component sum equal to $${size(a.id)}\\,${size(b.id)}\\cos\\theta$.`,
      },
      {
        title: `Project ${a.id} onto ${b.id}`,
        tex: [
          aligned([
            `${size(a.id)}\\cos\\theta &= \\frac{${product}}{${size(b.id)}}`,
            `&= \\frac{${texNumber(answer.value)}}{${texNumber(mb)}} ${texEquals(projection)}`,
          ]),
        ],
        note: `This is the thick line on the plot: the length of $${arrow(a.id)}$'s shadow along $${arrow(b.id)}$.`,
      },
    );
    facts.push(
      { label: "Angle between", tex: `\\theta ${texAngleEquals(angle, unit)}` },
      {
        label: `${a.id} along ${b.id}`,
        tex: `${size(a.id)}\\cos\\theta ${texEquals(projection)}`,
      },
    );
  }

  return {
    answer,
    headline: `${product} ${texEquals(answer.value)}`,
    facts,
    reading: readDot(a, b, answer.value, angle),
    steps,
  };
}

function explainCross(
  { dim, operands: [a, b] }: Problem,
  answer: Extract<Answer, { kind: "vector" }>,
  given: Step[],
  unit: AngleUnit,
): Solution {
  const r = answer.value;
  const area = magnitude(r);
  const angle = angleBetween(a.value, b.value);
  const steps = [...given];

  const minor = (out: Axis, p: Axis, q: Axis) => [
    `R_${out} &= ${a.id}_${p}${b.id}_${q} - ${a.id}_${q}${b.id}_${p}`,
    `&= (${texNumber(a.value[p])})(${texNumber(b.value[q])}) - (${texNumber(a.value[q])})(${texNumber(b.value[p])})`,
    `&${texEquals(r[out])}`,
  ];

  if (dim === 2) {
    steps.push({
      title: "Find the z component",
      tex: [aligned(minor("z", "x", "y"))],
      note: `$${arrow(a.id)}$ and $${arrow(b.id)}$ both lie flat in the xy-plane, so the only direction perpendicular to both is along z. $R_x$ and $R_y$ are zero.`,
    });
  } else {
    const row = (v: Vec3) => [v.x, v.y, v.z].map(texNumber).join(" & ");
    steps.push(
      {
        title: "Set up the determinant",
        tex: [
          `${arrow("R")} = \\begin{vmatrix} \\hat{\\imath} & \\hat{\\jmath} & \\hat{k} \\\\ ${row(a.value)} \\\\ ${row(b.value)} \\end{vmatrix}`,
        ],
        note: `Unit vectors on top, then $${arrow(a.id)}$, then $${arrow(b.id)}$. Swapping the last two rows flips the answer.`,
      },
      {
        title: "Expand it one component at a time",
        tex: [aligned([...minor("x", "y", "z"), ...minor("y", "z", "x"), ...minor("z", "x", "y")])],
      },
    );
  }

  steps.push(
    dim === 2
      ? {
          title: "Find the magnitude",
          tex: [`${size("R")} = |R_z| ${texEquals(area)}`],
        }
      : magnitudeStep("R", r, dim),
  );

  if (angle !== null) {
    const ma = magnitude(a.value);
    const mb = magnitude(b.value);
    const checks = [
      `${size(a.id)}\\,${size(b.id)}\\sin\\theta &= (${texNumber(ma)})(${texNumber(mb)})\\sin ${texAngle(angle, unit)}`,
      `&${texEquals(area)}`,
    ];
    steps.push({
      title: "Check it against the angle",
      tex: [aligned(checks)],
      note: `The angle between the two vectors is $${texAngle(angle, unit)}$. Both routes give the same magnitude.`,
    });
  }

  const facts: Fact[] = [];
  if (angle !== null) {
    facts.push(
      { label: "Magnitude", tex: `${size("R")} ${texEquals(area)}` },
      { label: "Angle between", tex: `\\theta ${texAngleEquals(angle, unit)}` },
    );
    if (dim === 3) facts.push(...directionFacts("R", r, dim, unit));
  }

  return {
    answer,
    headline:
      dim === 2
        ? `${arrow("R")} ${texEquals(r.z)}\\,\\hat{k}`
        : `${arrow("R")} = ${texTuple(r, dim)}`,
    facts,
    reading: readCross(a, b, r, dim),
    steps,
  };
}

// ---------------------------------------------------------------- shared steps

function magnitudeStep(name: string, v: Vec3, dim: Dimension): Step {
  return {
    title: "Find the magnitude",
    tex: [
      aligned([
        `${size(name)} &= \\sqrt{${axesOf(dim)
          .map((x) => `${name}_${x}^2`)
          .join(" + ")}}`,
        `&= ${texRoot(v, dim)} ${texEquals(magnitude(v))}`,
      ]),
    ],
    note:
      dim === 2
        ? "Pythagoras: the components are the two short sides, the vector is the hypotenuse."
        : "Pythagoras, used twice: once across the floor, once up to the tip.",
  };
}

function directionStep(name: string, v: Vec3, dim: Dimension, unit: AngleUnit): Step | null {
  if (isZero(v)) return null;
  const title = "Find the direction";

  if (dim === 3) {
    const angles = directionAngles(v)!;
    const symbols = ["\\alpha", "\\beta", "\\gamma"];
    const m = texNumber(magnitude(v));
    return {
      title,
      tex: [
        aligned(
          axesOf(3).flatMap((axis, i) => [
            `\\cos${symbols[i]} &= \\frac{${name}_${axis}}{${size(name)}} = \\frac{${texNumber(v[axis])}}{${m}},\\quad ${symbols[i]} ${texAngleEquals(angles[i], unit)}`,
          ]),
        ),
      ],
      note: "$\\alpha$, $\\beta$ and $\\gamma$ are the angles to the +x, +y and +z axes.",
    };
  }

  const { theta } = toPolar(v);
  const answer = `\\theta_${name} ${texAngleEquals(theta, unit)}`;

  if (v.x === 0 || v.y === 0) {
    const way =
      v.x === 0 ? (v.y > 0 ? "+y" : "−y") : v.x > 0 ? "+x" : "−x";
    return {
      title,
      tex: [answer],
      note: `One component is zero, so $${arrow(name)}$ points exactly along ${way}.`,
    };
  }

  const ratio = `\\tan^{-1}\\frac{${name}_y}{${name}_x} = \\tan^{-1}\\frac{${texNumber(v.y)}}{${texNumber(v.x)}}`;
  const raw = Math.atan(v.y / v.x);
  if (v.x > 0 && v.y > 0) {
    return { title, tex: [`\\theta_${name} = ${ratio} ${texAngleEquals(theta, unit)}`] };
  }

  const left = v.x < 0;
  const turn = left
    ? unit === "deg" ? "180^\\circ" : "\\pi"
    : unit === "deg" ? "360^\\circ" : "2\\pi";
  return {
    title,
    tex: [
      aligned([
        `${ratio} &${texAngleEquals(raw, unit)}`,
        `\\theta_${name} = ${texAngle(raw, unit)} + ${turn} &${texAngleEquals(theta, unit)}`,
      ]),
    ],
    note: left
      ? `$\\tan^{-1}$ only returns angles on the right-hand side of the plot. $${name}_x$ is negative, so $${arrow(name)}$ is on the left: add $${turn}$.`
      : `$\\tan^{-1}$ gives a negative angle here, measured clockwise. Add $${turn}$ to measure it anticlockwise from +x.`,
  };
}

// ---------------------------------------------------------------- facts

function vectorFacts(name: string, v: Vec3, dim: Dimension, unit: AngleUnit): Fact[] {
  const facts: Fact[] = [{ label: "Magnitude", tex: `${size(name)} ${texEquals(magnitude(v))}` }];
  if (isZero(v)) return facts;
  return [
    ...facts,
    ...directionFacts(name, v, dim, unit),
    { label: "Unit vector", tex: `\\hat{${name}} \\approx ${texTuple(normalize(v), dim)}` },
  ];
}

function directionFacts(name: string, v: Vec3, dim: Dimension, unit: AngleUnit): Fact[] {
  if (isZero(v)) return [];
  const { theta, phi } = toPolar(v);
  const vertical = v.x === 0 && v.y === 0;
  const facts: Fact[] = vertical
    ? []
    : [{ label: "Angle from +x", tex: `\\theta_${name} ${texAngleEquals(theta, unit)}` }];
  if (dim === 3) {
    facts.push({ label: "Angle from +z", tex: `\\phi_${name} ${texAngleEquals(phi, unit)}` });
  }
  return facts;
}

// ---------------------------------------------------------------- readings

function readSum(operands: Operand[], r: Vec3): string {
  if (isZero(r)) {
    return "The vectors cancel exactly. If these were forces on an object, it would be in equilibrium.";
  }
  const total = operands.reduce((sum, o) => sum + magnitude(o.value), 0);
  const m = magnitude(r);
  const path = `Follow ${operands
    .map((o) => `$${arrow(o.id)}$`)
    .join(", then ")}. $${arrow("R")}$ goes straight from start to finish.`;
  return total - m < 1e-9 * total
    ? `${path} They all point the same way, so the magnitudes simply add.`
    : `${path} It is shorter than the magnitudes added together, because the vectors point in different directions.`;
}

function readDifference(a: Operand, b: Operand, r: Vec3): string {
  if (isZero(r)) {
    return `$${arrow(a.id)}$ and $${arrow(b.id)}$ are the same vector, so there is no difference between them.`;
  }
  return `$${arrow("R")}$ is what you add to $${arrow(b.id)}$ to get $${arrow(a.id)}$. The dashed line from the tip of $${arrow(b.id)}$ to the tip of $${arrow(a.id)}$ is the same arrow.`;
}

function readDot(a: Operand, b: Operand, value: number, angle: number | null): string {
  if (angle === null) {
    const zero = isZero(a.value) ? a.id : b.id;
    return `$${arrow(zero)}$ is the zero vector. It has no direction, so the product is 0 and there is no angle to find.`;
  }
  if (value === 0) {
    return `Zero means the vectors are perpendicular. No part of $${arrow(a.id)}$ lies along $${arrow(b.id)}$.`;
  }
  return value > 0
    ? `Positive means the angle is less than 90°: $${arrow(a.id)}$ points partly the same way as $${arrow(b.id)}$.`
    : `Negative means the angle is more than 90°: $${arrow(a.id)}$ points partly against $${arrow(b.id)}$.`;
}

function readCross(a: Operand, b: Operand, r: Vec3, dim: Dimension): string {
  if (isZero(a.value) || isZero(b.value)) {
    const zero = isZero(a.value) ? a.id : b.id;
    return `$${arrow(zero)}$ is the zero vector, so the product is zero.`;
  }
  if (isZero(r)) {
    return `$${arrow(a.id)}$ and $${arrow(b.id)}$ are parallel. They enclose no area, so the product is the zero vector.`;
  }
  if (dim === 2) {
    return r.z > 0
      ? `Turning from $${arrow(a.id)}$ to $${arrow(b.id)}$ goes anticlockwise, so $${arrow("R")}$ points out of the page towards you. Its magnitude is the shaded area.`
      : `Turning from $${arrow(a.id)}$ to $${arrow(b.id)}$ goes clockwise, so $${arrow("R")}$ points into the page, away from you. Its magnitude is the shaded area.`;
  }
  return `$${arrow("R")}$ is perpendicular to both vectors. Curl the fingers of your right hand from $${arrow(a.id)}$ to $${arrow(b.id)}$ and your thumb points along it. Its magnitude is the shaded area.`;
}

// ---------------------------------------------------------------- tex helpers

export function texTuple(v: Vec3, dim: Dimension): string {
  return `(${axesOf(dim)
    .map((axis) => texNumber(v[axis]))
    .join(",\\; ")})`;
}

function texRoot(v: Vec3, dim: Dimension): string {
  return `\\sqrt{${axesOf(dim)
    .map((axis) => `${texFactor(v[axis])}^2`)
    .join(" + ")}}`;
}

/** One-sentence answer for screen readers, announced after Compute. */
export function describeAnswer({ dim }: Problem, answer: Answer, unit: AngleUnit): string {
  if (answer.kind === "scalar") return `Result: ${Number(answer.value.toFixed(3))}.`;
  const v = answer.value;
  const parts = (dim === 2 && v.z === 0 ? [v.x, v.y] : [v.x, v.y, v.z]).map((n) =>
    Number(n.toFixed(3)),
  );
  const direction =
    dim === 2 && v.z === 0 && !isZero(v)
      ? `, at ${formatAngle(toPolar(v).theta, unit)} from the x axis`
      : "";
  return `Result: R equals ${parts.join(", ")}, magnitude ${Number(magnitude(v).toFixed(3))}${direction}.`;
}
