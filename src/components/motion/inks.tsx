/**
 * In motion, colour means a quantity, wherever it appears: on the bench, in the graphs and in
 * the editor. The path and the moving object are ink.
 */
export const INK = {
  position: "var(--ink-c)",
  velocity: "var(--ink-a)",
  acceleration: "var(--ink-b)",
  path: "var(--ink-r)",
} as const;

/** A symbol set in maths italics without KaTeX, cheap enough to redraw every frame. */
export function Sym({ children }: { children: React.ReactNode }) {
  return <i className="font-[KaTeX_Math] italic">{children}</i>;
}
