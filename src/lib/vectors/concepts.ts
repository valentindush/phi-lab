import type { Dimension } from "./math";
import type { Operation } from "./problem";

/** Prose may contain $inline$ maths. */
export interface Concept {
  idea: string;
  formulas: Record<Dimension, string[]>;
  rules: string[];
  uses: string;
}

export const CONCEPTS: Record<Operation, Concept> = {
  add: {
    idea: "Put the tail of the second arrow on the tip of the first. The sum is the single arrow that gets you from the start to the end.",
    formulas: {
      2: [
        "\\vec{A}+\\vec{B} = (A_x+B_x,\\; A_y+B_y)",
        "|\\vec{R}| = \\sqrt{|\\vec{A}|^2+|\\vec{B}|^2+2|\\vec{A}||\\vec{B}|\\cos\\theta}",
      ],
      3: [
        "\\vec{A}+\\vec{B} = (A_x+B_x,\\; A_y+B_y,\\; A_z+B_z)",
        "|\\vec{R}| = \\sqrt{|\\vec{A}|^2+|\\vec{B}|^2+2|\\vec{A}||\\vec{B}|\\cos\\theta}",
      ],
    },
    rules: [
      "Order makes no difference: $\\vec{A}+\\vec{B}=\\vec{B}+\\vec{A}$.",
      "Only add vectors of the same kind. A force plus a velocity means nothing.",
    ],
    uses: "Net force on an object, total displacement over a trip, a boat's velocity in a current.",
  },
  subtract: {
    idea: "Reverse the second arrow, then add. The difference points from the tip of $\\vec{B}$ to the tip of $\\vec{A}$.",
    formulas: {
      2: [
        "\\vec{A}-\\vec{B} = \\vec{A}+(-\\vec{B})",
        "\\vec{A}-\\vec{B} = (A_x-B_x,\\; A_y-B_y)",
      ],
      3: [
        "\\vec{A}-\\vec{B} = \\vec{A}+(-\\vec{B})",
        "\\vec{A}-\\vec{B} = (A_x-B_x,\\; A_y-B_y,\\; A_z-B_z)",
      ],
    },
    rules: [
      "Order matters: $\\vec{B}-\\vec{A}$ has the same magnitude but points the opposite way.",
      "A vector minus itself is the zero vector.",
    ],
    uses: "Change in velocity, relative velocity, displacement between two positions.",
  },
  dot: {
    idea: "Multiply how much of $\\vec{A}$ lies along $\\vec{B}$ by the length of $\\vec{B}$. The answer is a number, not an arrow.",
    formulas: {
      2: [
        "\\vec{A}\\cdot\\vec{B} = |\\vec{A}||\\vec{B}|\\cos\\theta",
        "\\vec{A}\\cdot\\vec{B} = A_xB_x+A_yB_y",
      ],
      3: [
        "\\vec{A}\\cdot\\vec{B} = |\\vec{A}||\\vec{B}|\\cos\\theta",
        "\\vec{A}\\cdot\\vec{B} = A_xB_x+A_yB_y+A_zB_z",
      ],
    },
    rules: [
      "Order makes no difference: $\\vec{A}\\cdot\\vec{B}=\\vec{B}\\cdot\\vec{A}$.",
      "Perpendicular vectors give 0, because $\\cos 90^\\circ = 0$.",
      "A vector dotted with itself gives its magnitude squared.",
    ],
    uses: "Work done by a force, power, magnetic flux, finding an angle between two directions.",
  },
  cross: {
    idea: "The result is perpendicular to both vectors, and its magnitude is the area of the parallelogram they make.",
    formulas: {
      2: [
        "|\\vec{A}\\times\\vec{B}| = |\\vec{A}||\\vec{B}|\\sin\\theta",
        "\\vec{A}\\times\\vec{B} = (A_xB_y-A_yB_x)\\,\\hat{k}",
      ],
      3: [
        "|\\vec{A}\\times\\vec{B}| = |\\vec{A}||\\vec{B}|\\sin\\theta",
        "\\vec{A}\\times\\vec{B} = \\begin{vmatrix} \\hat{\\imath} & \\hat{\\jmath} & \\hat{k} \\\\ A_x & A_y & A_z \\\\ B_x & B_y & B_z \\end{vmatrix}",
      ],
    },
    rules: [
      "Order matters: $\\vec{B}\\times\\vec{A} = -(\\vec{A}\\times\\vec{B})$.",
      "Parallel vectors give zero, because $\\sin 0^\\circ = 0$.",
      "Use your right hand for the direction: fingers curl from $\\vec{A}$ to $\\vec{B}$, thumb gives the result.",
    ],
    uses: "Torque, angular momentum, the force on a charge moving through a magnetic field.",
  },
};
