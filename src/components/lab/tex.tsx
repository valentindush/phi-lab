import katex from "katex";
import { memo } from "react";
import { cn } from "@/lib/utils";

/**
 * Typeset maths. The LaTeX always comes from our own code, never from user text,
 * so injecting KaTeX's output is safe.
 */
export const Tex = memo(function Tex({
  children,
  display = false,
  className,
}: {
  children: string;
  display?: boolean;
  className?: string;
}) {
  const html = katex.renderToString(children, {
    displayMode: display,
    throwOnError: false,
    output: "htmlAndMathml",
  });
  const Tag = display ? "div" : "span";
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
});

/** A block formula that scrolls sideways instead of breaking the layout. */
export function Formula({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("formula overflow-x-auto overflow-y-hidden py-1", className)} tabIndex={-1}>
      <Tex display>{children}</Tex>
    </div>
  );
}

/** Prose with $inline$ maths. */
export function Prose({ children, className }: { children: string; className?: string }) {
  return (
    <p className={className}>
      {children
        .split("$")
        .map((part, i) => (i % 2 === 1 ? <Tex key={i}>{part}</Tex> : <span key={i}>{part}</span>))}
    </p>
  );
}
