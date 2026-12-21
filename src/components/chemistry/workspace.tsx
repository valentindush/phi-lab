"use client";

import { useMemo, useReducer, useRef, useState } from "react";
import { ComputeBar, ExampleMenu, ExampleStory, LabShell, revealOnPhone } from "@/components/lab/lab-shell";
import { SolutionView } from "@/components/lab/solution-view";
import { Tex } from "@/components/lab/tex";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { LETTERS } from "@/lib/chemistry/balance";
import { CONCEPTS } from "@/lib/chemistry/concepts";
import { parseEquation } from "@/lib/chemistry/equation";
import { EXAMPLES } from "@/lib/chemistry/examples";
import { parseFormula } from "@/lib/chemistry/formula";
import { MODE_INFO, MODES, type Mode, type ReactionProblem } from "@/lib/chemistry/problem";
import { solveReaction } from "@/lib/chemistry/solve";
import { currentProblem, equationTerms, initialState, isStale, reactionsReducer } from "@/lib/chemistry/state";
import { type AmountView, AmountsStage } from "./amounts-stage";
import { elementInks } from "./atoms";
import { type BalanceView, BalanceStage } from "./balance-stage";
import { AmountsEditor, BalanceEditor, MassEditor } from "./editors";
import { MassStage } from "./mass-stage";
import { ReactionGlyph } from "./mode-figure";

