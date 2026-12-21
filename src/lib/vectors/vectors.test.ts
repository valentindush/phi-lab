import katex from "katex";
import { describe, expect, it } from "vitest";
import { CONCEPTS } from "./concepts";
import { EXAMPLES, exampleFor } from "./examples";
import { formatInput, formatNumber, parseNumber, texEquals } from "@/lib/format";
import {
  add,
  angleBetween,
  cross,
  directionAngles,
  dot,
  fromPolar,
  magnitude,
  projectOnto,
  toPolar,
  toRadians,
  type Vec3,
  vec,
} from "./math";
import { OPERATIONS, type Operation, type Problem } from "./problem";
import { buildScene } from "./scene";
import { evaluate, solve } from "./solve";
import { currentProblem, initialState, isStale, type LabState, labReducer } from "./state";

const problem = (op: Operation, dim: 2 | 3, ...values: Vec3[]): Problem => ({
  op,
  dim,
  operands: values.map((value, i) => ({ id: (["A", "B", "C"] as const)[i], value, given: null })),
});

const close = (a: Vec3, b: Vec3) => {
  expect(a.x).toBeCloseTo(b.x, 9);
  expect(a.y).toBeCloseTo(b.y, 9);
  expect(a.z).toBeCloseTo(b.z, 9);
};

describe("maths", () => {
  it("round-trips between components and magnitude with angles", () => {
    for (const v of [vec(3, 4), vec(-3, 4), vec(-3, -4), vec(3, -4), vec(1, -2, 3), vec(0, 0, -5)]) {
      close(fromPolar(toPolar(v)), v);
    }
  });

  it("measures theta anticlockwise from +x in [0, 360)", () => {
    expect(toPolar(vec(0, -2)).theta).toBeCloseTo(toRadians(270), 12);
    expect(toPolar(vec(5, 0)).theta).toBe(0);
  });

  it("leaves no floating point dust on the axes", () => {
    expect(fromPolar({ mag: 5, theta: Math.PI / 2, phi: Math.PI / 2 })).toEqual(vec(0, 5, 0));
  });

  it("finds exact right, straight and zero angles", () => {
    expect(angleBetween(vec(1, 0), vec(0, 7))).toBe(Math.PI / 2);
    expect(angleBetween(vec(1, 2, 3), vec(-2, -4, -6))).toBeCloseTo(Math.PI, 12);
    expect(angleBetween(vec(0.1, 0.2, 0.3), vec(0.3, 0.6, 0.9))).toBeCloseTo(0, 12);
    expect(angleBetween(vec(0, 0), vec(1, 1))).toBeNull();
  });

  it("satisfies the direction cosine identity", () => {
    const angles = directionAngles(vec(2, -3, 6))!;
    expect(angles.reduce((sum, a) => sum + Math.cos(a) ** 2, 0)).toBeCloseTo(1, 12);
  });

  it("projects onto a line", () => {
    close(projectOnto(vec(3, 4), vec(10, 0))!, vec(3, 0));
    expect(projectOnto(vec(3, 4), vec(0, 0))).toBeNull();
  });
});

describe("evaluate", () => {
  it("matches hand-worked answers", () => {
    expect(evaluate(problem("add", 2, vec(3, 4), vec(-2, 1), vec(1, 1))).value).toEqual(vec(2, 6));
    expect(evaluate(problem("subtract", 3, vec(4, 5, 4), vec(5, 1, 2))).value).toEqual(vec(-1, 4, 2));
    expect(evaluate(problem("dot", 3, vec(1, 2, 3), vec(4, -5, 6))).value).toBe(12);
    expect(evaluate(problem("cross", 3, vec(1, 2, 3), vec(4, 5, 6))).value).toEqual(vec(-3, 6, -3));
    expect(evaluate(problem("cross", 3, vec(1, 0, 0), vec(0, 1, 0))).value).toEqual(vec(0, 0, 1));
  });

  it("gives a cross product perpendicular to both inputs with the parallelogram's area", () => {
    const [a, b] = [vec(2, -1, 4), vec(0.5, 3, -2)];
    const r = cross(a, b);
    expect(dot(r, a)).toBeCloseTo(0, 12);
    expect(dot(r, b)).toBeCloseTo(0, 12);
    expect(magnitude(r)).toBeCloseTo(magnitude(a) * magnitude(b) * Math.sin(angleBetween(a, b)!), 12);
  });

  it("returns exactly zero when forces cancel or vectors are perpendicular", () => {
    const pull = (deg: number) => fromPolar({ mag: 10, theta: toRadians(deg), phi: Math.PI / 2 });
    expect(evaluate(problem("add", 2, pull(0), pull(120), pull(240))).value).toEqual(vec(0, 0, 0));
    expect(evaluate(problem("dot", 2, pull(30), pull(120))).value).toBe(0);
  });
});

