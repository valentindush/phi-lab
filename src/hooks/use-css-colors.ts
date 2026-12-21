"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * Resolved values of CSS colour variables, for WebGL, which cannot read them itself.
 * Updates when the theme class on <html> changes. The variables must hold hex colours.
 */
export function useCssColors<Name extends string>(names: readonly Name[]): Record<Name, string> {
  const joined = useSyncExternalStore(
    subscribe,
    () => {
      const style = getComputedStyle(document.documentElement);
      return names.map((name) => style.getPropertyValue(name).trim()).join("|");
    },
    () => "",
  );

  return useMemo(() => {
    const values = joined.split("|");
    return Object.fromEntries(
      names.map((name, i) => [name, values[i] || "#888888"]),
    ) as Record<Name, string>;
  }, [joined, names]);
}

function subscribe(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}
