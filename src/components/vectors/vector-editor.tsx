"use client";

import { XIcon } from "lucide-react";
import type { Dispatch } from "react";
import { NumberField } from "@/components/lab/number-field";
import { Tex } from "@/components/lab/tex";
import { Button } from "@/components/ui/button";
import type { AngleUnit } from "@/lib/format";
import { type Dimension, toDegrees, toRadians } from "@/lib/vectors/math";
import { type Component, type LabAction, type LabVector, polarIn, valueIn } from "@/lib/vectors/state";
import { cn } from "@/lib/utils";
import { ink } from "./plot-types";

/** Components and magnitude with angles, side by side. Editing either updates the other. */
export function VectorEditor({
  vector,
  dim,
  unit,
  removable,
  onFocus,
  dispatch,
}: {
  vector: LabVector;
  dim: Dimension;
  unit: AngleUnit;
  removable: boolean;
  onFocus: () => void;
  dispatch: Dispatch<LabAction>;
}) {
  const { id } = vector;
  const value = valueIn(vector, dim);
  const polar = polarIn(vector, dim);
  const axes: Component[] = dim === 2 ? ["x", "y"] : ["x", "y", "z"];
  const decimals = dim === 2 ? 3 : 2;
  const columns = dim === 2 ? "grid-cols-2" : "grid-cols-3";

  const show = (rad: number) => (unit === "deg" ? toDegrees(rad) : rad);
  const read = (n: number) => (unit === "deg" ? toRadians(n) : n);
  const angleField = { suffix: unit === "deg" ? "°" : undefined, step: unit === "deg" ? 5 : 0.1 };

  return (
    <fieldset className="py-4">
      <div className="mb-2 flex h-7 items-center justify-between">
        <legend className="contents">
          <span className="flex items-center gap-2 text-xl leading-none" style={{ color: ink(id) }}>
            <span className="sr-only">Vector {id}</span>
            <span aria-hidden>
              <Tex>{`\\vec{${id}}`}</Tex>
            </span>
            <ArrowSwatch />
          </span>
        </legend>
        {removable && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove vector ${id}`}
            onClick={() => dispatch({ type: "remove-vector", id })}
          >
            <XIcon />
          </Button>
        )}
      </div>

      <div className={cn("grid gap-2", columns)}>
        {axes.map((part) => (
          <NumberField
            decimals={decimals}
            key={part}
            label={<Tex>{`${id}_${part}`}</Tex>}
            name={`${id}, ${part} component`}
            value={value[part]}
            onFocus={onFocus}
            onChange={(n) => dispatch({ type: "set-component", id, part, value: n })}
          />
        ))}
        <NumberField
          decimals={decimals}
          label={<Tex>{`|\\vec{${id}}|`}</Tex>}
          name={`${id}, magnitude`}
          value={polar.mag}
          min={0}
          minMessage="Can’t be negative. Turn the angle by 180° instead."
          onFocus={onFocus}
          onChange={(n) => dispatch({ type: "set-polar", id, part: "mag", value: n })}
        />
        <NumberField
          decimals={decimals}
          label={<Tex>{"\\theta"}</Tex>}
          name={`${id}, angle from the x axis`}
          value={show(polar.theta)}
          onFocus={onFocus}
          onChange={(n) => dispatch({ type: "set-polar", id, part: "theta", value: read(n) })}
          {...angleField}
        />
        {dim === 3 && (
          <NumberField
            decimals={decimals}
            label={<Tex>{"\\phi"}</Tex>}
            name={`${id}, angle from the z axis`}
            value={show(polar.phi)}
            onFocus={onFocus}
            onChange={(n) => dispatch({ type: "set-polar", id, part: "phi", value: read(n) })}
            {...angleField}
          />
        )}
      </div>
    </fieldset>
  );
}

function ArrowSwatch() {
  return (
    <svg aria-hidden width="30" height="10" viewBox="0 0 30 10">
      <path d="M0 5H21" stroke="currentColor" strokeWidth="2.5" />
      <path d="M30 5L19 0.5V9.5Z" fill="currentColor" />
    </svg>
  );
}
