"use client";

import { useMemo, useReducer, useRef, useState } from "react";
import {
  ComputeBar,
  ExampleMenu,
  ExampleStory,
  LabShell,
  revealOnPhone,
  SEGMENT,
} from "@/components/lab/lab-shell";
import { SolutionView } from "@/components/lab/solution-view";
import { Tex } from "@/components/lab/tex";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type AngleUnit, formatAngle, formatNumber } from "@/lib/format";
import { RATE_INFO } from "@/lib/motion/circle";
import { CONCEPTS } from "@/lib/motion/concepts";
import { EXAMPLES } from "@/lib/motion/examples";
import { describeLinear, evaluateLinear, symbolOf } from "@/lib/motion/linear";
import { MODE_INFO, MODES, type Mode, type MotionProblem } from "@/lib/motion/problem";
import { solveMotion } from "@/lib/motion/solve";
import { currentProblem, initialState, isStale, motionReducer } from "@/lib/motion/state";
import { CircleEditor, LinearEditor, ProjectileEditor } from "./editors";
import { ModeGlyph } from "./mode-figure";
import { MotionStage, type StageView } from "./stage";

export function MotionWorkspace({ initialMode }: { initialMode: Mode }) {
  const [state, dispatch] = useReducer(motionReducer, initialMode, initialState);
  const { mode, unit, solved, live, runs } = state;
  const [guides, setGuides] = useState<string[]>(["vectors", "dots", "components"]);
  const [view, setView] = useState<StageView>("motion");
  const solutionRef = useRef<HTMLElement>(null);

  const problem = currentProblem(state);
  const key = JSON.stringify(problem);
  const stale = isStale(state);
  const solution = useMemo(() => (solved ? solveMotion(solved, unit) : null), [solved, unit]);
  // The motion the inputs imply, only to frame the plots. Keyed on the inputs, not the object.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const predicted = useMemo(() => solveMotion(problem, unit).motion, [key, unit]);
  const answer = solution && !stale ? solution.motion : null;
  const found =
    solved && !stale && (solved.mode === "line" || solved.mode === "fall") ? evaluateLinear(solved) : null;
  const example = EXAMPLES.find((e) => e.id === state.exampleId);

  function compute() {
    dispatch({ type: "compute" });
    revealOnPhone(solutionRef);
  }

  const hasAngles = mode === "projectile" || mode === "circle";

  return (
    <LabShell
      title="Motion"
      onCompute={compute}
      solutionRef={solutionRef}
      controls={
        <>
          <div className="flex h-9 items-center gap-3 pt-4 pb-1 box-content">
            {hasAngles && (
              <ToggleGroup
                type="single"
                variant="outline"
                aria-label="Angle unit"
                value={unit}
                onValueChange={(v) => v && dispatch({ type: "set-unit", unit: v as AngleUnit })}
              >
                <ToggleGroupItem value="deg" aria-label="Degrees" className={SEGMENT}>
                  deg
                </ToggleGroupItem>
                <ToggleGroupItem value="rad" aria-label="Radians" className={SEGMENT}>
                  rad
                </ToggleGroupItem>
              </ToggleGroup>
            )}
            <ExampleMenu
              groups={MODES.map((m) => ({
                label: MODE_INFO[m].name,
                items: EXAMPLES.filter((e) => e.mode === m).map((e) => ({ id: e.id, name: e.name })),
              }))}
              onPick={(id) => dispatch({ type: "load", exampleId: id })}
            />
          </div>

          <ToggleGroup
            type="single"
            variant="outline"
            value={mode}
            onValueChange={(value) => value && dispatch({ type: "set-mode", mode: value as Mode })}
            className="mt-3 grid w-full grid-cols-4"
            aria-label="Kind of motion"
          >
            {MODES.map((m) => (
              <ToggleGroupItem
                key={m}
                value={m}
                aria-label={MODE_INFO[m].name}
                className="h-16 flex-col gap-1 px-0 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              >
                <ModeGlyph mode={m} />
                <span className="text-[0.8125rem] font-normal">{MODE_INFO[m].short}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          {example ? (
            <ExampleStory name={example.name} story={example.story} />
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">{MODE_INFO[mode].summary}.</p>
          )}

          <div className="mt-1">
            {(mode === "line" || mode === "fall") && (
              <LinearEditor mode={mode} inputs={state[mode]} g={state.g} found={found} dispatch={dispatch} />
            )}
            {mode === "projectile" && (
              <ProjectileEditor inputs={state.projectile} g={state.g} unit={unit} dispatch={dispatch} />
            )}
            {mode === "circle" && <CircleEditor inputs={state.circle} unit={unit} dispatch={dispatch} />}
          </div>
        </>
      }
      computeBar={
        <ComputeBar live={live} onLiveChange={(checked) => dispatch({ type: "set-live", live: checked })}>
          <span aria-hidden className="text-lg">
            <Tex>{wantedTex(problem)}</Tex>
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
            <ToggleGroupItem value="vectors">Vectors</ToggleGroupItem>
            {mode === "projectile" && <ToggleGroupItem value="components">Components</ToggleGroupItem>}
            <ToggleGroupItem value="dots" className="max-sm:hidden">
              Time dots
            </ToggleGroupItem>
          </ToggleGroup>
          <ToggleGroup
            type="single"
            spacing={1}
            size="sm"
            aria-label="Show"
            value={view}
            onValueChange={(v) => v && setView(v as StageView)}
            className="ml-auto border-l pl-2 lg:hidden"
          >
            <ToggleGroupItem value="motion">Motion</ToggleGroupItem>
            <ToggleGroupItem value="graphs">Graphs</ToggleGroupItem>
          </ToggleGroup>
        </>
      }
      plot={
        <MotionStage
          problem={problem}
          answer={answer}
          predicted={predicted}
          run={runs}
          unit={unit}
          guides={guides}
          view={view}
          description={describe(problem, unit, answer && solution ? solution.summary : null)}
        />
      }
      solution={
        <>
          <p aria-live="polite" className="sr-only">
            {solution && !stale && solution.summary}
          </p>
          <SolutionView working={solution} stale={stale} onCompute={compute} concept={CONCEPTS[mode]} />
        </>
      }
    />
  );
}

/** What Compute will find, for the button. */
function wantedTex(problem: MotionProblem): string {
  switch (problem.mode) {
    case "line":
    case "fall": {
      const symbols = symbolOf(problem.mode);
      return problem.find.map((q) => symbols[q]).join(",\\;");
    }
    case "projectile":
      return { flight: "R,\\;H,\\;T", time: "x,\\;y", distance: "y", height: "t" }[problem.question];
    case "circle":
      return problem.question === "motion"
        ? [...(["v", "omega", "T"] as const).filter((r) => r !== problem.rate).map((r) => RATE_INFO[r].tex), "a_c"].join(",\\;")
        : "x,\\;y";
  }
}

/** A sentence for screen readers describing the bench. */
function describe(problem: MotionProblem, unit: AngleUnit, answer: string | null): string {
  const after = answer ? ` ${answer}` : " Press Compute to run it.";
  switch (problem.mode) {
    case "line":
    case "fall":
      return `${MODE_INFO[problem.mode].name} motion. Known: ${describeLinear(problem.mode, problem.given)}.${after}`;
    case "projectile":
      return `Projectile launched at ${formatNumber(problem.speed)} m/s, ${formatAngle(problem.angle, unit)} above level, from ${formatNumber(problem.height)} m up.${after}`;
    case "circle":
      return `Circle of radius ${formatNumber(problem.radius)} m, ${RATE_INFO[problem.rate].name.toLowerCase()} ${formatNumber(problem.rateValue)} ${RATE_INFO[problem.rate].plain}, ${problem.clockwise ? "clockwise" : "anticlockwise"}.${after}`;
  }
}
