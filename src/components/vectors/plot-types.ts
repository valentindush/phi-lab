import type { AngleUnit } from "@/lib/format";
import type { Polar, Vec3 } from "@/lib/vectors/math";
import type { Operation, VectorId } from "@/lib/vectors/problem";
import type { Scene } from "@/lib/vectors/scene";

export interface PlotVector {
  id: VectorId;
  value: Vec3;
  polar: Polar;
  /** Not part of the current operation, so drawn faintly. */
  muted: boolean;
}

/** What both plots need to know. */
export interface PlotProps {
  vectors: PlotVector[];
  op: Operation;
  scene: Scene | null;
  /** Changes on each Compute, to replay the construction. */
  run: number;
  unit: AngleUnit;
  showComponents: boolean;
  showAngles: boolean;
  activeId: VectorId | null;
  /** Text alternative for the whole drawing. */
  description: string;
}

export const DRAW_MS = 1300;

/** CSS variable holding each vector's ink. */
export const inkVar = (id: VectorId | "R") => `--ink-${id.toLowerCase()}`;
export const ink = (id: VectorId | "R") => `var(${inkVar(id)})`;
