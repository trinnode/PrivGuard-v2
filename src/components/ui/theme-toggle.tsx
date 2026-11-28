"use client";

import { Moon } from "lucide-react";

import { cn } from "./cn";

export type ThemePreference = "system" | "light" | "dark";

/** Retained for import compatibility; no theme is ever persisted now. */
export const THEME_STORAGE_KEY = "pg-theme";

export interface ThemeToggleProps {
  className?: string;
}

/**
 * Build with dark mode only. This control is intentionally inert: it reports the fixed
 * dark state and never applies, cycles to, or persists a light theme. Kept as
 * a disabled neutral indicator so existing callers still compile.
 */
export function ThemeToggle({ className }: ThemeToggleProps) {
  return (
    <button
      type="button"
      disabled
      aria-disabled="true"
      aria-label="Theme: dark (fixed)"
      title="Dark theme"
      className={cn(
        "flex size-9 cursor-not-allowed items-center justify-center border border-line bg-surface text-muted opacity-70",
        className,
      )}
    >
      <Moon className="size-4" aria-hidden="true" />
      <span className="sr-only">Dark</span>
    </button>
  );
}
