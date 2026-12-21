import Link from "next/link";
import { SubjectNav } from "@/components/lab/subject-nav";
import { Tex } from "@/components/lab/tex";
import { ThemeToggle } from "@/components/lab/theme-toggle";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-4 border-b bg-background px-5 sm:gap-6">
      <Link
        href="/"
        aria-label="phi-lab home"
        className="flex shrink-0 items-baseline rounded-sm text-lg leading-none font-semibold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span aria-hidden className="text-2xl leading-none">
          <Tex>{"\\varphi"}</Tex>
        </span>
        <span aria-hidden>-lab</span>
      </Link>
      <SubjectNav />
      <ThemeToggle className="-mr-2 ml-auto shrink-0" />
    </header>
  );
}
