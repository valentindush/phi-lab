import type { Metadata } from "next";
import { Suspense } from "react";
import { MotionWorkspace } from "@/components/motion/workspace";
import { isMode } from "@/lib/motion/problem";

export const metadata: Metadata = {
  title: "Motion",
  description:
    "Straight-line motion, free fall, projectiles and circular motion, animated with graphs and the working shown.",
};

export default function MotionPage({ searchParams }: PageProps<"/experiments/motion">) {
  return (
    <Suspense fallback={<p className="p-5 text-muted-foreground">Setting up the bench…</p>}>
      <Workspace searchParams={searchParams} />
    </Suspense>
  );
}

async function Workspace({ searchParams }: Pick<PageProps<"/experiments/motion">, "searchParams">) {
  const { mode } = await searchParams;
  const initialMode = isMode(mode) ? mode : "line";
  return <MotionWorkspace key={initialMode} initialMode={initialMode} />;
}
