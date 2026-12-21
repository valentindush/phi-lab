import Link from "next/link";
import { Tex } from "@/components/lab/tex";
import { ThemeToggle } from "@/components/lab/theme-toggle";
import { EXPERIMENTS, experimentPath } from "@/lib/experiments";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-6 border-b bg-background px-5">
      <Link
        href="/"
        aria-label="phi-lab home"
        className="flex items-baseline rounded-sm text-lg leading-none font-semibold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span aria-hidden className="text-2xl leading-none">
          <Tex>{"\\varphi"}</Tex>
        </span>
        <span aria-hidden>-lab</span>
      </Link>
      <nav aria-label="Experiments" className="flex items-center gap-5">
        {EXPERIMENTS.map(({ slug, name }) => (
          <Link
            key={slug}
            href={experimentPath(slug)}
            className="rounded-sm py-2 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {name}
          </Link>
        ))}
      </nav>
      <ThemeToggle className="-mr-2 ml-auto" />
    </header>
  );
}
