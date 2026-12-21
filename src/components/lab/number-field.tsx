"use client";

import { type KeyboardEvent, useId, useState } from "react";
import { formatInput, parseNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const LIMIT = 1e9;

/**
 * A number input that reports every valid keystroke, so the plot can follow along.
 * Half-typed text ("-", "1.") stays in the field and is not reported.
 * Up and Down step by 1; Shift makes it 10, Alt makes it 0.1.
 */
export function NumberField({
  label,
  name,
  value,
  onChange,
  onFocus,
  min = -LIMIT,
  minMessage,
  max = LIMIT,
  suffix,
  step = 1,
  decimals = 3,
}: {
  /** Visible symbol. */
  label: React.ReactNode;
  /** Spoken name, such as "A, x component". */
  name: string;
  value: number;
  onChange: (value: number) => void;
  onFocus?: () => void;
  min?: number;
  minMessage?: string;
  /** Largest size accepted. Plots need a limit; counts of particles go far beyond it. */
  max?: number;
  suffix?: string;
  step?: number;
  /** Places to show at rest. Focusing the field shows more. */
  decimals?: number;
}) {
  const id = useId();
  /** Text being edited. Null when the field simply shows `value`. */
  const [draft, setDraft] = useState<string | null>(null);

  const parsed = draft === null ? value : parseNumber(draft);
  const error =
    draft === null || draft.trim() === "" || /^[+\-−]?[.,]?$/.test(draft.trim())
      ? null
      : parsed === null
        ? "Numbers only"
        : parsed < min
          ? (minMessage ?? `At least ${min}`)
          : Math.abs(parsed) > max
            ? max === LIMIT
              ? "Too large to plot"
              : "Too large"
            : null;

  function change(text: string) {
    setDraft(text);
    const next = parseNumber(text);
    if (next !== null && next >= min && Math.abs(next) <= max) onChange(next);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const size = step * (e.shiftKey ? 10 : e.altKey ? 0.1 : 1);
    const next = value + (e.key === "ArrowUp" ? size : -size);
    const rounded = Number(Math.min(max, Math.max(min, next)).toPrecision(12));
    setDraft(formatInput(rounded));
    onChange(rounded);
  }

  return (
    <div className="min-w-0">
      <div
        className={cn(
          "flex h-10 items-center rounded-md border border-input bg-field transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 pointer-coarse:h-11",
          error && "border-destructive focus-within:border-destructive focus-within:ring-destructive/25",
        )}
      >
        <label htmlFor={id} className="shrink-0 cursor-text pl-2 text-[0.9375rem] text-muted-foreground">
          <span aria-hidden>{label}</span>
          <span className="sr-only">{name}</span>
        </label>
        <input
          id={id}
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          className="h-full w-full min-w-0 bg-transparent px-1.5 text-right text-base tabular-nums outline-none"
          value={draft ?? formatInput(value, decimals)}
          aria-invalid={error !== null}
          aria-describedby={error ? `${id}-error` : undefined}
          onFocus={(e) => {
            const input = e.target;
            setDraft(formatInput(value));
            requestAnimationFrame(() => input.select());
            onFocus?.();
          }}
          onChange={(e) => change(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => setDraft(null)}
        />
        {suffix && (
          <span aria-hidden className="shrink-0 pr-2 text-sm text-muted-foreground">
            {suffix}
          </span>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
