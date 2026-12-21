import type { Concept } from "@/lib/working";
import type { Mode } from "./problem";

/** Prose may contain $inline$ maths. */
export const CONCEPTS: Record<Mode, Concept> = {
  line: {
    title: "Constant acceleration: know three, find two",
    idea: "Acceleration is how fast the velocity changes. When it stays the same, the velocity changes by the same amount every second, and five quantities are tied together: displacement $\\Delta x$, starting velocity $v_0$, final velocity $v$, acceleration $a$ and time $t$.",
    formulas: [
      "v = v_0 + at",
      "\\Delta x = v_0 t + \\tfrac{1}{2}at^2",
      "v^2 = v_0^2 + 2a\\,\\Delta x",
      "\\Delta x = \\tfrac{1}{2}(v_0 + v)\\,t",
    ],
    rules: [
      "Pick a positive direction and keep to it. A velocity or acceleration pointing the other way is negative.",
      "Each equation leaves out one quantity. Use the one that leaves out what you neither know nor want.",
      "On the graphs: the slope of $x$ against $t$ is the velocity, the slope of $v$ against $t$ is the acceleration, and the area under $v$ against $t$ is the displacement.",
    ],
    uses: "Braking distances, cars pulling away, trains arriving at a station, a sprinter's start.",
  },
  fall: {
    title: "Free fall: the same acceleration going up and coming down",
    idea: "Without air resistance, everything near the Earth's surface accelerates downward at $g \\approx 9.81\\,\\text{m/s}^2$, whatever its mass and whether it is rising or falling. Taking up as positive, $a = -g$.",
    formulas: [
      "v = v_0 - gt",
      "\\Delta y = v_0 t - \\tfrac{1}{2}gt^2",
      "v^2 = v_0^2 - 2g\\,\\Delta y",
      "\\Delta y = \\tfrac{1}{2}(v_0 + v)\\,t",
    ],
    rules: [
      "At the top the velocity is zero for an instant, but the acceleration is still $g$ downward.",
      "Passing the same height going up and coming down, the speed is the same; only the direction differs.",
      "The time to rise to the top equals the time to fall back to the same height.",
    ],
    uses: "A ball thrown upward, a stone dropped down a well, a diver leaving the board, a ball bouncing.",
  },
  projectile: {
    title: "Projectiles: two motions sharing one clock",
    idea: "Split the motion into sideways and up-and-down. Nothing pushes it sideways, so that velocity never changes. Up and down it is in free fall. Time is the only thing the two directions share.",
    formulas: [
      "x = v_0\\cos\\theta\\;t",
      "y = h + v_0\\sin\\theta\\;t - \\tfrac{1}{2}gt^2",
      "v_y = v_0\\sin\\theta - gt",
      "R = \\frac{v_0^2 \\sin 2\\theta}{g} \\quad (h = 0)",
    ],
    rules: [
      "At the top $v_y = 0$, but $v_x$ is unchanged, so it is still moving.",
      "From level ground, $45^\\circ$ gives the longest range, and angles that add up to $90^\\circ$ land in the same place.",
      "The dots on the path are equal times apart: evenly spaced sideways, bunched up near the top.",
      "Air resistance is ignored. Real balls fall short of these numbers.",
    ],
    uses: "A football kick, a long jump, water from a hose, a parcel dropped from a plane.",
  },
  circle: {
    title: "Circular motion: steady speed, changing velocity",
    idea: "Going round a circle at a steady speed still means accelerating, because the direction of the velocity keeps turning. That acceleration points at the centre, and something has to provide it: friction, tension, or gravity.",
    formulas: [
      "v = \\omega r",
      "\\omega = \\frac{2\\pi}{T} = 2\\pi f",
      "a_c = \\frac{v^2}{r} = \\omega^2 r",
      "\\theta = \\theta_0 + \\omega t",
    ],
    rules: [
      "The velocity is along the circle and the acceleration points at the centre, so the two are always at right angles.",
      "Double the speed and the acceleration goes up four times.",
      "Seen edge on, the motion is a back-and-forth: $x$ and $y$ trace sine waves.",
    ],
    uses: "Cars on bends, satellites in orbit, a spinning drum, a ball on a string, the Moon round the Earth.",
  },
};
