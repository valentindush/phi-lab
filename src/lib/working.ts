/**
 * The shape of a worked answer, shared by every experiment. Strings in `tex` are display maths;
 * prose fields may contain $inline$ maths.
 */
export interface Step {
  title: string;
  tex: string[];
  note?: string;
}

export interface Fact {
  label: string;
  tex: string;
}

export interface Working {
  /** The answer, typeset large. */
  headline: string;
  /** What the answer means for these particular numbers. */
  reading: string;
  facts: Fact[];
  steps: Step[];
  /** The numbers contradict each other, so `reading` explains why there is no answer. */
  impossible?: boolean;
}

/** Teaching text that sits under every answer. */
export interface Concept {
  title: string;
  idea: string;
  formulas: string[];
  rules: string[];
  uses: string;
}

export const aligned = (lines: string[]) =>
  `\\begin{aligned} ${lines.join(" \\\\[4pt] ")} \\end{aligned}`;
