import type { Concept } from "@/lib/working";
import type { Mode } from "./problem";

/** Prose may contain $inline$ maths. */
export const CONCEPTS: Record<Mode, Concept> = {
  mass: {
    title: "The mole: counting particles by weighing them",
    idea: "Atoms are far too small to count one at a time, so chemists count them in moles. A mole is $6.022 \\times 10^{23}$ particles, chosen so that a mole of any substance weighs its formula mass in grams.",
    formulas: [
      "M = \\textstyle\\sum (\\text{count} \\times A_r)",
      "n = \\dfrac{m}{M}",
      "N = n N_A",
      "\\%\\,\\text{element} = \\dfrac{\\text{count} \\times A_r}{M} \\times 100\\%",
    ],
    rules: [
      "A small number counts the atom just before it. A number after a bracket counts everything inside.",
      "A dot, as in $\\mathrm{CuSO_4 \\cdot 5H_2O}$, adds whole units: here five water molecules for each $\\mathrm{CuSO_4}$.",
      "Atomic masses are not whole numbers because they average over each element’s isotopes.",
      "For ionic substances such as $\\mathrm{NaCl}$ the particles are formula units, not molecules.",
    ],
    uses: "Weighing out chemicals for a reaction, medicine doses, reading food labels, and every other calculation in chemistry.",
  },
  balance: {
    title: "Balancing: atoms are rearranged, never made or lost",
    idea: "A reaction breaks bonds and makes new ones, but every atom that goes in comes out. Balancing finds the numbers in front of each substance that make each element’s count the same on both sides.",
    formulas: [
      "\\text{atoms of each element:}\\;\\text{left} = \\text{right}",
      "\\text{total charge:}\\;\\text{left} = \\text{right}",
    ],
    rules: [
      "Change only the numbers in front. Changing a small number inside a formula makes a different substance: $\\mathrm{H_2O_2}$ is not water.",
      "Use the smallest whole numbers. A number of 1 is left unwritten.",
      "The number of molecules can change, but the number of atoms of each element can’t.",
      "Read in moles, the numbers give the ratio in which substances react and form.",
    ],
    uses: "Every chemical equation in a textbook, working out fuel and air for an engine, and the reacting amounts calculation next door.",
  },
  amounts: {
    title: "Reacting amounts: the equation is a recipe in moles",
    idea: "A balanced equation says how many moles of each substance react together. Turn what you have into moles, use the ratio, and turn the answer back into grams. When one reactant runs out first, it limits how much can form.",
    formulas: [
      "n = \\dfrac{m}{M}",
      "\\dfrac{n_A}{a} = \\dfrac{n_B}{b} \\quad \\text{for } a\\,\\mathrm{A} + b\\,\\mathrm{B} \\longrightarrow \\dots",
      "\\text{limiting reactant: smallest } \\dfrac{n}{\\text{coefficient}}",
      "m = nM",
    ],
    rules: [
      "Always work in moles. Grams don’t react in the equation’s ratio; moles do.",
      "Divide each reactant’s moles by its number in the equation. The smallest result runs out first.",
      "A reactant in excess has more than enough. Some of it is always left over.",
      "The mass of what reacts equals the mass of what forms.",
    ],
    uses: "Scaling a reaction up in a factory, working out yields in the lab, mixing fuel and oxidiser, and baking.",
  },
};
