import { SolutionView } from "@/components/lab/solution-view";
import { CONCEPTS } from "@/lib/vectors/concepts";
import type { Dimension } from "@/lib/vectors/math";
import { OPERATION_INFO, type Operation } from "@/lib/vectors/problem";
import type { Solution } from "@/lib/vectors/solve";

export function SolutionPanel({
  op,
  dim,
  solution,
  stale,
  onCompute,
}: {
  op: Operation;
  dim: Dimension;
  solution: Solution | null;
  stale: boolean;
  onCompute: () => void;
}) {
  const { idea, formulas, rules, uses } = CONCEPTS[op];
  const { name, gives } = OPERATION_INFO[op];
  return (
    <SolutionView
      working={solution}
      stale={stale}
      onCompute={onCompute}
      concept={{
        title: `${name}: two vectors in, ${gives} out`,
        idea,
        formulas: formulas[dim],
        rules,
        uses,
      }}
    />
  );
}
