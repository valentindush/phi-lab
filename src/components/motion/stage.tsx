"use client";

import { type AngleUnit, formatNumber } from "@/lib/format";
import { type Motion, stateAt } from "@/lib/motion/kinematics";
import { plainSymbolOf } from "@/lib/motion/linear";
import type { LinearProblem, MotionProblem } from "@/lib/motion/problem";
import { cn } from "@/lib/utils";
import { CircleScene } from "./circle-scene";
import { type GraphHint, type GraphPanel, Graphs } from "./graphs";
import { INK } from "./inks";
import { PlayBar, usePlayback } from "./playback";
import { ProjectileScene } from "./projectile-scene";
import { TrackScene } from "./track-scene";

export type StageView = "motion" | "graphs";

/**
 * The bench: the motion itself, its graphs against time, and a clock that plays and scrubs both.
 * Before Compute it frames the motion the inputs imply but draws only what you gave.
 */
export function MotionStage({
  problem,
  answer,
  predicted,
  run,
  unit,
  guides,
  view,
  description,
}: {
  problem: MotionProblem;
  /** The computed motion to animate. Null before Compute or when the inputs have changed. */
  answer: Motion | null;
  /** The motion the current inputs imply, used only to frame the plots. */
  predicted: Motion | null;
  run: number;
  unit: AngleUnit;
  guides: string[];
  /** Which half to show on a narrow screen. Wide screens show both. */
  view: StageView;
  description: string;
}) {
  const motion = answer ?? predicted;
  const reveal = answer !== null;
  const duration = motion?.duration ?? 0;
  const playback = usePlayback(reveal ? duration : 0, run);
  const time = reveal ? playback.time : 0;

  const showVectors = guides.includes("vectors");
  const showDots = guides.includes("dots");
  const sideways = problem.mode === "fall" || problem.mode === "circle";

  const scene = (() => {
    switch (problem.mode) {
      case "line":
      case "fall":
        return (
          <TrackScene
            vertical={problem.mode === "fall"}
            motion={motion}
            reveal={reveal}
            time={time}
            given={problem.given}
            showVectors={showVectors}
            showDots={showDots}
            description={description}
          />
        );
      case "projectile":
        return (
          <ProjectileScene
            problem={problem}
            motion={motion}
            reveal={reveal}
            time={time}
            unit={unit}
            showVectors={showVectors}
            showComponents={guides.includes("components")}
            showDots={showDots}
            description={description}
          />
        );
      case "circle":
        return (
          <CircleScene
            problem={problem}
            motion={motion}
            reveal={reveal}
            time={time}
            unit={unit}
            showVectors={showVectors}
            showDots={showDots}
            description={description}
          />
        );
    }
  })();

  return (
    <div className="absolute inset-0 flex flex-col">
      <div className={cn("flex min-h-0 flex-1 flex-col", sideways && "lg:flex-row")}>
        <div
          className={cn(
            "relative min-h-0 min-w-0 flex-1",
            SCENE_SHARE[problem.mode],
            view === "graphs" && "max-lg:hidden",
          )}
        >
          {scene}
        </div>
        <div
          className={cn(
            "relative min-h-0 min-w-0 flex-1 border-border lg:border-t",
            sideways && "lg:border-t-0 lg:border-l",
            view === "motion" && "max-lg:hidden",
          )}
        >
          <Graphs
            panels={panelsFor(problem, motion)}
            duration={duration || timeHint(problem) || 1}
            time={time}
            reveal={reveal}
            moments={motion?.moments ?? []}
          />
        </div>
      </div>
      <PlayBar playback={playback} duration={duration} enabled={reveal && duration > 0} />
    </div>
  );
}

/** How much of the bench the motion gets on a wide screen; the graphs take the rest. */
const SCENE_SHARE = {
  line: "lg:flex-none lg:basis-[30%]",
  fall: "lg:flex-none lg:basis-[38%]",
  projectile: "lg:flex-none lg:basis-[58%]",
  circle: "lg:flex-none lg:basis-[50%]",
} as const;

/** A time to put on the axis before anything is computed. */
const timeHint = (problem: MotionProblem) =>
  problem.mode === "line" || problem.mode === "fall" ? problem.given.t : undefined;

