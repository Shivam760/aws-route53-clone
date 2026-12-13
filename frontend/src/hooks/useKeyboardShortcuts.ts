"use client";

import { useEffect } from "react";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  return target.isContentEditable;
}

export function useKeyboardShortcuts({
  onOpenShortcuts,
}: {
  onOpenShortcuts: () => void;
}) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) {
        return;
      }

      if (e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        const search =
          document.querySelector<HTMLInputElement>('main input[type="search"]') ??
          document.querySelector<HTMLInputElement>('header input[type="search"]');
        search?.focus();
        return;
      }

      if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      if (e.key === "/") {
        e.preventDefault();
        const search =
          document.querySelector<HTMLInputElement>('main input[type="search"]') ??
          document.querySelector<HTMLInputElement>('header input[type="search"]');
        search?.focus();
      } else if (e.key === "?") {
        e.preventDefault();
        onOpenShortcuts();
      } else if (e.key.toLowerCase() === "c") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("r53:create"));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onOpenShortcuts]);
}
