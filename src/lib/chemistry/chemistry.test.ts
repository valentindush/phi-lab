import katex from "katex";
import { describe, expect, it } from "vitest";
import { solveAmounts } from "./amounts";
import { balance, solveBalance } from "./balance";
import { CONCEPTS } from "./concepts";
import { parseEquation } from "./equation";
import { EXAMPLES } from "./examples";
import { parseFormula } from "./formula";
import { molarMass, solveMass } from "./mass";
import { MODES, type ReactionProblem } from "./problem";
import { solveReaction } from "./solve";
import { currentProblem, initialState, reactionsReducer } from "./state";

const formula = (text: string) => {
  const result = parseFormula(text);
  if (!result.ok) throw new Error(result.error);
  return result.formula;
};
const mass = (text: string) => molarMass(formula(text)).total;
const coefficients = (text: string) => {
  const parsed = parseEquation(text);
  if (!parsed.ok) throw new Error(parsed.error);
  return balance(parsed.equation);
};

describe("formulas", () => {
  it("counts atoms through brackets and hydrates", () => {
    expect(formula("Ca(OH)2").atoms).toEqual([
      ["Ca", 1],
      ["O", 2],
      ["H", 2],
    ]);
    expect(formula("[Cu(NH3)4]SO4").atoms).toEqual([
      ["Cu", 1],
      ["N", 4],
      ["H", 12],
      ["S", 1],
      ["O", 4],
    ]);
    const hydrate = formula("CuSO4.5H2O");
    expect(hydrate.key).toBe("CuSO4·5H2O");
    expect(hydrate.parts.map((p) => p.multiplier)).toEqual([1, 5]);
    expect(hydrate.atoms).toContainEqual(["O", 9]);
  });

  it("reads charges, states and Unicode", () => {
    expect(formula("SO4^2-").charge).toBe(-2);
    expect(formula("Fe³⁺").charge).toBe(3);
    expect(formula("Na^+").charge).toBe(1);
    expect(formula("H₂O").key).toBe("H2O");
    expect(formula("NaCl(aq)").state).toBe("aq");
    expect(formula("e^-").electron).toBe(true);
  });

  it("explains what it can't read", () => {
    const error = (text: string) => {
      const r = parseFormula(text);
      return r.ok ? null : r.error;
    };
    expect(error("h2o")).toMatch(/capital/);
    expect(error("Xy2")).toMatch(/no element Xy/);
    expect(error("Ca(OH2")).toMatch(/never closes/);
    expect(error("Na+")).toMatch(/after \^/);
    expect(error("2H2O")).toMatch(/number in front/);
    expect(error("H0")).toMatch(/0/);
  });

  it("adds up molar masses", () => {
    expect(mass("H2O")).toBeCloseTo(18.015, 3);
    expect(mass("NaCl")).toBeCloseTo(58.44, 3);
    expect(mass("C6H12O6")).toBeCloseTo(180.156, 3);
    expect(mass("CuSO4·5H2O")).toBeCloseTo(249.677, 3);
    expect(mass("Ca(OH)2")).toBeCloseTo(74.092, 3);
    expect(mass("[Cu(NH3)4]SO4")).toBeCloseTo(227.726, 3);
  });

  it("converts a sample", () => {
    const s = solveMass({ mode: "mass", formula: "H2O", question: "sample", sample: { value: 18.015, unit: "g" } });
    expect(s.sample!.moles).toBeCloseTo(1, 9);
    expect(s.sample!.particles).toBeCloseTo(6.02214076e23, -18);
    expect(s.sample!.atoms).toBeCloseTo(3 * 6.02214076e23, -18);
    const back = solveMass({ mode: "mass", formula: "H2O", question: "sample", sample: { value: 6.02214076e23, unit: "particles" } });
    expect(back.sample!.grams).toBeCloseTo(18.015, 6);
  });

  it("gives the composition", () => {
    const { parts } = molarMass(formula("H2SO4"));
    expect(parts.reduce((s, p) => s + p.share, 0)).toBeCloseTo(1, 12);
    expect(parts.find((p) => p.symbol === "O")!.share).toBeCloseTo(0.6525, 4);
  });
});

