"use client";

import { PlusIcon, RotateCcwIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useMemo, useReducer, useRef, useState } from "react";
import {
  ComputeBar,
  ExampleMenu,
  ExampleStory,
  LabShell,
  revealOnPhone,
  SEGMENT,
} from "@/components/lab/lab-shell";
import { Tex } from "@/components/lab/tex";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { EXAMPLES, exampleFor } from "@/lib/vectors/examples";
import { formatAngle, formatNumber } from "@/lib/format";
import type { Dimension } from "@/lib/vectors/math";
import { OPERATION_INFO, type Operation, VECTOR_IDS, type VectorId } from "@/lib/vectors/problem";
import { buildScene, type SumMethod } from "@/lib/vectors/scene";
import { describeAnswer, solve } from "@/lib/vectors/solve";
import {
  currentProblem,
  initialState,
  isStale,
  labReducer,
  polarIn,
  valueIn,
} from "@/lib/vectors/state";
import { OperationPicker } from "./operation-picker";
import { Plot2D } from "./plot-2d";
import type { PlotProps } from "./plot-types";
import { SolutionPanel } from "./solution-panel";
import { VectorEditor } from "./vector-editor";

const Plot3D = dynamic(() => import("./plot-3d"), {
  ssr: false,
  loading: () => (
    <p className="absolute inset-0 grid place-items-center text-muted-foreground">Setting up 3D…</p>
  ),
});