export function ReactionsWorkspace({ initialMode }: { initialMode: Mode }) {
  const [state, dispatch] = useReducer(reactionsReducer, initialMode, initialState);
  const { mode, solved, live, runs } = state;
  const [balanceView, setBalanceView] = useState<BalanceView>("particles");
  const [amountView, setAmountView] = useState<AmountView>("g");
  const solutionRef = useRef<HTMLElement>(null);

  const problem = currentProblem(state);
  const stale = isStale(state);
  const solution = useMemo(() => (solved ? solveReaction(solved) : null), [solved]);
  const current = solution && !stale ? solution : null;
  const example = EXAMPLES.find((e) => e.id === state.exampleId);

  function compute() {
    dispatch({ type: "compute" });
    revealOnPhone(solutionRef);
  }

  return (
    <LabShell
      title="Reactions"
      onCompute={compute}
      solutionRef={solutionRef}
      controls={
        <>
          <div className="box-content flex h-9 items-center gap-3 pt-4 pb-1">
            <p className="text-sm text-muted-foreground">Chemistry</p>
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
            className="mt-3 grid w-full grid-cols-3"
            aria-label="Calculation"
          >
            {MODES.map((m) => (
              <ToggleGroupItem
                key={m}
                value={m}
                aria-label={MODE_INFO[m].name}
                className="h-16 flex-col gap-1 px-0 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              >
                <ReactionGlyph mode={m} />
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
            {mode === "mass" && <MassEditor inputs={state.mass} dispatch={dispatch} />}
            {mode === "balance" && <BalanceEditor equation={state.equation} dispatch={dispatch} />}
            {mode === "amounts" && <AmountsEditor equation={state.equation} inputs={state.amounts} dispatch={dispatch} />}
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
      toolbar={<Toolbar problem={problem} balanceView={balanceView} onBalanceView={setBalanceView} amountView={amountView} onAmountView={setAmountView} />}
      plot={
        <>
          <p className="sr-only">{describe(problem)}</p>
          {problem.mode === "mass" && (
            <MassStage problem={problem} answer={current?.kind === "mass" ? current : null} run={runs} />
          )}
          {problem.mode === "balance" && (
            <BalanceStage problem={problem} answer={current?.kind === "balance" ? current : null} run={runs} view={balanceView} />
          )}
          {problem.mode === "amounts" && (
            <AmountsStage problem={problem} answer={current?.kind === "amounts" ? current : null} run={runs} unit={amountView} />
          )}
        </>
      }
      solution={
        <>
          <p aria-live="polite" className="sr-only">
            {current?.summary}
          </p>
          <SolutionView working={solution} stale={stale} onCompute={compute} concept={CONCEPTS[mode]} />
        </>
      }
    />
  );
}

function Toolbar({
  problem,
  balanceView,
  onBalanceView,
  amountView,
  onAmountView,
}: {
  problem: ReactionProblem;
  balanceView: BalanceView;
  onBalanceView: (v: BalanceView) => void;
  amountView: AmountView;
  onAmountView: (v: AmountView) => void;
}) {
  if (problem.mode === "amounts") {
    return (
      <>
        <span className="pl-1 text-muted-foreground">Show amounts in</span>
        <ToggleGroup
          type="single"
          spacing={1}
          size="sm"
          aria-label="Show amounts in"
          value={amountView}
          onValueChange={(v) => v && onAmountView(v as AmountView)}
        >
          <ToggleGroupItem value="g">grams</ToggleGroupItem>
          <ToggleGroupItem value="mol">moles</ToggleGroupItem>
        </ToggleGroup>
      </>
    );
  }

  // A key to the element colours, which mean the same thing on the bench and in the ledger.
  const symbols =
    problem.mode === "mass"
      ? (() => {
          const r = parseFormula(problem.formula);
          return r.ok ? r.formula.atoms.map(([s]) => s) : [];
        })()
      : [...new Set(equationTerms(problem.equation).reactants.concat(equationTerms(problem.equation).products).flatMap((t) => t.formula.atoms.map(([s]) => s)))];
  const inks = elementInks(symbols);

  return (
    <>
      <ul aria-label="Element colours" className="flex min-w-0 items-center gap-3 overflow-hidden pl-1">
        {symbols.map((s) => (
          <li key={s} className="flex shrink-0 items-center gap-1.5">
            <span aria-hidden className="size-3 rounded-full border" style={{ background: inks[s].fill, borderColor: inks[s].stroke }} />
            {s}
          </li>
        ))}
      </ul>
      {problem.mode === "balance" && (
        <ToggleGroup
          type="single"
          spacing={1}
          size="sm"
          aria-label="Show"
          value={balanceView}
          onValueChange={(v) => v && onBalanceView(v as BalanceView)}
          className="ml-auto border-l pl-2 lg:hidden"
        >
          <ToggleGroupItem value="particles">Particles</ToggleGroupItem>
          <ToggleGroupItem value="count">Atom count</ToggleGroupItem>
        </ToggleGroup>
      )}
    </>
  );
}

/** What Compute will find, for the button. */
function wantedTex(problem: ReactionProblem): string {
  switch (problem.mode) {
    case "mass":
      if (problem.question === "molar" || !problem.sample) return "M";
      return { g: "n,\\;N", mol: "m,\\;N", particles: "n,\\;m" }[problem.sample.unit];
    case "balance": {
      const parsed = parseEquation(problem.equation);
      if (!parsed.ok) return "";
      const n = parsed.equation.terms.length;
      return n > 4 ? `${LETTERS[0]},\\dots,${LETTERS[n - 1]}` : LETTERS.slice(0, n).join(",\\;");
    }
    case "amounts": {
      const { reactants, products } = equationTerms(problem.equation);
      const wanted = problem.question === "react" ? products : reactants;
      if (wanted.length === 0) return "";
      const first = `m(${wanted[0].formula.tex})`;
      return wanted.length > 1 ? `${first},\\dots` : first;
    }
  }
}

/** A sentence for screen readers describing the bench. */
function describe(problem: ReactionProblem): string {
  switch (problem.mode) {
    case "mass": {
      const r = parseFormula(problem.formula);
      return r.ok ? `A formula unit of ${r.formula.plain}.` : "No formula to draw yet.";
    }
    case "balance":
    case "amounts": {
      const r = parseEquation(problem.equation);
      return r.ok
        ? `The equation ${r.equation.terms.filter((t) => t.side === "left").map((t) => t.formula.plain).join(" plus ")} gives ${r.equation.terms.filter((t) => t.side === "right").map((t) => t.formula.plain).join(" plus ")}.`
        : "No equation to draw yet.";
    }
  }
}
