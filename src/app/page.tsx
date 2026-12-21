import Link from "next/link";
import { ReactionFigure } from "@/components/chemistry/mode-figure";
import { Tex } from "@/components/lab/tex";
import { ModeFigure } from "@/components/motion/mode-figure";
import { OperationFigure } from "@/components/vectors/operation-figure";
import { MODE_INFO as REACTION_INFO, MODES as REACTION_MODES } from "@/lib/chemistry/problem";
import { type Experiment, type ExperimentSlug, experimentPath, experimentsIn, SUBJECTS } from "@/lib/experiments";
import { MODE_INFO, MODES } from "@/lib/motion/problem";
import { OPERATION_INFO, OPERATIONS } from "@/lib/vectors/problem";

const FOCUS = "rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";
const FIGURE = "w-full max-w-80 transition-transform duration-300 ease-out group-hover:-translate-y-1";

interface Item {
  key: string;
  href: string;
  figure: React.ReactNode;
  name: React.ReactNode;
  caption: string;
}

/** The ways into each experiment, each with its own drawing. */
const ITEMS: Record<ExperimentSlug, () => Item[]> = {
  vectors: () =>
    OPERATIONS.map((op) => {
      const { name, tex, gives } = OPERATION_INFO[op];
      return {
        key: op,
        href: `${experimentPath("vectors")}?op=${op}`,
        figure: <OperationFigure op={op} className={FIGURE} />,
        name: (
          <>
            {name}
            <Tex className="font-normal">{`\\vec{A} ${tex} \\vec{B}`}</Tex>
          </>
        ),
        caption: `Gives ${gives}`,
      };
    }),
  motion: () =>
    MODES.map((mode) => ({
      key: mode,
      href: `${experimentPath("motion")}?mode=${mode}`,
      figure: <ModeFigure mode={mode} className={FIGURE} />,
      name: MODE_INFO[mode].name,
      caption: MODE_INFO[mode].summary,
    })),
  reactions: () =>
    REACTION_MODES.map((mode) => ({
      key: mode,
      href: `${experimentPath("reactions")}?mode=${mode}`,
      figure: <ReactionFigure mode={mode} className={FIGURE} />,
      name: REACTION_INFO[mode].name,
      caption: REACTION_INFO[mode].summary,
    })),
};

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="px-5 pt-14 pb-12 sm:px-10 lg:pt-20 lg:pb-16">
        <h1 className="max-w-[18ch] text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-6xl">
          Science you can pick up and move
        </h1>
        <p className="mt-5 max-w-[52ch] text-lg text-pretty text-muted-foreground">
          Set up an experiment, change the numbers, and watch what happens. Then read the working,
          line by line.
        </p>
      </div>

      <div className="pad flex-1 border-t lg:grid lg:grid-cols-[13rem_minmax(0,1fr)]">
        <Contents />
        <div>
          {SUBJECTS.map((subject) => (
            <section
              key={subject.id}
              id={subject.id}
              aria-labelledby={`${subject.id}-heading`}
              className="scroll-mt-14 border-b last:border-b-0"
            >
              <header className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b bg-background/70 px-5 pt-9 pb-5 sm:px-10">
                <h2 id={`${subject.id}-heading`} className="text-3xl font-semibold tracking-tight sm:text-4xl">
                  {subject.name}
                </h2>
                <p className="text-muted-foreground">{subject.blurb}</p>
              </header>
              {experimentsIn(subject.id).map((experiment) => (
                <ExperimentBlock key={experiment.slug} experiment={experiment} />
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * The lab's table of contents: subjects, and the experiments in each. A column that stays in
 * view on a wide screen; a row of subjects to jump between on a narrow one.
 */
function Contents() {
  return (
    <nav aria-label="Contents" className="border-b bg-background/70 lg:border-r lg:border-b-0">
      <ol className="flex gap-x-6 overflow-x-auto px-5 py-3 sm:px-10 lg:sticky lg:top-14 lg:flex-col lg:gap-y-7 lg:px-6 lg:py-9">
        {SUBJECTS.map((subject) => (
          <li key={subject.id} className="shrink-0">
            <a href={`#${subject.id}`} className={`${FOCUS} rounded-sm font-semibold underline-offset-4 hover:underline`}>
              {subject.name}
            </a>
            <ul className="mt-2 space-y-1.5 max-lg:hidden">
              {experimentsIn(subject.id).map((e) => (
                <li key={e.slug}>
                  <a
                    href={`#${e.slug}`}
                    className={`${FOCUS} block rounded-sm text-muted-foreground transition-colors hover:text-foreground`}
                  >
                    {e.name}
                  </a>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function ExperimentBlock({ experiment }: { experiment: Experiment }) {
  const heading = `${experiment.slug}-heading`;
  const items = ITEMS[experiment.slug as ExperimentSlug]();
  return (
    <section id={experiment.slug} aria-labelledby={heading} className="scroll-mt-14 border-b last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 px-5 pt-8 sm:px-10">
        <h3 id={heading} className="text-2xl font-semibold">
          <Link href={experimentPath(experiment.slug)} className={`${FOCUS} rounded-sm underline-offset-4 hover:underline`}>
            {experiment.name}
          </Link>
        </h3>
        <p className="text-muted-foreground">{experiment.blurb}</p>
      </div>

      <ul className="grid grid-cols-1 gap-x-6 gap-y-4 px-5 pt-4 pb-14 sm:grid-cols-2 sm:px-10 lg:grid-cols-3 2xl:grid-cols-4">
        {items.map((item) => (
          <li key={item.key}>
            <Link href={item.href} className={`group block ${FOCUS}`}>
              {item.figure}
              <span className="flex items-baseline gap-3 text-lg font-semibold underline-offset-4 group-hover:underline">
                {item.name}
              </span>
              <span className="text-muted-foreground">{item.caption}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
