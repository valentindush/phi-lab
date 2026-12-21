"use client";

import { ChevronDownIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { experimentAt, experimentPath, experimentsIn, SUBJECTS } from "@/lib/experiments";
import { cn } from "@/lib/utils";

/**
 * One menu per subject, so the header stays short however many experiments there are. The
 * subject you're in is marked, with the experiment's name beside it on wider screens.
 */
export function SubjectNav() {
  const current = experimentAt(usePathname());
  // After picking a page, focus belongs to the new page, not back on the menu button.
  const picked = useRef(false);

  return (
    <nav aria-label="Experiments" className="flex min-w-0 items-center gap-1">
      {SUBJECTS.map((subject) => {
        const here = current?.subject === subject.id;
        return (
          <DropdownMenu key={subject.id}>
            <DropdownMenuTrigger
              className={cn(
                "flex min-w-0 items-center gap-1 rounded-sm px-2 py-2 transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none data-[state=open]:text-foreground",
                here ? "text-foreground" : "text-muted-foreground",
              )}
            >
              <span className={cn(here && "underline decoration-2 underline-offset-[6px]")}>{subject.name}</span>
              {here && current && (
                <span className="truncate text-muted-foreground max-sm:hidden">
                  <span aria-hidden className="mx-1">
                    /
                  </span>
                  {current.name}
                </span>
              )}
              <ChevronDownIcon aria-hidden className="size-4 shrink-0 opacity-60" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72" onCloseAutoFocus={(e) => {
                if (picked.current) e.preventDefault();
                picked.current = false;
              }}
            >
              <DropdownMenuLabel className="text-muted-foreground">{subject.name}</DropdownMenuLabel>
              {experimentsIn(subject.id).map((e) => (
                <DropdownMenuItem key={e.slug} asChild onSelect={() => (picked.current = true)}>
                  <Link
                    href={experimentPath(e.slug)}
                    aria-current={current?.slug === e.slug ? "page" : undefined}
                    className="flex-col items-start gap-0.5 aria-[current=page]:bg-accent"
                  >
                    <span className="font-medium">{e.name}</span>
                    <span className="text-xs text-pretty text-muted-foreground">{e.blurb}</span>
                  </Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild onSelect={() => (picked.current = true)}>
                <Link href={`/#${subject.id}`} className="text-muted-foreground">
                  All of {subject.name.toLowerCase()} on the home page
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      })}
    </nav>
  );
}