describe("balancing", () => {
  it.each([
    ["H2 + O2 -> H2O", [2, 1, 2]],
    ["CH4 + O2 -> CO2 + H2O", [1, 2, 1, 2]],
    ["Fe + O2 -> Fe2O3", [4, 3, 2]],
    ["C8H18 + O2 -> CO2 + H2O", [2, 25, 16, 18]],
    ["CO2 + H2O -> C6H12O6 + O2", [6, 6, 1, 6]],
    ["Al + Fe2O3 -> Al2O3 + Fe", [2, 1, 1, 2]],
    ["KMnO4 + HCl -> KCl + MnCl2 + H2O + Cl2", [2, 16, 2, 2, 8, 5]],
    ["Cu + Ag^+ -> Cu^2+ + Ag", [1, 2, 1, 2]],
    ["Fe^3+ + e^- → Fe^2+", [1, 1, 1]],
    ["Na⁺ + Cl⁻ = NaCl", [1, 1, 1]],
  ])("%s", (text, expected) => {
    const result = coefficients(text);
    expect(result.status).toBe("balanced");
    expect(result.coefficients).toEqual(expected);
  });

  it("ignores coefficients typed in front, but notices them", () => {
    expect(coefficients("2H2 + O2 -> 2H2O").coefficients).toEqual([2, 1, 2]);
    expect(solveBalance({ mode: "balance", equation: "2H2 + O2 -> 2H2O" }).reading).toMatch(/already right/);
    expect(solveBalance({ mode: "balance", equation: "4H2 + 2O2 -> 4H2O" }).reading).toMatch(/factor of 2/);
    expect(solveBalance({ mode: "balance", equation: "H2 + O2 -> 2H2O" }).reading).toMatch(/H came to 2 on the left and 4/);
  });

  it("explains equations that can't balance", () => {
    expect(coefficients("H2 + O2 -> NaCl").status).toBe("none");
    expect(solveBalance({ mode: "balance", equation: "H2 + O2 -> NaCl" }).reading).toMatch(/only on the left/);
    expect(coefficients("H2 + O2 -> H2O + H2O2").status).toBe("many");
    expect(coefficients("H2 + O2 + N2 -> H2O").status).toBe("unused");
    expect(coefficients("H2 -> H2O + O2").status).toBe("wrong-side");
    expect(solveBalance({ mode: "balance", equation: "H2 -> H2O + O2" }).reading).toMatch(/O_\{2\}.*other side/);
  });

  it("reads equations", () => {
    const bad = (text: string) => {
      const r = parseEquation(text);
      return r.ok ? null : r.error;
    };
    expect(bad("H2 + O2")).toMatch(/arrow/);
    expect(bad("H2 + -> H2O")).toMatch(/\+ with nothing/);
    expect(bad("H2 + H2 -> H4")).toMatch(/twice/);
    expect(bad("-> H2O")).toMatch(/before the arrow/);
  });
});

describe("reacting amounts", () => {
  it("finds the limiting reactant and what is left", () => {
    const s = solveAmounts({
      mode: "amounts",
      equation: "N2 + 3H2 -> 2NH3",
      question: "react",
      given: [
        { key: "N2", value: 28, unit: "g" },
        { key: "H2", value: 10, unit: "g" },
      ],
      target: null,
    });
    expect(s.impossible).toBeFalsy();
    expect(s.species[s.limiting!].term.formula.key).toBe("N2");
    const [n2, h2, nh3] = s.species;
    expect(nh3.change * nh3.molar).toBeCloseTo(34.045, 2);
    expect(h2.end! * h2.molar).toBeCloseTo(3.955, 2);
    expect(n2.end).toBeCloseTo(0, 12);
  });

  it("treats unmeasured reactants as in excess", () => {
    const s = solveAmounts({
      mode: "amounts",
      equation: "CH4 + 2O2 -> CO2 + 2H2O",
      question: "react",
      given: [{ key: "CH4", value: 16, unit: "g" }],
      target: null,
    });
    const [, o2, co2] = s.species;
    expect(o2.start).toBeNull();
    expect(co2.change * co2.molar).toBeCloseTo((16 / 16.043) * 44.009, 6);
  });

  it("works backwards from a target", () => {
    const s = solveAmounts({
      mode: "amounts",
      equation: "CaCO3 -> CaO + CO2",
      question: "make",
      given: [],
      target: { key: "CaO", value: 1, unit: "kg" },
    });
    expect(s.massUnit).toBe("kg");
    expect((s.species[0].change * s.species[0].molar) / 1000).toBeCloseTo(1.7848, 3);
  });

  it("balances an unbalanced equation first", () => {
    const s = solveAmounts({
      mode: "amounts",
      equation: "H2 + O2 -> H2O",
      question: "react",
      given: [{ key: "H2", value: 4, unit: "g" }],
      target: null,
    });
    expect(s.coefficients).toEqual([2, 1, 2]);
  });

  it("refuses what it can't do", () => {
    const base = { mode: "amounts" as const, question: "react" as const, target: null };
    expect(solveAmounts({ ...base, equation: "N2 + H2 -> NH3", given: [] }).impossible).toBe(true);
    expect(solveAmounts({ ...base, equation: "H2 -> H2O + O2", given: [{ key: "H2", value: 1, unit: "g" }] }).impossible).toBe(true);
    expect(solveAmounts({ ...base, equation: "N2 + H2 -> NH3", given: [{ key: "N2", value: 0, unit: "g" }] }).impossible).toBe(true);
  });
});

