import { type Dimension, fromPolar, toRadians, vec } from "./math";
import type { Operation, VectorId } from "./problem";
import type { LabVector } from "./state";

/**
 * Ready-made situations. The story describes what the vectors stand for and avoids
 * quoting numbers, so it stays true when the values are edited.
 */
export interface Example {
  id: string;
  name: string;
  story: string;
  dim: Dimension;
  op: Operation;
  vectors: LabVector[];
}

const components = (id: VectorId, x: number, y: number, z = 0): LabVector => ({
  id,
  value: vec(x, y, z),
  typed: null,
});

const polar2 = (id: VectorId, mag: number, degrees: number): LabVector => {
  const typed = { mag, theta: toRadians(degrees), phi: Math.PI / 2, dim: 2 as const };
  return { id, value: fromPolar(typed), typed };
};

export const EXAMPLES: Example[] = [
  {
    id: "walk",
    name: "A walk in two legs",
    story: "A and B are the two legs of a walk, in kilometres. The sum is how far, and which way, you end up from where you started.",
    dim: 2,
    op: "add",
    vectors: [components("A", 4, 1), components("B", 1, 3)],
  },
  {
    id: "forces",
    name: "Three ropes on a ring",
    story: "Each vector is the pull of one rope on a ring, in newtons. The sum is the net force on the ring.",
    dim: 2,
    op: "add",
    vectors: [polar2("A", 60, 20), polar2("B", 45, 135), polar2("C", 50, 250)],
  },
  {
    id: "velocity",
    name: "Two cars at a junction",
    story: "A and B are the velocities of two cars, in metres per second. The difference is how car A appears to move when seen from car B.",
    dim: 2,
    op: "subtract",
    vectors: [components("A", 12, 5), components("B", 4, 14)],
  },
  {
    id: "work",
    name: "Pulling a sledge",
    story: "A is the pull on the rope, in newtons. B is the sledge's displacement, in metres. Their dot product is the work done, in joules.",
    dim: 2,
    op: "dot",
    vectors: [polar2("A", 8, 40), components("B", 10, 0)],
  },
  {
    id: "area",
    name: "Area of a parallelogram",
    story: "A and B are two sides of a parallelogram, in metres. The magnitude of their cross product is its area, in square metres.",
    dim: 2,
    op: "cross",
    vectors: [components("A", 4, 1), components("B", 1, 3)],
  },
  {
    id: "drone",
    name: "Drone in a crosswind",
    story: "A is a drone's velocity through the air and B is the wind, both in metres per second. The sum is its velocity over the ground.",
    dim: 3,
    op: "add",
    vectors: [components("A", 5, 2, 3), components("B", -2, 4, 1)],
  },
  {
    id: "positions",
    name: "From one point to another",
    story: "A and B are the positions of two points, in metres. The difference is the displacement from point B to point A.",
    dim: 3,
    op: "subtract",
    vectors: [components("A", 4, 5, 4), components("B", 5, 1, 2)],
  },
  {
    id: "flux",
    name: "Field through a surface",
    story: "A is a uniform magnetic field, in teslas. B is perpendicular to a flat surface, with the surface's area as its magnitude. Their dot product is the flux, in webers.",
    dim: 3,
    op: "dot",
    vectors: [components("A", 3, 4, 2), components("B", 1, 2, 5)],
  },
  {
    id: "torque",
    name: "Torque on a wrench",
    story: "A runs from the bolt to your hand, in metres. B is the force you apply, in newtons. Their cross product is the torque, in newton metres.",
    dim: 3,
    op: "cross",
    vectors: [components("A", 3, 1, 0), components("B", 0, 2, 1)],
  },
];

export const exampleFor = (op: Operation, dim: Dimension = 2): Example =>
  EXAMPLES.find((e) => e.op === op && e.dim === dim)!;
