import type { Amount, AmountUnit, MassQuestion, Mode, SampleUnit } from "./problem";

/**
 * Ready-made situations. Stories set the scene without quoting numbers, so they stay true when
 * the values are edited.
 */
interface Base {
  id: string;
  name: string;
  story: string;
}

export type ReactionExample = Base &
  (
    | { mode: "mass"; formula: string; question: MassQuestion; sample?: { value: number; unit: SampleUnit } }
    | { mode: "balance"; equation: string }
    | { mode: "amounts"; equation: string; question: "react"; given: Record<string, Amount> }
    | { mode: "amounts"; equation: string; question: "make"; target: { key: string; value: number; unit: AmountUnit } }
  );

export const EXAMPLES: ReactionExample[] = [
  // ---------------------------------------------------------------- molar mass
  {
    id: "water-glass",
    name: "A glass of water",
    story: "How many molecules of water are in a glass? Weigh it, then count in moles.",
    mode: "mass",
    formula: "H2O",
    question: "sample",
    sample: { value: 250, unit: "g" },
  },
  {
    id: "sulfuric",
    name: "Sulfuric acid",
    story: "Made in larger amounts than almost any other chemical, for fertilisers and car batteries.",
    mode: "mass",
    formula: "H2SO4",
    question: "molar",
  },
  {
    id: "limewater",
    name: "Limewater",
    story: "Calcium hydroxide, which turns cloudy with carbon dioxide. The number after the bracket counts the whole OH group.",
    mode: "mass",
    formula: "Ca(OH)2",
    question: "molar",
  },
  {
    id: "copper-sulfate",
    name: "Blue copper sulfate",
    story: "The blue crystals hold water molecules inside them. Heating drives the water off and leaves a white powder.",
    mode: "mass",
    formula: "CuSO4·5H2O",
    question: "molar",
  },
  {
    id: "glucose",
    name: "A spoonful of glucose",
    story: "The sugar plants make by photosynthesis, and the fuel your cells burn.",
    mode: "mass",
    formula: "C6H12O6",
    question: "sample",
    sample: { value: 5, unit: "g" },
  },
  {
    id: "aspirin",
    name: "An aspirin tablet",
    story: "A tablet holds a few hundred milligrams of aspirin. That is still an enormous number of molecules.",
    mode: "mass",
    formula: "C9H8O4",
    question: "sample",
    sample: { value: 0.3, unit: "g" },
  },

  // ---------------------------------------------------------------- balancing
  {
    id: "hydrogen",
    name: "Burning hydrogen",
    story: "Hydrogen and oxygen make water, the reaction inside a fuel cell. Try your own numbers in front first.",
    mode: "balance",
    equation: "H2 + O2 -> H2O",
  },
  {
    id: "methane",
    name: "A gas flame",
    story: "Natural gas burning on a hob gives carbon dioxide and water.",
    mode: "balance",
    equation: "CH4 + O2 -> CO2 + H2O",
  },
  {
    id: "rust",
    name: "Rusting iron",
    story: "Iron slowly combining with oxygen from the air.",
    mode: "balance",
    equation: "Fe + O2 -> Fe2O3",
  },
  {
    id: "photosynthesis",
    name: "Photosynthesis",
    story: "Plants build glucose from carbon dioxide and water, and give off oxygen.",
    mode: "balance",
    equation: "CO2 + H2O -> C6H12O6 + O2",
  },
  {
    id: "octane",
    name: "Petrol in an engine",
    story: "Octane burning in air. The numbers come out larger than you might guess.",
    mode: "balance",
    equation: "C8H18 + O2 -> CO2 + H2O",
  },
  {
    id: "neutralisation",
    name: "Acid meets alkali",
    story: "Sulfuric acid neutralised by sodium hydroxide, making a salt and water.",
    mode: "balance",
    equation: "H2SO4 + NaOH -> Na2SO4 + H2O",
  },
  {
    id: "silver-tree",
    name: "A silver tree",
    story: "A copper wire in silver nitrate solution grows silver crystals. With ions, the charge has to balance too.",
    mode: "balance",
    equation: "Cu + Ag^+ -> Cu^2+ + Ag",
  },

  // ---------------------------------------------------------------- reacting amounts
  {
    id: "haber",
    name: "Making ammonia",
    story: "Nitrogen and hydrogen combine to make ammonia for fertiliser. One of them runs out first.",
    mode: "amounts",
    equation: "N2 + 3H2 -> 2NH3",
    question: "react",
    given: { N2: { value: 28, unit: "g" }, H2: { value: 10, unit: "g" } },
  },
  {
    id: "hydrogen-balloon",
    name: "A hydrogen balloon",
    story: "Hydrogen and oxygen in a balloon, then a spark. Which gas is left over afterwards?",
    mode: "amounts",
    equation: "2H2 + O2 -> 2H2O",
    question: "react",
    given: { H2: { value: 4, unit: "g" }, O2: { value: 40, unit: "g" } },
  },
  {
    id: "thermite",
    name: "Thermite",
    story: "Aluminium takes the oxygen from iron oxide, hot enough to leave molten iron. It is used to weld railway lines.",
    mode: "amounts",
    equation: "2Al + Fe2O3 -> Al2O3 + 2Fe",
    question: "react",
    given: { Al: { value: 27, unit: "g" }, Fe2O3: { value: 100, unit: "g" } },
  },
  {
    id: "burner",
    name: "A gas burner",
    story: "Methane burning with plenty of air, so the oxygen never runs out.",
    mode: "amounts",
    equation: "CH4 + 2O2 -> CO2 + 2H2O",
    question: "react",
    given: { CH4: { value: 16, unit: "g" } },
  },
  {
    id: "quicklime",
    name: "A lime kiln",
    story: "Heating limestone drives off carbon dioxide and leaves quicklime, for cement and mortar.",
    mode: "amounts",
    equation: "CaCO3 -> CaO + CO2",
    question: "make",
    target: { key: "CaO", value: 1, unit: "kg" },
  },
];

const FIRST: Record<Mode, string> = { mass: "water-glass", balance: "hydrogen", amounts: "haber" };

export const exampleFor = (mode: Mode) => EXAMPLES.find((e) => e.id === FIRST[mode])!;
