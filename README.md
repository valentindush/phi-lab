# phi-lab

A virtual physics lab. Set up an experiment, change the numbers, and see the maths behind what happens.

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

| Command          | What it does                      |
| ---------------- | --------------------------------- |
| `pnpm test`      | Physics, working and state tests  |
| `pnpm typecheck` | Generate route types, then `tsc`  |
| `pnpm lint`      | ESLint                            |
| `pnpm build`     | Production build                  |

## Experiments

### Vectors (`/experiments/vectors`)

Add, subtract, dot and cross products in 2D and 3D, with up to five vectors.

- Enter components, or magnitude and angles. Each updates the other. In 2D you can also drag the tips.
- Press Compute (or Enter) to draw the construction and show the working, line by line.
- `?op=add|subtract|dot|cross` opens the page on that operation.

Angle conventions: θ is measured anticlockwise from +x in the xy-plane. φ is measured down from +z.

### Motion (`/experiments/motion`)

Four kinds of motion, each animated with graphs against time:

| Mode          | You give                                     | You can find                                  |
| ------------- | -------------------------------------------- | --------------------------------------------- |
| Straight line | any three of Δx, v₀, v, a, t                 | the other two                                 |
| Free fall     | any two of Δy, v₀, v, t (a = −g)             | the other two                                 |
| Projectile    | launch speed and angle (or components), h, g | the whole flight, or the state at a t, x or y |
| Circular      | radius, one of v, ω, T, f, direction, θ₀     | all the rates and a_c, or the state at a t    |

- Before Compute, the graphs show what you gave as dashed guides. After it, the motion plays.
  Pause or scrub it with the time slider.
- Numbers with no answer (a car that stops before the line, a ball that never gets that high)
  get an explanation instead, with the working up to the point where it breaks.
- When two answers exist (passing a height on the way up and down), the first is shown and the
  second is named.
- `?mode=line|fall|projectile|circle` opens the page on that kind of motion.

Conventions: forwards and up are positive. Air resistance is ignored.

## How it fits together

```
src/lib/experiments.ts        list of experiments, read by the header
src/lib/format.ts             number and angle formatting for text, inputs and LaTeX
src/lib/working.ts            the shape of a worked answer: steps, facts, concept
src/lib/vectors/
  math.ts                     pure vector maths, always in radians
  solve.ts                    the answer and its step-by-step working, as LaTeX
  scene.ts                    the geometry that explains an answer, shared by both plots
  state.ts                    reducer: inputs, operation, and which answer is current
  concepts.ts, examples.ts    teaching text and ready-made situations
src/lib/motion/
  kinematics.ts               position, velocity and acceleration at any time
  linear.ts, projectile.ts,
  circle.ts                   one solver per mode: the numbers and the working
  state.ts                    reducer: every mode's inputs, and which answer is current
  concepts.ts, examples.ts    teaching text and ready-made situations
src/components/vectors/       plot-2d (SVG), plot-3d (three.js), editor, solution panel
src/components/motion/        stage (scene, graphs, playback), one scene per mode, editors
src/components/lab/           pieces any experiment can use: the page shell, solution view,
                              squared-paper plotting, Tex, NumberField, header
```

Colour is reserved for meaning. In vectors each vector has an ink; in motion each quantity does
(position ochre, velocity blue, acceleration vermilion). The inks are the `--ink-*` variables in
`src/app/globals.css`, and they must stay hex because the 3D plot passes them to WebGL.

## Adding an experiment

1. Create `src/app/experiments/<slug>/page.tsx`.
2. Add it to `EXPERIMENTS` in `src/lib/experiments.ts`, which puts it in the header.
3. Give it a section on the home page in `src/app/page.tsx`.

Keep the physics in `src/lib/<slug>/` as pure functions with tests, separate from the drawing.
Build the page on `LabShell` and `SolutionView` from `src/components/lab/`, so every experiment
lays out and explains its answers the same way.
