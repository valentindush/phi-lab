# phi-lab

A virtual science lab, for physics and chemistry so far. Set up an experiment, change the numbers,
and see the working behind what happens.

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

| Command          | What it does                                    |
| ---------------- | ----------------------------------------------- |
| `pnpm test`      | Tests for the maths, the working and the state  |
| `pnpm typecheck` | Generate route types, then `tsc`                |
| `pnpm lint`      | ESLint                                          |
| `pnpm build`     | Production build                                |

## Experiments

Experiments are grouped by subject. The home page has a section for each subject, with a contents
column to jump between them. The header has one menu per subject.

### Physics: Vectors (`/experiments/vectors`)

Add, subtract, dot and cross products in 2D and 3D, with up to five vectors.

- Enter components, or magnitude and angles. Each updates the other. In 2D you can also drag the tips.
- Press Compute (or Enter) to draw the construction and show the working, line by line.
- `?op=add|subtract|dot|cross` opens the page on that operation.

Angle conventions: θ is measured anticlockwise from +x in the xy-plane. φ is measured down from +z.

### Physics: Motion (`/experiments/motion`)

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

### Chemistry: Reactions (`/experiments/reactions`)

Three calculations, with the atoms drawn:

| Mode             | You give                                   | You find                                                   |
| ---------------- | ------------------------------------------ | ---------------------------------------------------------- |
| Molar mass       | a formula, and optionally a sample         | M, the mass share of each element, and moles and particles |
| Balancing        | an equation, with or without numbers       | the smallest whole numbers that balance it                 |
| Reacting amounts | an equation and what you have, or a target | the limiting reactant, what forms and what's left over     |

- Formulas can have brackets (`Ca(OH)2`, `[Cu(NH3)4]SO4`), hydrates (`CuSO4.5H2O`), charges
  (`Fe^3+`, `SO4^2-`), states (`NaCl(aq)`) and electrons (`e^-`). Unicode such as `H₂O` and `Fe³⁺`
  works too.
- Balancing solves for the numbers exactly, as fractions, and charge has to balance as well as
  atoms. Type your own numbers in front to test them: the atom count updates as you type.
- Equations that can't be balanced say why: an element on one side only, a substance on the wrong
  side, a substance that takes no part, or two reactions written as one.
- Reacting amounts balances the equation for you, then runs the reaction as bars that drain and
  fill. Reactants can be in g, kg or mol, or marked "in excess".
- `?mode=mass|balance|amounts` opens the page on that calculation.

Atomic masses are IUPAC's conventional values. Elements with no stable isotope use the mass number
of their longest-lived isotope.

## How it fits together

```
src/lib/experiments.ts        subjects and experiments, read by the header and home page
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
src/lib/chemistry/
  elements.ts                 the periodic table: symbols, names, atomic masses
  formula.ts, equation.ts     reading what was typed, and typesetting it
  fraction.ts                 exact fractions and the null space, for balancing
  mass.ts, balance.ts,
  amounts.ts                  one solver per mode: the numbers and the working
  state.ts                    reducer: every mode's inputs, and which answer is current
  concepts.ts, examples.ts    teaching text and ready-made situations
src/components/vectors/       plot-2d (SVG), plot-3d (three.js), editor, solution panel
src/components/motion/        stage (scene, graphs, playback), one scene per mode, editors
src/components/chemistry/     atoms and molecule clusters, one stage per mode, editors
src/components/lab/           pieces any experiment can use: the page shell, solution view,
                              squared-paper plotting, Tex, NumberField, header and subject menus
```

Colour is reserved for meaning. In vectors each vector has an ink; in motion each quantity does
(position ochre, velocity blue, acceleration vermilion); in chemistry each element does, following
model-kit colours where the palette allows (carbon black, oxygen red, nitrogen blue). The inks are
the `--ink-*` variables in `src/app/globals.css`, and they must stay hex because the 3D plot passes
them to WebGL.

## Adding an experiment

1. Create `src/app/experiments/<slug>/page.tsx`.
2. Add it to `EXPERIMENTS` in `src/lib/experiments.ts`, with its subject. That puts it in the
   header menu and on the home page. A new subject goes in `SUBJECTS` in the same file.
3. Give it its ways in, with a drawing each, in `ITEMS` in `src/app/page.tsx`.

Keep the science in `src/lib/<slug>/` as pure functions with tests, separate from the drawing.
Build the page on `LabShell` and `SolutionView` from `src/components/lab/`, so every experiment
lays out and explains its answers the same way.
