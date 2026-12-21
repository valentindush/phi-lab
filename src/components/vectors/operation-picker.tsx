"use client";

import { ArrowLeftRightIcon } from "lucide-react";
import type { Dispatch } from "react";
import { Tex } from "@/components/lab/tex";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { isOperation, OPERATION_INFO, OPERATIONS, type VectorId } from "@/lib/vectors/problem";
import type { LabAction, LabState } from "@/lib/vectors/state";
import { cn } from "@/lib/utils";
import { ink } from "./plot-types";

const SHORT = { add: "Add", subtract: "Subtract", dot: "Dot", cross: "Cross" } as const;

export function OperationPicker({
  state,
  dispatch,
}: {
  state: LabState;
  dispatch: Dispatch<LabAction>;
}) {
  const { op, vectors, pair, excluded } = state;
  const info = OPERATION_INFO[op];
  const choosable = vectors.length > 2;

  return (
    <section aria-labelledby="operation-heading" className="py-5">
      <h2 id="operation-heading" className="mb-3 text-base font-semibold">
        Operation
      </h2>

      <ToggleGroup
        type="single"
        variant="outline"
        value={op}
        onValueChange={(value) => isOperation(value) && dispatch({ type: "set-operation", op: value })}
        className="grid w-full grid-cols-4"
        aria-labelledby="operation-heading"
      >
        {OPERATIONS.map((id) => (
          <ToggleGroupItem
            key={id}
            value={id}
            aria-label={OPERATION_INFO[id].name}
            className="h-16 flex-col gap-1 px-0 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
          >
            <span className="text-xl leading-none">
              <Tex>{OPERATION_INFO[id].tex}</Tex>
            </span>
            <span className="text-sm font-normal">{SHORT[id]}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {op === "add"
        ? choosable && (
            <div className="mt-3">
              <p id="terms-label" className="mb-2 text-sm text-muted-foreground">
                Include in the sum
              </p>
              <div role="group" aria-labelledby="terms-label" className="flex flex-wrap gap-2">
                {vectors.map(({ id }) => {
                  const on = !excluded.includes(id);
                  return (
                    <Button
                      key={id}
                      type="button"
                      variant="outline"
                      aria-pressed={on}
                      aria-label={`Vector ${id}`}
                      onClick={() => dispatch({ type: "toggle-term", id })}
                      className={cn("min-w-11 text-lg", !on && "border-dashed opacity-45")}
                      style={{ color: ink(id) }}
                    >
                      <Tex>{`\\vec{${id}}`}</Tex>
                    </Button>
                  );
                })}
              </div>
            </div>
          )
        : (
            <div className="mt-3 flex items-center gap-3">
              <OperandSelect side={0} value={pair[0]} state={state} dispatch={dispatch} />
              <span aria-hidden className="text-xl">
                <Tex>{info.tex}</Tex>
              </span>
              <OperandSelect side={1} value={pair[1]} state={state} dispatch={dispatch} />
              <Button
                type="button"
                variant="ghost"
                className="ml-auto"
                onClick={() => dispatch({ type: "swap-pair" })}
              >
                <ArrowLeftRightIcon />
                Swap
              </Button>
            </div>
          )}
    </section>
  );
}

function OperandSelect({
  side,
  value,
  state,
  dispatch,
}: {
  side: 0 | 1;
  value: VectorId;
  state: LabState;
  dispatch: Dispatch<LabAction>;
}) {
  return (
    <Select
      value={value}
      onValueChange={(id) => dispatch({ type: "set-pair", side, id: id as VectorId })}
    >
      <SelectTrigger
        aria-label={side === 0 ? "First vector" : "Second vector"}
        className="w-18 text-lg"
        style={{ color: ink(value) }}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {state.vectors.map(({ id }) => (
          <SelectItem key={id} value={id} textValue={id} className="text-lg" style={{ color: ink(id) }}>
            <Tex>{`\\vec{${id}}`}</Tex>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
