import { add, angleBetween, negate, projectOnto, type Vec3, ZERO } from "./math";
import type { Problem, VectorId } from "./problem";
import { evaluate } from "./solve";

/** A copy of a vector drawn away from the origin to show how the answer is built. */
export interface Ghost {
  id: VectorId;
  tex: string;
  from: Vec3;
  value: Vec3;
}

export type SumMethod = "tip-to-tail" | "parallelogram";

/**
 * The geometry that explains an answer, independent of how it is drawn.
 * The 2D and 3D plots both render this.
 */
export interface Scene {
  ghosts: Ghost[];
  /** Drawn from the origin. Null for the dot product, which is not a vector. */
  result: Vec3 | null;
  /** Dashed line joining two tips. */
  closing: [Vec3, Vec3] | null;
  /** Shaded area spanned by two vectors. */
  area: [Vec3, Vec3] | null;
  /** Shadow of one vector on another. */
  projection: { of: VectorId; onto: VectorId; tip: Vec3; foot: Vec3 } | null;
  /** The pair whose enclosed angle matters for this operation. */
  between: { from: Vec3; to: Vec3; angle: number } | null;
}

export function buildScene(problem: Problem, method: SumMethod): Scene {
  const { op, operands } = problem;
  const [a, b] = operands;
  const answer = evaluate(problem);
  const scene: Scene = {
    ghosts: [],
    result: answer.kind === "vector" ? answer.value : null,
    closing: null,
    area: null,
    projection: null,
    between: null,
  };

  if (op === "add") {
    let tip = a.value;
    for (const { id, value } of operands.slice(1)) {
      scene.ghosts.push({ id, tex: `\\vec{${id}}`, from: tip, value });
      tip = add(tip, value);
    }
    if (method === "parallelogram" && operands.length === 2) {
      scene.ghosts.push({ id: a.id, tex: `\\vec{${a.id}}`, from: b.value, value: a.value });
    }
    return scene;
  }

  if (op === "subtract") {
    scene.ghosts.push({
      id: b.id,
      tex: `-\\vec{${b.id}}`,
      from: a.value,
      value: negate(b.value),
    });
    scene.closing = [b.value, a.value];
    return scene;
  }

  const angle = angleBetween(a.value, b.value);
  if (angle !== null) scene.between = { from: a.value, to: b.value, angle };

  if (op === "dot") {
    const foot = projectOnto(a.value, b.value);
    if (foot) scene.projection = { of: a.id, onto: b.id, tip: a.value, foot };
  } else {
    scene.area = [a.value, b.value];
  }
  return scene;
}

/** Every point the plot has to fit on screen. */
export function scenePoints(vectors: Vec3[], scene: Scene | null): Vec3[] {
  const points = [ZERO, ...vectors];
  if (scene) {
    for (const ghost of scene.ghosts) points.push(ghost.from, add(ghost.from, ghost.value));
    if (scene.result) points.push(scene.result);
    if (scene.area) points.push(add(...scene.area));
    if (scene.projection) points.push(scene.projection.foot);
  }
  return points;
}
