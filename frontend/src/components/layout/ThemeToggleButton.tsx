"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/hooks/useTheme";

export interface ThemeToggleButtonProps {
  variant?: "icon" | "segmented";
  tone?: "nav" | "surface";
}

export function ThemeToggleButton({
  variant = "icon",
  tone = "nav",
}: ThemeToggleButtonProps) {
  const { theme, toggleTheme } = useTheme();

  if (variant === "segmented") {
    const isDark = theme === "dark";
    return (
      <button
        type="button"
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        onClick={toggleTheme}
        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#2f3b4c] bg-[#161f2c] p-0.5 text-[#94a3b8] transition-colors hover:border-[#475569] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aws-accent-aws)]"
      >
        <span
          aria-hidden="true"
          className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
            !isDark
              ? "bg-[#ffffff] text-[#0f141a] shadow-xs"
              : "text-[#94a3b8]"
          }`}
        >
          <Sun className="h-3.5 w-3.5" />
        </span>
        <span
          aria-hidden="true"
          className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
            isDark
              ? "bg-[#243247] text-[var(--aws-accent-aws)] shadow-xs"
              : "text-[#94a3b8]"
          }`}
        >
          <Moon className="h-3.5 w-3.5" />
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      title={theme === "dark" ? "Light mode" : "Dark mode"}
      onClick={toggleTheme}
      className={
        tone === "surface"
          ? "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[var(--aws-text-secondary)] hover:bg-[var(--aws-surface-alt)] hover:text-[var(--aws-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aws-primary)]"
          : "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#cbd5e1] hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aws-accent-aws)]"
      }
    >
      {theme === "dark" ? (
        <Sun className="h-4 w-4 text-[var(--aws-accent-aws)]" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