export function VectorWorkspace({ initialOp }: { initialOp: Operation }) {
  const [state, dispatch] = useReducer(labReducer, initialOp, (op) =>
    initialState(op, exampleFor(op)),
  );
  const { dim, unit, vectors, op, solved, live, runs } = state;
  const [activeId, setActiveId] = useState<VectorId | null>(null);
  const [guides, setGuides] = useState<string[]>(["components", "angles"]);
  const [method, setMethod] = useState<SumMethod>("tip-to-tail");
  const solutionRef = useRef<HTMLElement>(null);

  const problem = currentProblem(state);
  const stale = isStale(state);
  const solution = useMemo(() => solved && solve(solved, unit), [solved, unit]);
  const scene = useMemo(
    () => (solved && !stale ? buildScene(solved, method) : null),
    [solved, stale, method],
  );
  const example = EXAMPLES.find((e) => e.id === state.exampleId);

  function compute() {
    dispatch({ type: "compute" });
    revealOnPhone(solutionRef);
  }

  const usedIds = problem.operands.map((o) => o.id);
  const plot: PlotProps = {
    vectors: vectors.map((v) => ({
      id: v.id,
      value: valueIn(v, dim),
      polar: polarIn(v, dim),
      muted: !usedIds.includes(v.id),
    })),
    op,
    scene,
    run: runs,
    unit,
    showComponents: guides.includes("components"),
    showAngles: guides.includes("angles"),
    activeId,
    description: describePlot(),
  };

  function describePlot(): string {
    const list = vectors.map((v) => {
      const { x, y, z } = valueIn(v, dim);
      const parts = (dim === 2 ? [x, y] : [x, y, z]).map((n) => formatNumber(n, 2)).join(", ");
      return `${v.id} (${parts}), angle ${formatAngle(polarIn(v, dim).theta, unit)}`;
    });
    const answer = solution && !stale ? ` ${describeAnswer(solved!, solution.answer, unit)}` : "";
    return `${dim}D plot of vectors ${list.join("; ")}.${answer}`;
  }

  const expression = problem.operands
    .map((o) => `\\vec{${o.id}}`)
    .join(` ${OPERATION_INFO[op].tex} `);

  return (
    <LabShell
      title="Vectors"
      onCompute={compute}
      solutionRef={solutionRef}
      controls={
        <>
          <div className="flex items-center gap-3 pt-4">
            <ToggleGroup
              type="single"
              variant="outline"
              aria-label="Dimensions"
              value={String(dim)}
              onValueChange={(v) =>
                v && dispatch({ type: "set-dimension", dim: Number(v) as Dimension })
              }
            >
              {["2", "3"].map((d) => (
                <ToggleGroupItem key={d} value={d} className={SEGMENT}>
                  {d}D
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <ToggleGroup
              type="single"
              variant="outline"
              aria-label="Angle unit"
              value={unit}
              onValueChange={(v) => v && dispatch({ type: "set-unit", unit: v as "deg" | "rad" })}
            >
              <ToggleGroupItem value="deg" aria-label="Degrees" className={SEGMENT}>
                deg
              </ToggleGroupItem>
              <ToggleGroupItem value="rad" aria-label="Radians" className={SEGMENT}>
                rad
              </ToggleGroupItem>
            </ToggleGroup>
            <ExampleMenu
              groups={([2, 3] as const).map((d) => ({
                label: `${d}D`,
                items: EXAMPLES.filter((e) => e.dim === d).map((e) => ({
                  id: e.id,
                  name: e.name,
                  aside: <Tex>{OPERATION_INFO[e.op].tex}</Tex>,
                })),
              }))}
              onPick={(id) => {
                const { dim, op, vectors } = EXAMPLES.find((e) => e.id === id)!;
                setActiveId(null);
                dispatch({ type: "load", exampleId: id, dim, op, vectors });
              }}
            />
          </div>

          {example && <ExampleStory name={example.name} story={example.story} />}

          <div className="mt-2 divide-y">
            {vectors.map((v) => (
              <VectorEditor
                key={v.id}
                vector={v}
                dim={dim}
                unit={unit}
                removable={vectors.length > 2}
                onFocus={() => setActiveId(v.id)}
                dispatch={dispatch}
              />
            ))}
          </div>
          {vectors.length < VECTOR_IDS.length && (
            <Button
              type="button"
              variant="ghost"
              className="-ml-3"
              onClick={() => dispatch({ type: "add-vector" })}
            >
              <PlusIcon />
              Add a vector
            </Button>
          )}

          <div className="mt-3 border-t">
            <OperationPicker state={state} dispatch={dispatch} />
          </div>
        </>
      }
      computeBar={
        <ComputeBar live={live} onLiveChange={(checked) => dispatch({ type: "set-live", live: checked })}>
          <span aria-hidden className="text-lg">
            <Tex>{expression}</Tex>
          </span>
        </ComputeBar>
      }
      toolbar={
        <>
          <ToggleGroup
            type="multiple"
            spacing={1}
            size="sm"
            aria-label="Guides"
            value={guides}
            onValueChange={setGuides}
          >
            <ToggleGroupItem value="components">Components</ToggleGroupItem>
            <ToggleGroupItem value="angles">Angles</ToggleGroupItem>
          </ToggleGroup>
          {op === "add" && problem.operands.length === 2 && (
            <ToggleGroup
              type="single"
              spacing={1}
              size="sm"
              aria-label="How to draw the sum"
              value={method}
              onValueChange={(v) => v && setMethod(v as SumMethod)}
              className="border-l pl-2 max-sm:hidden"
            >
              <ToggleGroupItem value="tip-to-tail">Tip to tail</ToggleGroupItem>
              <ToggleGroupItem value="parallelogram">Parallelogram</ToggleGroupItem>
            </ToggleGroup>
          )}
          {scene && (
            <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={compute}>
              <RotateCcwIcon />
              Replay
            </Button>
          )}
        </>
      }
      plot={
        dim === 2 ? (
          <Plot2D
            {...plot}
            onActivate={setActiveId}
            onMoveTip={(id, x, y) => dispatch({ type: "move-tip", id, x, y })}
          />
        ) : (
          <Plot3D {...plot} />
        )
      }
      solution={
        <>
          <p aria-live="polite" className="sr-only">
            {solution && !stale && describeAnswer(solved!, solution.answer, unit)}
          </p>
          <SolutionPanel
            op={op}
            dim={solved?.dim ?? dim}
            solution={solution}
            stale={stale}
            onCompute={compute}
          />
        </>
      }
    />
  );
}
