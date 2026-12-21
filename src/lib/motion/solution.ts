import type { Step, Working } from "@/lib/working";
import type { Motion } from "./kinematics";

export interface MotionSolution extends Working {
  /** What to animate and graph. Null when there is no answer. */
  motion: Motion | null;
  /** The answer in plain words, for screen readers. */
  summary: string;
}

/** An answer that cannot exist, with the working up to the point where it breaks. */
export function impossible(reason: string, steps: Step[] = []): MotionSolution {
  return {
    impossible: true,
    headline: "",
    reading: reason,
    facts: [],
    steps,
    motion: null,
    summary: "No answer with these numbers. The solution explains why.",
  };
}
