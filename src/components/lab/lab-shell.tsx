"use client";

import { ChevronDownIcon } from "lucide-react";
import type { FormEvent, ReactNode, RefObject } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";

/** Segments in the small toggle groups at the top of the inputs. */
export const SEGMENT =
  "px-3 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground pointer-coarse:h-11";

/**
 * The bench every experiment sits on. Inputs on the left, the plot in the middle, the answer on
 * the right. On a phone they stack, with the plot pinned under the header while you type.
 */
export function LabShell({
  title,
  onCompute,
  controls,
  computeBar,
  toolbar,
  plot,
  solution,
  solutionRef,
}: {
  title: string;
  onCompute: () => void;
  controls: ReactNode;
  computeBar: ReactNode;
  toolbar: ReactNode;
  plot: ReactNode;
  solution: ReactNode;
  solutionRef: RefObject<HTMLElement | null>;
}) {
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    onCompute();
  }

  return (
    <div className="flex flex-1 flex-col lg:grid lg:h-[calc(100svh-3.5rem)] lg:flex-none lg:grid-cols-[21.5rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,3fr)_minmax(0,2fr)] xl:grid-cols-[21.5rem_minmax(0,1fr)_25rem] xl:grid-rows-1">
      <h1 className="sr-only">{title}</h1>

      <form
        onSubmit={onSubmit}
        className="order-2 flex min-h-0 flex-col border-border lg:order-none lg:row-span-2 lg:border-r xl:row-span-1"
      >
        <div className="flex-1 px-5 lg:overflow-y-auto">{controls}</div>
        <div className="sticky bottom-0 z-10 border-t bg-background px-5 py-4 lg:static">
          {computeBar}
        </div>
      </form>

      <section
        aria-label="Plot"
        className="sticky top-14 z-20 order-1 flex h-[46svh] flex-col border-b bg-sheet lg:static lg:order-none lg:h-auto lg:min-h-0 xl:border-b-0"
      >
        <div className="flex h-12 shrink-0 items-center gap-2 border-b bg-background px-3 text-sm">
          {toolbar}
        </div>
        <div className="relative min-h-0 flex-1">{plot}</div>
      </section>

      <section
        ref={solutionRef}
        aria-label="Solution"
        className="order-3 scroll-mt-[calc(3.5rem+46svh)] border-t lg:order-none lg:min-h-0 lg:overflow-y-auto lg:border-t xl:border-t-0 xl:border-l"
      >
        {solution}
      </section>
    </div>
  );
}

/** On a phone the answer sits below the inputs, so bring it into view. The plot stays pinned. */
export function revealOnPhone(target: RefObject<HTMLElement | null>) {
  if (window.matchMedia("(max-width: 1023px)").matches) {
    requestAnimationFrame(() => target.current?.scrollIntoView({ block: "start" }));
  }
}

export function ComputeBar({
  children,
  live,
  onLiveChange,
}: {
  /** Extra content for the button after the word Compute, such as the expression. */
  children?: ReactNode;
  live: boolean;
  onLiveChange: (live: boolean) => void;
}) {
  return (
    <>
      <Button type="submit" className="h-12 w-full gap-2.5 text-base">
        Compute
        {children}
      </Button>
      <label className="mt-3 flex cursor-pointer items-center justify-between text-sm">
        Update the answer as I edit
        <Switch checked={live} onCheckedChange={onLiveChange} />
      </label>
    </>
  );
}

export interface ExampleGroup {
  label: string;
  items: { id: string; name: string; aside?: ReactNode }[];
}

export function ExampleMenu({
  groups,
  onPick,
}: {
  groups: ExampleGroup[];
  onPick: (id: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" className="-mr-3 ml-auto gap-1">
          Examples
          <ChevronDownIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {groups.map((group) => (
          <DropdownMenuGroup key={group.label}>
            <DropdownMenuLabel className="text-muted-foreground">{group.label}</DropdownMenuLabel>
            {group.items.map((item) => (
              <DropdownMenuItem
                key={item.id}
                onSelect={() => onPick(item.id)}
                className="justify-between"
              >
                {item.name}
                {item.aside && (
                  <span aria-hidden className="text-muted-foreground">
                    {item.aside}
                  </span>
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The story of the example that is loaded, shown above the inputs. */
export function ExampleStory({ name, story }: { name: string; story: string }) {
  return (
    <div className="mt-4 text-sm text-pretty">
      <p className="font-semibold">{name}</p>
      <p className="mt-0.5 text-muted-foreground">{story}</p>
    </div>
  );
}
