import type { Dimension, Polar, Vec3 } from "./math";

export const VECTOR_IDS = ["A", "B", "C", "D", "E"] as const;
export type VectorId = (typeof VECTOR_IDS)[number];

export const OPERATIONS = ["add", "subtract", "dot", "cross"] as const;
export type Operation = (typeof OPERATIONS)[number];

export const isOperation = (value: unknown): value is Operation =>
  OPERATIONS.includes(value as Operation);

export const OPERATION_INFO: Record<
  Operation,
  { name: string; symbol: string; tex: string; gives: string }
> = {
  add: { name: "Add", symbol: "+", tex: "+", gives: "a vector" },
  subtract: { name: "Subtract", symbol: "−", tex: "-", gives: "a vector" },
  dot: { name: "Dot product", symbol: "·", tex: "\\cdot", gives: "a number" },
  cross: { name: "Cross product", symbol: "×", tex: "\\times", gives: "a vector" },
};

export interface Operand {
  id: VectorId;
  value: Vec3;
  /** Set when the vector was entered as magnitude and angle, so the working can resolve it. */
  given: Polar | null;
}

/** Everything that determines an answer. Two equal problems have equal solutions. */
export interface Problem {
  dim: Dimension;
  op: Operation;
  operands: Operand[];
}

export const sameProblem = (a: Problem, b: Problem): boolean =>
  JSON.stringify(a) === JSON.stringify(b);
