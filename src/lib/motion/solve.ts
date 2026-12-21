import type { AngleUnit } from "@/lib/format";
import { solveCircle } from "./circle";
import { solveLinear } from "./linear";
import type { MotionProblem } from "./problem";
import { solveProjectile } from "./projectile";
import type { MotionSolution } from "./solution";

export function solveMotion(problem: MotionProblem, unit: AngleUnit): MotionSolution {
  switch (problem.mode) {
    case "line":
    case "fall":
      return solveLinear(problem);
    case "projectile":
      return solveProjectile(problem, unit);
    case "circle":
      return solveCircle(problem, unit);
  }
}
