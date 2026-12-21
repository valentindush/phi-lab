"use client";

import type { Dispatch } from "react";
import { NumberField } from "@/components/lab/number-field";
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
import { type AngleUnit, formatNumber } from "@/lib/format";
import { RATE_INFO } from "@/lib/motion/circle";
import { NAME, PLAIN_UNIT, symbolOf } from "@/lib/motion/linear";
import {
  type CircleQuestion,
  type Linear,
  type ProjectileQuestion,
  QUANTITIES,
  type Quantity,
  RATES,
  type Rate,
} from "@/lib/motion/problem";
import type { CircleInputs, LinearInputs, MotionAction, ProjectileInputs } from "@/lib/motion/state";
import { cn } from "@/lib/utils";
import { INK } from "./inks";

const QUANTITY_INK: Record<Quantity, string> = {
  s: INK.position,
  u: INK.velocity,
  v: INK.velocity,
  a: INK.acceleration,
  t: "var(--foreground)",
};

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const toDegrees = (rad: number) => (rad * 180) / Math.PI;
const toRadians = (deg: number) => (deg * Math.PI) / 180;

function angleField(unit: AngleUnit) {
  return {
    suffix: unit === "deg" ? "°" : "rad",
    step: unit === "deg" ? 5 : 0.1,
    show: (rad: number) => (unit === "deg" ? toDegrees(rad) : rad),
    read: (n: number) => (unit === "deg" ? toRadians(n) : n),
  };
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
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

// ---------------------------------------------------------------- straight line and free fall

export function LinearEditor({
  mode,
  inputs,
  g,
  found,
  dispatch,
}: {
  mode: "line" | "fall";
  inputs: LinearInputs;
  g: number;
  /** Answers to show in place of the unknowns, once computed. */
  found: Linear | null;
  dispatch: Dispatch<MotionAction>;
}) {
  const symbols = symbolOf(mode);
  const rows = QUANTITIES.filter((q) => !(mode === "fall" && q === "a"));

  return (
    <>
      <Section
        title="What you know"
        hint={mode === "fall" ? "Up is positive, so a downward velocity is negative." : "Forwards is positive."}
      >
        <div className="space-y-2">
          {rows.map((q) => {
            const unknown = inputs.find.includes(q);
            return (
              <div key={q} className="grid grid-cols-[minmax(0,1fr)_10rem] items-center gap-3">
                <span className={cn("text-sm", unknown && "text-muted-foreground")}>{capital(NAME[q])}</span>
                {unknown ? (
                  <div className="flex h-10 items-center justify-between rounded-md border border-dashed border-input px-2 pointer-coarse:h-11">
                    <span style={{ color: QUANTITY_INK[q] }}>
                      <Tex>{symbols[q]}</Tex>
                    </span>
                    <span className="text-sm tabular-nums text-muted-foreground">
                      {found ? `${formatNumber(found[q])} ${PLAIN_UNIT[q]}` : "to find"}
                    </span>
                  </div>
                ) : (
                  <NumberField
                    label={
                      <span style={{ color: QUANTITY_INK[q] }}>
                        <Tex>{symbols[q]}</Tex>
                      </span>
                    }
                    name={capital(NAME[q])}
                    value={inputs.values[q]}
                    suffix={PLAIN_UNIT[q]}
                    min={q === "t" ? 0 : undefined}
                    minMessage="Time can’t run backwards"
                    onChange={(value) => dispatch({ type: "set-linear", quantity: q, value })}
                  />
                )}
              </div>
            );
          })}
          {mode === "fall" && (
            <div className="grid grid-cols-[minmax(0,1fr)_10rem] items-center gap-3">
              <span className="text-sm">
                Gravity <span className="text-muted-foreground">(a = −g)</span>
              </span>
              <NumberField
                label={
                  <span style={{ color: QUANTITY_INK.a }}>
                    <Tex>g</Tex>
                  </span>
                }
                name="Gravity"
                value={g}
                suffix="m/s²"
                min={0}
                minMessage="Gravity pulls down, so g is positive"
                step={0.1}
                onChange={(value) => dispatch({ type: "set-g", value })}
              />
            </div>
          )}
        </div>
      </Section>

      <div className="border-t">
        <Section title="Find" hint="Pick two. The others are what you know.">
          <div role="group" aria-label="Quantities to find" className={cn("grid gap-2", mode === "fall" ? "grid-cols-4" : "grid-cols-5")}>
            {rows.map((q) => {
              const on = inputs.find.includes(q);
              return (
                <Button
                  key={q}
                  type="button"
                  variant="outline"
                  aria-pressed={on}
                  aria-label={`Find the ${NAME[q]}`}
                  onClick={() => dispatch({ type: "set-find", quantity: q })}
                  className={cn(
                    "h-11 text-lg",
                    on && "border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
                  )}
                  style={on ? undefined : { color: QUANTITY_INK[q] }}
                >
                  <Tex>{symbols[q]}</Tex>
                </Button>
              );
            })}
          </div>
        </Section>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- projectile

const PROJECTILE_CHOICES: { value: ProjectileQuestion; label: string }[] = [
  { value: "flight", label: "Whole flight" },
  { value: "time", label: "At a time" },
  { value: "distance", label: "At a distance" },
  { value: "height", label: "At a height" },
];

export function ProjectileEditor({
  inputs,
  g,
  unit,
  dispatch,
}: {
  inputs: ProjectileInputs;
  g: number;
  unit: AngleUnit;
  dispatch: Dispatch<MotionAction>;
}) {
  const { speed, angle, height, question, at } = inputs;
  const angles = angleField(unit);
  const vx = speed * Math.cos(angle);
  const vy = speed * Math.sin(angle);
  const velocity = (tex: string) => (
    <span style={{ color: INK.velocity }}>
      <Tex>{tex}</Tex>
    </span>
  );

  return (
    <>
      <Section title="Launch" hint="Give the speed and angle, or the two components. Each updates the other.">
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label={velocity("v_0")}
            name="Launch speed"
            value={speed}
            suffix="m/s"
            min={0}
            minMessage="Speed can’t be negative. Change the angle instead."
            onChange={(value) => dispatch({ type: "set-launch", part: "speed", value })}
          />
          <NumberField
            label={<Tex>{"\\theta"}</Tex>}
            name="Launch angle above the horizontal"
            value={angles.show(angle)}
            suffix={angles.suffix}
            step={angles.step}
            decimals={2}
            onChange={(n) => dispatch({ type: "set-launch", part: "angle", value: angles.read(n) })}
          />
          <NumberField
            label={velocity("v_{0x}")}
            name="Launch velocity, sideways component"
            value={vx}
            suffix="m/s"
            onChange={(value) => dispatch({ type: "set-launch", part: "vx", value })}
          />
          <NumberField
            label={velocity("v_{0y}")}
            name="Launch velocity, upward component"
            value={vy}
            suffix="m/s"
            onChange={(value) => dispatch({ type: "set-launch", part: "vy", value })}
          />
          <NumberField
            label={<Tex>h</Tex>}
            name="Launch height above the ground"
            value={height}
            suffix="m"
            min={0}
            minMessage="It starts on or above the ground"
            onChange={(value) => dispatch({ type: "set-height", value })}
          />
          <NumberField
            label={
              <span style={{ color: INK.acceleration }}>
                <Tex>g</Tex>
              </span>
            }
            name="Gravity"
            value={g}
            suffix="m/s²"
            min={0}
            minMessage="Gravity pulls down, so g is positive"
            step={0.1}
            onChange={(value) => dispatch({ type: "set-g", value })}
          />
        </div>
      </Section>

      <div className="border-t">
        <Section title="Find">
          <ToggleGroup
            type="single"
            variant="outline"
            value={question}
            onValueChange={(value) => value && dispatch({ type: "set-question", question: value as ProjectileQuestion })}
            className="grid w-full grid-cols-2"
            aria-label="Question"
          >
            {PROJECTILE_CHOICES.map((choice) => (
              <ToggleGroupItem
                key={choice.value}
                value={choice.value}
                className="h-11 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              >
                {choice.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="mt-3 text-sm text-pretty text-muted-foreground">{PROJECTILE_ASKS[question]}</p>
          {question !== "flight" && (
            <div className="mt-2 w-40">
              <NumberField
                key={question}
                label={<Tex>{question === "time" ? "t" : question === "distance" ? "x" : "y"}</Tex>}
                name={question === "time" ? "Time after launch" : question === "distance" ? "Distance along the ground" : "Height above the ground"}
                value={at[question]}
                suffix={question === "time" ? "s" : "m"}
                min={question === "distance" ? undefined : 0}
                minMessage={question === "time" ? "Time can’t run backwards" : "Below the ground"}
                onChange={(value) => dispatch({ type: "set-at", value })}
              />
            </div>
          )}
        </Section>
      </div>
    </>
  );
}

const PROJECTILE_ASKS: Record<ProjectileQuestion, string> = {
  flight: "How far it goes, how high, for how long, and how it lands.",
  time: "Where it is and how it's moving a given time after launch.",
  distance: "How high it is when it has gone a given distance along the ground.",
  height: "When it is at a given height. Often twice: going up and coming down.",
};

// ---------------------------------------------------------------- circular

const CIRCLE_CHOICES: { value: CircleQuestion; label: string }[] = [
  { value: "motion", label: "The motion" },
  { value: "time", label: "At a time" },
];

export function CircleEditor({
  inputs,
  unit,
  dispatch,
}: {
  inputs: CircleInputs;
  unit: AngleUnit;
  dispatch: Dispatch<MotionAction>;
}) {
  const { radius, rate, rateValue, clockwise, start, question, at } = inputs;
  const angles = angleField(unit);
  const info = RATE_INFO[rate];

  return (
    <>
      <Section title="The circle">
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label={<Tex>r</Tex>}
            name="Radius"
            value={radius}
            suffix="m"
            min={0}
            minMessage="A radius can’t be negative"
            onChange={(value) => dispatch({ type: "set-radius", value })}
          />
          <NumberField
            label={<Tex>{"\\theta_0"}</Tex>}
            name="Starting angle, anticlockwise from the x axis"
            value={angles.show(start)}
            suffix={angles.suffix}
            step={angles.step}
            decimals={2}
            onChange={(n) => dispatch({ type: "set-start", value: angles.read(n) })}
          />
        </div>

        <p id="rate-label" className="mt-4 mb-2 text-sm">
          How fast it goes round
        </p>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
          <Select value={rate} onValueChange={(value) => dispatch({ type: "set-rate-kind", rate: value as Rate })}>
            <SelectTrigger aria-labelledby="rate-label" className="w-full pointer-coarse:h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RATES.map((r) => (
                <SelectItem key={r} value={r} textValue={RATE_INFO[r].name}>
                  {RATE_INFO[r].name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <NumberField
            label={
              <span style={{ color: rate === "v" || rate === "omega" ? INK.velocity : undefined }}>
                <Tex>{info.tex}</Tex>
              </span>
            }
            name={info.name}
            value={rateValue}
            suffix={info.plain}
            min={0}
            minMessage="Must be positive. Switch the direction to go the other way."
            onChange={(value) => dispatch({ type: "set-rate", value })}
          />
        </div>

        <ToggleGroup
          type="single"
          variant="outline"
          value={clockwise ? "cw" : "acw"}
          onValueChange={(value) => value && dispatch({ type: "set-direction", clockwise: value === "cw" })}
          className="mt-3 grid w-full grid-cols-2"
          aria-label="Direction"
        >
          <ToggleGroupItem value="acw" className="h-10 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground pointer-coarse:h-11">
            <span aria-hidden>↺</span> Anticlockwise
          </ToggleGroupItem>
          <ToggleGroupItem value="cw" className="h-10 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground pointer-coarse:h-11">
            <span aria-hidden>↻</span> Clockwise
          </ToggleGroupItem>
        </ToggleGroup>
      </Section>

      <div className="border-t">
        <Section title="Find">
          <ToggleGroup
            type="single"
            variant="outline"
            value={question}
            onValueChange={(value) => value && dispatch({ type: "set-question", question: value as CircleQuestion })}
            className="grid w-full grid-cols-2"
            aria-label="Question"
          >
            {CIRCLE_CHOICES.map((choice) => (
              <ToggleGroupItem
                key={choice.value}
                value={choice.value}
                className="h-11 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              >
                {choice.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="mt-3 text-sm text-pretty text-muted-foreground">
            {question === "motion"
              ? "Speed, angular speed, period, frequency and the acceleration towards the centre."
              : "Where it is, and its velocity and acceleration, a given time after the start."}
          </p>
          {question === "time" && (
            <div className="mt-2 w-40">
              <NumberField
                label={<Tex>t</Tex>}
                name="Time after the start"
                value={at}
                suffix="s"
                min={0}
                minMessage="Time can’t run backwards"
                onChange={(value) => dispatch({ type: "set-at", value })}
              />
            </div>
          )}
        </Section>
      </div>
    </>
  );
}
