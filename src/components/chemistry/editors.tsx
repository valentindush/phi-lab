"use client";

import { type Dispatch, useId } from "react";
import { NumberField } from "@/components/lab/number-field";
import { Tex } from "@/components/lab/tex";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { balance } from "@/lib/chemistry/balance";
import { type EquationResult, equationTex, parseEquation } from "@/lib/chemistry/equation";
import { type FormulaResult, parseFormula } from "@/lib/chemistry/formula";
import {
  AMOUNT_UNITS,
  type AmountUnit,
  type AmountsQuestion,
  type MassQuestion,
  SAMPLE_UNITS,
  type SampleUnit,
} from "@/lib/chemistry/problem";
import { type AmountsInputs, equationTerms, type MassInputs, type ReactionsAction, supplyOf } from "@/lib/chemistry/state";
import { cn } from "@/lib/utils";

const ON = "data-[state=on]:bg-primary data-[state=on]:text-primary-foreground";

function Section({ title, hint, children }: { title: string; hint?: React.ReactNode; children: React.ReactNode }) {
  const id = `section-${title.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="py-5">
      <h2 id={id} className="text-base font-semibold">
        {title}
      </h2>
      {hint && <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/**
 * A text field for a formula or an equation. What it reads is typeset underneath as you type,
 * or the reason it can't be read.
 */
function ChemField({
  label,
  value,
  onChange,
  placeholder,
  result,
  preview,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  result: FormulaResult | EquationResult;
  preview: string | null;
}) {
  const id = useId();
  const error = !result.ok && value.trim() !== "" ? result.error : null;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm">
        {label}
      </label>
      <input
        id={id}
        type="text"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error !== null}
        aria-describedby={`${id}-read`}
        className={cn(
          "h-11 w-full rounded-md border border-input bg-field px-3 text-base tracking-wide outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/25",
          error && "border-destructive focus:border-destructive focus:ring-destructive/25",
        )}
      />
      <div id={`${id}-read`} aria-live="polite" className="mt-2 min-h-7 text-sm">
        {error ? (
          <p className="text-destructive">{error}</p>
        ) : preview ? (
          <div className="flex items-baseline gap-2 overflow-x-auto">
            <span className="shrink-0 text-muted-foreground">Reads as</span>
            <Tex className="text-base">{preview}</Tex>
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- molar mass

const SAMPLE_NAMES: Record<SampleUnit, string> = { g: "grams", mol: "moles", particles: "particles" };

export function MassEditor({ inputs, dispatch }: { inputs: MassInputs; dispatch: Dispatch<ReactionsAction> }) {
  const result = parseFormula(inputs.formula);
  return (
    <>
      <Section title="The substance">
        <ChemField
          label="Formula"
          value={inputs.formula}
          onChange={(text) => dispatch({ type: "set-formula", text })}
          placeholder="H2SO4"
          result={result}
          preview={result.ok ? result.formula.tex : null}
        />
        <p className="text-xs text-pretty text-muted-foreground">
          Brackets work, as in Ca(OH)2. Use a dot for water of crystallisation, as in CuSO4.5H2O.
        </p>
      </Section>

      <div className="border-t">
        <Section title="Find">
          <ToggleGroup
            type="single"
            variant="outline"
            value={inputs.question}
            onValueChange={(v) => v && dispatch({ type: "set-mass-question", question: v as MassQuestion })}
            className="grid w-full grid-cols-2"
            aria-label="Question"
          >
            <ToggleGroupItem value="molar" className={cn("h-11", ON)}>
              Molar mass
            </ToggleGroupItem>
            <ToggleGroupItem value="sample" className={cn("h-11", ON)}>
              A sample
            </ToggleGroupItem>
          </ToggleGroup>
          <p className="mt-3 text-sm text-pretty text-muted-foreground">
            {inputs.question === "molar"
              ? "What one mole weighs, and how the mass splits between the elements."
              : "Turn an amount you have into grams, moles and particles."}
          </p>
          {inputs.question === "sample" && (
            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_8.5rem] gap-2">
              <NumberField
                label={<Tex>{inputs.unit === "g" ? "m" : inputs.unit === "mol" ? "n" : "N"}</Tex>}
                name={`Sample, in ${SAMPLE_NAMES[inputs.unit]}`}
                value={inputs.value}
                min={0}
                minMessage="An amount can’t be negative"
                max={inputs.unit === "particles" ? 1e30 : undefined}
                onChange={(value) => dispatch({ type: "set-sample", value })}
              />
              <Select value={inputs.unit} onValueChange={(v) => dispatch({ type: "set-sample-unit", unit: v as SampleUnit })}>
                <SelectTrigger aria-label="Unit" className="w-full pointer-coarse:h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SAMPLE_UNITS.map((u) => (
                    <SelectItem key={u} value={u}>
                      {SAMPLE_NAMES[u]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </Section>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- balancing

const EQUATION_HINT = (
  <>
    Write <kbd className="font-sans">-&gt;</kbd> for the arrow and <kbd className="font-sans">^</kbd> for a charge, as in
    Fe^3+.
  </>
);

export function BalanceEditor({ equation, dispatch }: { equation: string; dispatch: Dispatch<ReactionsAction> }) {
  const result = parseEquation(equation);
  return (
    <Section title="The equation" hint="Numbers in front are optional. Put in your own to test them against the atom count.">
      <ChemField
        label="Reactants -> products"
        value={equation}
        onChange={(text) => dispatch({ type: "set-equation", text })}
        placeholder="H2 + O2 -> H2O"
        result={result}
        preview={result.ok ? equationTex(result.equation, result.equation.terms.map((t) => t.typed)) : null}
      />
      <p className="text-xs text-pretty text-muted-foreground">{EQUATION_HINT}</p>
    </Section>
  );
}

// ---------------------------------------------------------------- reacting amounts

const UNIT_NAMES: Record<AmountUnit | "excess", string> = { g: "g", kg: "kg", mol: "mol", excess: "in excess" };

export function AmountsEditor({
  equation,
  inputs,
  dispatch,
}: {
  equation: string;
  inputs: AmountsInputs;
  dispatch: Dispatch<ReactionsAction>;
}) {
  const result = parseEquation(equation);
  const balanced = result.ok ? balance(result.equation) : null;
  const preview =
    result.ok && balanced?.coefficients ? equationTex(result.equation, balanced.coefficients) : result.ok ? equationTex(result.equation, result.equation.terms.map((t) => t.typed)) : null;
  const { reactants, products } = equationTerms(equation);
  const targetKey = (products.find((p) => p.formula.key === inputs.target.key) ?? products[0])?.formula.key;

  return (
    <>
      <Section title="The reaction" hint="It is balanced for you if it needs it.">
        <ChemField
          label="Reactants -> products"
          value={equation}
          onChange={(text) => dispatch({ type: "set-equation", text })}
          placeholder="N2 + 3H2 -> 2NH3"
          result={result}
          preview={preview}
        />
        {result.ok && balanced && balanced.status !== "balanced" && (
          <p className="-mt-1 mb-2 text-sm text-destructive">This can’t be balanced. Open it in Balancing to see why.</p>
        )}
        <p className="text-xs text-pretty text-muted-foreground">{EQUATION_HINT}</p>
      </Section>

      <div className="border-t">
        <Section title="Find">
          <ToggleGroup
            type="single"
            variant="outline"
            value={inputs.question}
            onValueChange={(v) => v && dispatch({ type: "set-amounts-question", question: v as AmountsQuestion })}
            className="grid w-full grid-cols-2"
            aria-label="Question"
          >
            <ToggleGroupItem value="react" className={cn("h-11", ON)}>
              What forms
            </ToggleGroupItem>
            <ToggleGroupItem value="make" className={cn("h-11", ON)}>
              What it takes
            </ToggleGroupItem>
          </ToggleGroup>
          <p className="mt-3 text-sm text-pretty text-muted-foreground">
            {inputs.question === "react"
              ? "Say what you have. The one that runs out first decides how much forms. Mark the rest in excess if there's plenty."
              : "Say how much product you want, and find how much of each reactant it needs."}
          </p>

          {inputs.question === "react" && reactants.length > 0 && (
            <div className="mt-3 space-y-2">
              {reactants.map((t, i) => {
                const supply = supplyOf(inputs, t.formula.key, i);
                return (
                  <div key={t.formula.key} className="grid grid-cols-[4.5rem_minmax(0,1fr)_6.5rem] items-center gap-2">
                    <span className="truncate text-base">
                      <Tex>{t.formula.tex}</Tex>
                    </span>
                    {supply.excess ? (
                      <div className="flex h-10 items-center rounded-md border border-dashed border-input px-2 text-sm text-muted-foreground pointer-coarse:h-11">
                        more than enough
                      </div>
                    ) : (
                      <NumberField
                        label={<Tex>{supply.unit === "mol" ? "n" : "m"}</Tex>}
                        name={`Amount of ${t.formula.plain}, in ${supply.unit}`}
                        value={supply.value}
                        min={0}
                        minMessage="An amount can’t be negative"
                        onChange={(value) => dispatch({ type: "set-supply", key: t.formula.key, value })}
                      />
                    )}
                    <Select
                      value={supply.excess ? "excess" : supply.unit}
                      onValueChange={(v) => dispatch({ type: "set-supply-unit", key: t.formula.key, unit: v as AmountUnit | "excess" })}
                    >
                      <SelectTrigger aria-label={`Unit for ${t.formula.plain}`} className="w-full pointer-coarse:h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[...AMOUNT_UNITS, "excess" as const].map((u) => (
                          <SelectItem key={u} value={u}>
                            {UNIT_NAMES[u]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
            </div>
          )}

          {inputs.question === "make" && products.length > 0 && (
            <div className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_5.5rem] gap-2">
              <Select value={targetKey} onValueChange={(key) => dispatch({ type: "set-target", key })}>
                <SelectTrigger aria-label="Product to make" className="w-full pointer-coarse:h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.formula.key} value={p.formula.key} textValue={p.formula.plain}>
                      <Tex>{p.formula.tex}</Tex>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <NumberField
                label={<Tex>{inputs.target.unit === "mol" ? "n" : "m"}</Tex>}
                name={`Amount to make, in ${inputs.target.unit}`}
                value={inputs.target.value}
                min={0}
                minMessage="An amount can’t be negative"
                onChange={(value) => dispatch({ type: "set-target-value", value })}
              />
              <Select value={inputs.target.unit} onValueChange={(v) => dispatch({ type: "set-target-unit", unit: v as AmountUnit })}>
                <SelectTrigger aria-label="Unit" className="w-full pointer-coarse:h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AMOUNT_UNITS.map((u) => (
                    <SelectItem key={u} value={u}>
                      {UNIT_NAMES[u]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </Section>
      </div>
    </>
  );
}