describe("working", () => {
  const texOf = (problem: ReactionProblem) => {
    const s = solveReaction(problem);
    const inline = (prose: string) => prose.split("$").filter((_, i) => i % 2 === 1);
    return [
      s.headline,
      ...s.facts.map((f) => f.tex),
      ...s.steps.flatMap((step) => [...step.tex, ...inline(step.note ?? "")]),
      ...inline(s.reading),
    ].filter(Boolean);
  };

  it("typesets every example in strict KaTeX", () => {
    for (const example of EXAMPLES) {
      const state = reactionsReducer(initialState(example.mode), { type: "load", exampleId: example.id });
      const problem = currentProblem(state);
      const s = solveReaction(problem);
      expect(s.impossible, example.id).toBeFalsy();
      for (const tex of texOf(problem)) {
        expect(() => katex.renderToString(tex, { throwOnError: true, strict: "error" }), `${example.id}: ${tex}`).not.toThrow();
      }
    }
  });

  it("typesets refusals and the concepts", () => {
    const refusals: ReactionProblem[] = [
      { mode: "mass", formula: "h2o", question: "molar", sample: null },
      { mode: "balance", equation: "H2 + O2 -> H2O + H2O2" },
      { mode: "balance", equation: "H2 + O2 + N2 -> H2O" },
      { mode: "balance", equation: "Cu -> Cu^2+" },
      { mode: "amounts", equation: "N2 + 3H2 -> 2NH3", question: "react", given: [], target: null },
    ];
    for (const problem of refusals) {
      expect(solveReaction(problem).impossible).toBe(true);
      for (const tex of texOf(problem)) {
        expect(() => katex.renderToString(tex, { throwOnError: true, strict: "error" }), tex).not.toThrow();
      }
    }
    for (const mode of MODES) {
      const { formulas, idea, rules } = CONCEPTS[mode];
      const inline = [idea, ...rules].flatMap((p) => p.split("$").filter((_, i) => i % 2 === 1));
      for (const tex of [...formulas, ...inline]) {
        expect(() => katex.renderToString(tex, { throwOnError: true, strict: "error" }), tex).not.toThrow();
      }
    }
  });
});

describe("state", () => {
  it("converts a sample when the unit changes", () => {
    let state = reactionsReducer(initialState("mass"), { type: "set-formula", text: "H2O" });
    state = reactionsReducer(state, { type: "set-mass-question", question: "sample" });
    state = reactionsReducer(state, { type: "set-sample", value: 36.03 });
    state = reactionsReducer(state, { type: "set-sample-unit", unit: "mol" });
    expect(state.mass.value).toBeCloseTo(2, 6);
  });

  it("keeps amounts by formula while the equation changes", () => {
    let state = initialState("amounts");
    state = reactionsReducer(state, { type: "set-supply-unit", key: "H2", unit: "mol" });
    expect(state.amounts.supplies.H2.value).toBeCloseTo(10 / 2.016, 3);
    state = reactionsReducer(state, { type: "set-equation", text: "H2 + Cl2 -> HCl" });
    const problem = currentProblem(state);
    expect(problem.mode === "amounts" && problem.given.map((g) => g.key)).toEqual(["H2"]);
  });

  it("goes stale on an edit and follows edits when live", () => {
    let state = reactionsReducer(initialState("balance"), { type: "compute" });
    state = reactionsReducer(state, { type: "set-equation", text: "CH4 + O2 -> CO2 + H2O" });
    expect(state.solved && state.solved.mode === "balance" && state.solved.equation).toBe("H2 + O2 -> H2O");
    state = reactionsReducer(state, { type: "set-live", live: true });
    state = reactionsReducer(state, { type: "set-equation", text: "Fe + O2 -> Fe2O3" });
    expect(state.solved && state.solved.mode === "balance" && state.solved.equation).toBe("Fe + O2 -> Fe2O3");
  });
});
