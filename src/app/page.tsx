import Link from "next/link";
import { Tex } from "@/components/lab/tex";
import { ModeFigure } from "@/components/motion/mode-figure";
import { OperationFigure } from "@/components/vectors/operation-figure";
import { experimentPath } from "@/lib/experiments";
import { MODE_INFO, MODES } from "@/lib/motion/problem";
import { OPERATION_INFO, OPERATIONS } from "@/lib/vectors/problem";

const VECTORS = experimentPath("vectors");
const MOTION = experimentPath("motion");

const FOCUS = "rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="px-5 pt-14 pb-12 sm:px-10 lg:pt-20 lg:pb-16">
        <h1 className="max-w-[18ch] text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-6xl">
          Physics you can pick up and move
        </h1>
        <p className="mt-5 max-w-[52ch] text-lg text-pretty text-muted-foreground">
          Set up an experiment, change the numbers, and watch what happens. Then read the working,
          line by line.
        </p>
      </div>

      <div className="pad flex-1 border-t">
        <Experiment
          id="vectors"
          title="Vectors"
          href={VECTORS}
          blurb="In two and three dimensions. Pick an operation to start."
          items={OPERATIONS.map((op) => {
            const { name, tex, gives } = OPERATION_INFO[op];
            return {
              key: op,
              href: `${VECTORS}?op=${op}`,
              figure: <OperationFigure op={op} className={FIGURE} />,
              name: (
                <>
                  {name}
                  <Tex className="font-normal">{`\\vec{A} ${tex} \\vec{B}`}</Tex>
                </>
              ),
              caption: `Gives ${gives}`,
            };
          })}
        />
        <Experiment
          id="motion"
          title="Motion"
          href={MOTION}
          blurb="Watch it move, scrub through time, and read the graphs."
          items={MODES.map((mode) => ({
            key: mode,
            href: `${MOTION}?mode=${mode}`,
            figure: <ModeFigure mode={mode} className={FIGURE} />,
            name: MODE_INFO[mode].name,
            caption: MODE_INFO[mode].summary,
          }))}
        />
      </div>
    </div>
  );
}

const FIGURE = "w-full max-w-80 transition-transform duration-300 ease-out group-hover:-translate-y-1";

function Experiment({
  id,
  title,
  href,
  blurb,
  items,
}: {
  id: string;
  title: string;
  href: string;
  blurb: string;
  items: { key: string; href: string; figure: React.ReactNode; name: React.ReactNode; caption: string }[];
}) {
  const heading = `${id}-heading`;
  return (
    <section aria-labelledby={heading} className="border-b last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 px-5 pt-8 sm:px-10">
        <h2 id={heading} className="text-2xl font-semibold">
          <Link href={href} className={`${FOCUS} rounded-sm underline-offset-4 hover:underline`}>
            {title}
          </Link>
        </h2>
        <p className="text-muted-foreground">{blurb}</p>
      </div>

      <ul className="grid grid-cols-1 gap-x-6 gap-y-4 px-5 pt-4 pb-14 sm:grid-cols-2 sm:px-10 lg:grid-cols-4">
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
