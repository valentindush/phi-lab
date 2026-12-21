import type { Metadata } from "next";
import { Suspense } from "react";
import { ReactionsWorkspace } from "@/components/chemistry/workspace";
import { isMode } from "@/lib/chemistry/problem";

export const metadata: Metadata = {
  title: "Reactions",
  description:
    "Molar mass, balancing equations and reacting amounts, with the atoms drawn and the working shown.",
};

export default function ReactionsPage({ searchParams }: PageProps<"/experiments/reactions">) {
  return (
    <Suspense fallback={<p className="p-5 text-muted-foreground">Setting up the bench…</p>}>
      <Workspace searchParams={searchParams} />
    </Suspense>
  );
}

async function Workspace({ searchParams }: Pick<PageProps<"/experiments/reactions">, "searchParams">) {
  const { mode } = await searchParams;
  const initialMode = isMode(mode) ? mode : "mass";
  return <ReactionsWorkspace key={initialMode} initialMode={initialMode} />;
}