describe("working", () => {
  const awkward = [vec(0, 0), vec(3, 4), vec(-3, -4), vec(0, -2), vec(5, 0), vec(1e-7, 2e8, 3), vec(-1, 2, -3)];

  it("renders as valid LaTeX for every operation, including degenerate inputs", () => {
    for (const op of OPERATIONS) {
      for (const dim of [2, 3] as const) {
        for (const a of awkward) {
          for (const b of awkward) {
            const flat = (v: Vec3) => (dim === 2 ? vec(v.x, v.y) : v);
            for (const unit of ["deg", "rad"] as const) {
              const s = solve(problem(op, dim, flat(a), flat(b)), unit);
              const inline = [s.reading, ...s.steps.map((step) => step.note ?? "")].flatMap((text) => {
                const parts = text.split("$");
                expect(parts.length % 2).toBe(1);
                return parts.filter((_, i) => i % 2 === 1);
              });
              const all = [s.headline, ...s.facts.map((f) => f.tex), ...s.steps.flatMap((x) => x.tex), ...inline];
              for (const tex of all) {
                expect(tex).not.toMatch(/NaN|Infinity|undefined|null/);
                expect(() => katex.renderToString(tex, { throwOnError: true, strict: "error" })).not.toThrow();
              }
            }
          }
        }
      }
    }
  });

  it("resolves only the vectors given as magnitude and angle", () => {
    const work = exampleFor("dot");
    const titles = solve(currentProblem(initialState("dot", work)), "deg").steps.map((s) => s.title);
    expect(titles).toContain("Resolve A into components");
    expect(titles).not.toContain("Resolve B into components");
  });

  it("corrects the inverse tangent by quadrant", () => {
    const direction = (v: Vec3) =>
      solve(problem("add", 2, v, vec(0, 0)), "deg").steps.find((s) => s.title === "Find the direction")!;
    expect(direction(vec(1, 1)).note).toBeUndefined();
    expect(direction(vec(-1, 1)).tex[0]).toContain("180^\\circ &= 135^\\circ");
    expect(direction(vec(-1, -1)).tex[0]).toContain("180^\\circ &= 225^\\circ");
    expect(direction(vec(1, -1)).tex[0]).toContain("360^\\circ &= 315^\\circ");
  });

  it("has valid LaTeX in every concept note", () => {
    for (const concept of Object.values(CONCEPTS)) {
      const inline = [concept.idea, ...concept.rules].flatMap((t) => t.split("$").filter((_, i) => i % 2));
      for (const tex of [...concept.formulas[2], ...concept.formulas[3], ...inline]) {
        expect(() => katex.renderToString(tex, { throwOnError: true, strict: "error" })).not.toThrow();
      }
    }
  });
});

describe("scene", () => {
  it("ends the tip-to-tail chain at the result", () => {
    const p = problem("add", 2, vec(1, 2), vec(3, -1), vec(-2, 4));
    const { ghosts, result } = buildScene(p, "tip-to-tail");
    const last = ghosts.at(-1)!;
    close(add(last.from, last.value), result!);
  });

  it("drops the projection at a right angle", () => {
    const [a, b] = [vec(2, 3, 1), vec(4, -1, 2)];
    const { projection } = buildScene(problem("dot", 3, a, b), "tip-to-tail");
    const drop = vec(a.x - projection!.foot.x, a.y - projection!.foot.y, a.z - projection!.foot.z);
    expect(dot(drop, b)).toBeCloseTo(0, 12);
  });
});

