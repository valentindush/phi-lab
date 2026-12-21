import { Formula, Prose, Tex } from "@/components/lab/tex";
import { Button } from "@/components/ui/button";
import type { Concept, Working } from "@/lib/working";
import { cn } from "@/lib/utils";

/**
 * The right-hand column of an experiment: the answer, its working line by line, then the idea
 * behind it. Before the first Compute it shows only the idea.
 */
export function SolutionView({
  working,
  stale,
  onCompute,
  concept,
}: {
  working: Working | null;
  stale: boolean;
  onCompute: () => void;
  concept: Concept;
}) {
  if (!working) {
    return (
      <div className="px-5 py-6 lg:px-6">
        <ConceptView concept={concept} />
        <p className="mt-8 border-t pt-5 text-muted-foreground">
          Press Compute to draw the answer and see the working, line by line.
        </p>
      </div>
    );
  }

  const { impossible = false } = working;

  return (
    <div className="px-5 py-6 lg:px-6">
      {stale && (
        <div className="mb-5 flex items-center justify-between gap-4 rounded-md bg-accent px-4 py-3">
          <p className="text-sm">The values have changed since this answer.</p>
          <Button type="button" size="sm" onClick={onCompute}>
            Recompute
          </Button>
        </div>
      )}

      <div className={cn("transition-opacity duration-200", stale && "opacity-45")}>
        <section aria-labelledby="result-heading">
          <h2 id="result-heading" className="text-base font-semibold">
            {impossible ? "No answer with these numbers" : "Result"}
          </h2>
          {working.headline && <Formula className="my-2 text-2xl">{working.headline}</Formula>}
          <Prose className={cn("text-pretty", impossible && "mt-2")}>{working.reading}</Prose>
          {working.facts.length > 0 && (
            <dl className="mt-4 divide-y border-y">
              {working.facts.map((fact) => (
                <div key={fact.label} className="flex items-baseline justify-between gap-4 py-2">
                  <dt className="shrink-0 text-sm text-muted-foreground">{fact.label}</dt>
                  <dd className="overflow-x-auto text-right">
                    <Tex>{fact.tex}</Tex>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        {working.steps.length > 0 && (
          <section aria-labelledby="working-heading" className="mt-9">
            <h2 id="working-heading" className="text-base font-semibold">
              Working
            </h2>
            <ol className="mt-3 space-y-6">
              {working.steps.map((step, i) => (
                <li key={step.title} className="grid grid-cols-[1.5rem_minmax(0,1fr)]">
                  <span aria-hidden className="text-muted-foreground tabular-nums">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-medium">{step.title}</h3>
                    {step.tex.map((tex) => (
                      <Formula key={tex} className="my-1.5">
                        {tex}
                      </Formula>
                    ))}
                    {step.note && (
                      <Prose className="text-sm text-pretty text-muted-foreground">{step.note}</Prose>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <div className="mt-10 border-t pt-7">
        <ConceptView concept={concept} />
      </div>
    </div>
  );
}

export function ConceptView({ concept }: { concept: Concept }) {
  const { title, idea, formulas, rules, uses } = concept;
  return (
    <section aria-labelledby="concept-heading">
      <h2 id="concept-heading" className="text-base font-semibold">
        {title}
      </h2>
      <Prose className="mt-2 text-pretty">{idea}</Prose>
      <div className="my-4 space-y-1 rounded-md bg-sheet px-4 py-3">
        {formulas.map((tex) => (
          <Formula key={tex}>{tex}</Formula>
        ))}
      </div>
      <ul className="space-y-2">
        {rules.map((rule) => (
          <li key={rule}>
            <Prose className="text-pretty">{rule}</Prose>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-pretty text-muted-foreground">
        <span className="font-medium text-foreground">Where you meet it.</span> {uses}
      </p>
    </section>
  );
}
