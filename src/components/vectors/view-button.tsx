import { cn } from "@/lib/utils";

/** Small control that sits on top of a plot. */
export function ViewButton({
  label,
  className,
  children,
  onClick,
}: {
  /** Needed when the visible text is only a symbol. */
  label?: string;
  className?: string;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "grid h-8 min-w-8 place-items-center rounded-md border border-border bg-background px-2 text-sm leading-none text-foreground transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none pointer-coarse:h-11 pointer-coarse:min-w-11",
        className,
      )}
    >
      {children}
    </button>
  );
}
