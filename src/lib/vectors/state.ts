import type { AngleUnit } from "@/lib/format";
import { type Dimension, fromPolar, type Polar, settleVec, toPolar, type Vec3, vec } from "./math";
import {
  type Operand,
  type Operation,
  type Problem,
  sameProblem,
  VECTOR_IDS,
  type VectorId,
} from "./problem";

export interface LabVector {
  id: VectorId;
  /** Always the source of truth. z is kept, but ignored, while working in 2D. */
  value: Vec3;
  /**
   * The magnitude and angles as typed, while they still describe `value`. Keeps an
   * angle alive when the magnitude is 0 and lets the working show the resolving step.
   */
  typed: (Polar & { dim: Dimension }) | null;
}

export interface LabState {
  dim: Dimension;
  unit: AngleUnit;
  vectors: LabVector[];
  op: Operation;
  /** Left and right operands for subtract, dot and cross. */
  pair: [VectorId, VectorId];
  /** Vectors left out of a sum. */
  excluded: VectorId[];
  /** The inputs the current answer belongs to. */
  solved: Problem | null;
  /** Recompute after every edit, once an answer exists. */
  live: boolean;
  /** Bumped on each explicit compute, to replay the drawing. */
  runs: number;
  exampleId: string | null;
}

export type Component = "x" | "y" | "z";
export type PolarPart = "mag" | "theta" | "phi";

export type LabAction =
  | { type: "set-dimension"; dim: Dimension }
  | { type: "set-unit"; unit: AngleUnit }
  | { type: "set-component"; id: VectorId; part: Component; value: number }
  | { type: "set-polar"; id: VectorId; part: PolarPart; value: number }
  | { type: "move-tip"; id: VectorId; x: number; y: number }
  | { type: "add-vector" }
  | { type: "remove-vector"; id: VectorId }
  | { type: "set-operation"; op: Operation }
  | { type: "set-pair"; side: 0 | 1; id: VectorId }
  | { type: "swap-pair" }
  | { type: "toggle-term"; id: VectorId }
  | { type: "set-live"; live: boolean }
  | { type: "compute" }
  | { type: "load"; exampleId: string; dim: Dimension; op: Operation; vectors: LabVector[] };

/** The vector as it exists in the current dimension. */
export const valueIn = (v: LabVector, dim: Dimension): Vec3 =>
  dim === 2 ? vec(v.value.x, v.value.y, 0) : v.value;

/** Magnitude and angles to show in the fields, preferring what was typed. */
export const polarIn = (v: LabVector, dim: Dimension): Polar =>
  v.typed?.dim === dim ? v.typed : toPolar(valueIn(v, dim));

export function currentProblem(state: LabState): Problem {
  const { dim, op, pair, excluded, vectors } = state;
  const byId = (id: VectorId) => vectors.find((v) => v.id === id)!;
  const used =
    op === "add" ? vectors.filter((v) => !excluded.includes(v.id)) : pair.map(byId);

  return {
    dim,
    op,
    operands: used.map((v): Operand => {
      const typed = v.typed?.dim === dim ? v.typed : null;
      return {
        id: v.id,
        value: valueIn(v, dim),
        given: typed && { mag: typed.mag, theta: typed.theta, phi: typed.phi },
      };
    }),
  };
}

export const isStale = (state: LabState): boolean =>
  state.solved !== null && !sameProblem(state.solved, currentProblem(state));

export function initialState(
  op: Operation,
  example: { id: string; dim: Dimension; vectors: LabVector[] },
): LabState {
  return {
    dim: example.dim,
    unit: "deg",
    vectors: example.vectors,
    op,
    pair: ["A", "B"],
    excluded: [],
    solved: null,
    live: false,
    runs: 0,
    exampleId: example.id,
  };
}

export function labReducer(state: LabState, action: LabAction): LabState {
  const next = apply(state, action);
  if (next === state || action.type === "compute") return next;
  // With live results on, the answer follows every edit instead of going stale.
  return next.live && next.solved && isStale(next)
    ? { ...next, solved: currentProblem(next) }
    : next;
}

function apply(state: LabState, action: LabAction): LabState {
  switch (action.type) {
    case "set-dimension":
      return action.dim === state.dim ? state : { ...state, dim: action.dim };

    case "set-unit":
      return { ...state, unit: action.unit };

    case "set-component":
      return updateVector(state, action.id, (v) => ({
        ...v,
        value: { ...v.value, [action.part]: action.value },
        typed: null,
      }));

    case "set-polar":
      return updateVector(state, action.id, (v) => {
        const typed = { ...polarIn(v, state.dim), [action.part]: action.value, dim: state.dim };
        if (state.dim === 2) typed.phi = Math.PI / 2;
        const value = fromPolar(typed);
        return {
          ...v,
          value: state.dim === 2 ? { ...value, z: v.value.z } : value,
          typed,
        };
      });

    case "move-tip":
      return updateVector(state, action.id, (v) => ({
        ...v,
        value: settleVec({ ...v.value, x: action.x, y: action.y }, 1),
        typed: null,
      }));

    case "add-vector": {
      const id = VECTOR_IDS.find((candidate) => !state.vectors.some((v) => v.id === candidate));
      if (!id) return state;
      const added: LabVector = { id, value: vec(2, 2, state.dim === 3 ? 2 : 0), typed: null };
      const vectors = [...state.vectors, added].sort((a, b) => a.id.localeCompare(b.id));
      return { ...state, vectors, exampleId: null };
    }

    case "remove-vector": {
      if (state.vectors.length <= 2) return state;
      const vectors = state.vectors.filter((v) => v.id !== action.id);
      const excluded = state.excluded.filter((id) => id !== action.id);
      const pair = [...state.pair] as [VectorId, VectorId];
      for (const side of [0, 1] as const) {
        if (pair[side] === action.id) {
          pair[side] = vectors.find((v) => v.id !== pair[side === 0 ? 1 : 0])!.id;
        }
      }
      const solved = state.solved?.operands.some((o) => o.id === action.id) ? null : state.solved;
      return {
        ...state,
        vectors,
        pair,
        solved,
        // A sum still needs two terms after the removal.
        excluded: vectors.length - excluded.length < 2 ? [] : excluded,
        exampleId: null,
      };
    }

    case "set-operation":
      return action.op === state.op
        ? state
        : { ...state, op: action.op, solved: null, exampleId: null };

    case "set-pair": {
      const pair = [...state.pair] as [VectorId, VectorId];
      const other = action.side === 0 ? 1 : 0;
      // Choosing the vector already on the other side swaps the two.
      if (pair[other] === action.id) pair[other] = pair[action.side];
      pair[action.side] = action.id;
      return { ...state, pair };
    }

    case "swap-pair":
      return { ...state, pair: [state.pair[1], state.pair[0]] };

    case "toggle-term": {
      const excluded = state.excluded.includes(action.id)
        ? state.excluded.filter((id) => id !== action.id)
        : [...state.excluded, action.id];
      return state.vectors.length - excluded.length < 2 ? state : { ...state, excluded };
    }

    case "set-live":
      return { ...state, live: action.live };

    case "compute":
      return { ...state, solved: currentProblem(state), runs: state.runs + 1 };

    case "load":
      return {
        ...state,
        dim: action.dim,
        op: action.op,
        vectors: action.vectors,
        pair: ["A", "B"],
        excluded: [],
        solved: null,
        exampleId: action.exampleId,
      };
  }
}

function updateVector(
  state: LabState,
  id: VectorId,
  change: (v: LabVector) => LabVector,
): LabState {
  return { ...state, vectors: state.vectors.map((v) => (v.id === id ? change(v) : v)) };
}
