import { type AmountsSolution, solveAmounts } from "./amounts";
import { type BalanceSolution, solveBalance } from "./balance";
import { type MassSolution, solveMass } from "./mass";
import type { ReactionProblem } from "./problem";

export type ReactionSolution = MassSolution | BalanceSolution | AmountsSolution;

export function solveReaction(problem: ReactionProblem): ReactionSolution {
  switch (problem.mode) {
    case "mass":
      return solveMass(problem);
    case "balance":
      return solveBalance(problem);
    case "amounts":
      return solveAmounts(problem);
  }
}