describe("state", () => {
  const start = (): LabState => initialState("add", exampleFor("add"));

  it("keeps components and polar values in step", () => {
    let s = labReducer(start(), { type: "set-polar", id: "A", part: "mag", value: 10 });
    s = labReducer(s, { type: "set-polar", id: "A", part: "theta", value: toRadians(30) });
    expect(s.vectors[0].value.y).toBeCloseTo(5, 12);
    s = labReducer(s, { type: "set-component", id: "A", part: "x", value: 0 });
    expect(s.vectors[0].typed).toBeNull();
  });

  it("remembers the angle when the magnitude passes through zero", () => {
    let s = labReducer(start(), { type: "set-polar", id: "A", part: "theta", value: toRadians(60) });
    s = labReducer(s, { type: "set-polar", id: "A", part: "mag", value: 0 });
    s = labReducer(s, { type: "set-polar", id: "A", part: "mag", value: 2 });
    expect(s.vectors[0].value.x).toBeCloseTo(1, 12);
  });

  it("keeps z when switching to 2D and back", () => {
    let s = labReducer(start(), { type: "set-dimension", dim: 3 });
    s = labReducer(s, { type: "set-component", id: "A", part: "z", value: 7 });
    s = labReducer(s, { type: "set-dimension", dim: 2 });
    expect(currentProblem(s).operands[0].value.z).toBe(0);
    s = labReducer(s, { type: "set-polar", id: "A", part: "theta", value: 0 });
    s = labReducer(s, { type: "set-dimension", dim: 3 });
    expect(currentProblem(s).operands[0].value.z).toBe(7);
  });

  it("goes stale on edit, unless results are live", () => {
    const solved = labReducer(start(), { type: "compute" });
    const edit = { type: "set-component", id: "A", part: "x", value: 9 } as const;
    expect(isStale(solved)).toBe(false);
    expect(isStale(labReducer(solved, edit))).toBe(true);
    const live = labReducer(solved, { type: "set-live", live: true });
    expect(isStale(labReducer(live, edit))).toBe(false);
  });

  it("repairs the operand pair when a vector is removed", () => {
    let s = labReducer(start(), { type: "add-vector" });
    s = labReducer(s, { type: "set-pair", side: 1, id: "C" });
    s = labReducer(s, { type: "remove-vector", id: "C" });
    expect(s.pair).toEqual(["A", "B"]);
    expect(labReducer(s, { type: "remove-vector", id: "B" })).toBe(s);
  });

  it("offers an example for every operation in both dimensions", () => {
    for (const op of OPERATIONS) {
      for (const dim of [2, 3] as const) expect(exampleFor(op, dim)).toBeDefined();
    }
    expect(new Set(EXAMPLES.map((e) => e.id)).size).toBe(EXAMPLES.length);
  });
});

describe("numbers", () => {
  it("parses what people type and rejects the rest", () => {
    expect(parseNumber("2,5")).toBe(2.5);
    expect(parseNumber("−3")).toBe(-3);
    expect(parseNumber(".5")).toBe(0.5);
    expect(parseNumber("1e3")).toBe(1000);
    for (const bad of ["", "-", "1.2.3", "abc", "1e", "1e999"]) expect(parseNumber(bad)).toBeNull();
  });

  it("marks rounded values as approximate", () => {
    expect(texEquals(5)).toBe("= 5");
    expect(texEquals(Math.sqrt(2))).toBe("\\approx 1.414");
    expect(formatNumber(-0.5)).toBe("−0.5");
    expect(parseNumber(formatInput(-1234.5678))).toBe(-1234.5678);
    expect(parseNumber(formatInput(12345678.9))).toBe(12345678.9);
    expect(formatInput(12345678.9, 2)).toBe("1.23e7");
    expect(formatInput(2e6, 2)).toBe("2e6");
    expect(formatInput(0.0005, 2)).toBe("5e-4");
  });
});