function panelsFor(problem: MotionProblem, motion: Motion | null): GraphPanel[] {
  const at = (pick: (t: number) => number) => (motion ? pick : null);
  const path = motion?.path;
  const p = (t: number) => stateAt(path!, t);

  switch (problem.mode) {
    case "line":
    case "fall": {
      const vertical = problem.mode === "fall";
      const pos = (t: number) => (vertical ? p(t).p.y : p(t).p.x);
      const vel = (t: number) => (vertical ? p(t).v.y : p(t).v.x);
      const acc = (t: number) => (vertical ? p(t).a.y : p(t).a.x);
      const hints = linearHints(problem);
      const sym = plainSymbolOf(problem.mode);
      return [
        {
          key: "position",
          symbol: vertical ? "y" : "x",
          unit: "m",
          color: INK.position,
          at: at(pos),
          slope: motion ? vel : undefined,
          slopeColor: INK.velocity,
          hints: hints.position,
        },
        {
          key: "velocity",
          symbol: "v",
          unit: "m/s",
          color: INK.velocity,
          at: at(vel),
          area: sym.s,
          hints: hints.velocity,
        },
        {
          key: "acceleration",
          symbol: "a",
          unit: "m/s²",
          color: INK.acceleration,
          at: at(acc),
          hints: hints.acceleration,
        },
      ];
    }

    case "projectile": {
      const moment: GraphHint[] =
        problem.question === "time" && problem.at !== null
          ? [{ kind: "moment", t: problem.at, label: `t = ${short(problem.at)}` }]
          : [];
      return [
        {
          key: "x",
          symbol: "x",
          unit: "m",
          color: INK.position,
          at: at((t) => p(t).p.x),
          hints: [
            ...moment,
            ...(problem.question === "distance" && problem.at !== null
              ? [{ kind: "level" as const, value: problem.at, label: `x = ${short(problem.at)}` }]
              : []),
          ],
        },
        {
          key: "y",
          symbol: "y",
          unit: "m",
          color: INK.position,
          at: at((t) => p(t).p.y),
          slope: motion ? (t) => p(t).v.y : undefined,
          slopeColor: INK.velocity,
          hints: [
            ...moment,
            ...(problem.question === "height" && problem.at !== null
              ? [{ kind: "level" as const, value: problem.at, label: `y = ${short(problem.at)}` }]
              : []),
          ],
        },
        {
          key: "vx",
          symbol: (
            <>
              v<sub>x</sub>
            </>
          ),
          unit: "m/s",
          color: INK.velocity,
          at: at((t) => p(t).v.x),
          hints: moment,
        },
        {
          key: "vy",
          symbol: (
            <>
              v<sub>y</sub>
            </>
          ),
          unit: "m/s",
          color: INK.velocity,
          at: at((t) => p(t).v.y),
          hints: moment,
        },
      ];
    }

    case "circle": {
      const moment: GraphHint[] =
        problem.question === "time" && problem.at !== null
          ? [{ kind: "moment", t: problem.at, label: `t = ${short(problem.at)}` }]
          : [];
      return [
        { key: "x", symbol: "x", unit: "m", color: INK.position, at: at((t) => p(t).p.x), hints: moment },
        { key: "y", symbol: "y", unit: "m", color: INK.position, at: at((t) => p(t).p.y), hints: moment },
      ];
    }
  }
}

/** Every given value becomes a guide on its graph: a level, a point, or a moment in time. */
function linearHints({ mode, given }: LinearProblem) {
  const { s, u, v, a, t } = given;
  const sym = plainSymbolOf(mode);
  const position: GraphHint[] = [];
  const velocity: GraphHint[] = [];
  const acceleration: GraphHint[] = [];

  if (t !== undefined) {
    for (const list of [position, velocity, acceleration]) list.push({ kind: "moment", t, label: `t = ${short(t)}` });
  }
  if (s !== undefined) {
    position.push({ kind: "level", value: s, label: `${sym.s} = ${short(s)}` });
    if (t !== undefined) position.push({ kind: "point", t, value: s });
  }
  position.push({ kind: "point", t: 0, value: 0 });
  if (u !== undefined) velocity.push({ kind: "point", t: 0, value: u });
  if (v !== undefined) {
    velocity.push({ kind: "level", value: v, label: `v = ${short(v)}` });
    if (t !== undefined) velocity.push({ kind: "point", t, value: v });
  }
  if (a !== undefined) acceleration.push({ kind: "level", value: a, label: `a = ${short(a)}` });
  return { position, velocity, acceleration };
}

const short = (value: number) => formatNumber(value, 2);
