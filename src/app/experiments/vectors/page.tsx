import type { Metadata } from "next";
import { Suspense } from "react";
import { VectorWorkspace } from "@/components/vectors/workspace";
import { isOperation } from "@/lib/vectors/problem";

export const metadata: Metadata = {
  title: "Vectors",
  description:
    "Add, subtract, and take dot and cross products of vectors in 2D and 3D, with the working shown.",
};

export default function VectorsPage({ searchParams }: PageProps<"/experiments/vectors">) {
  return (
    <Suspense fallback={<p className="p-5 text-muted-foreground">Setting up the bench…</p>}>
      <Workspace searchParams={searchParams} />
    </Suspense>
  );
}

async function Workspace({ searchParams }: Pick<PageProps<"/experiments/vectors">, "searchParams">) {
  const { op } = await searchParams;
  const initialOp = isOperation(op) ? op : "add";
  return <VectorWorkspace key={initialOp} initialOp={initialOp} />;
}
