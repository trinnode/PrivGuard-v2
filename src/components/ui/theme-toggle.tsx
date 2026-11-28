"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

import { cn } from "./cn";

export type ThemePreference = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "pg-theme";

const ORDER: ThemePreference[] = ["system", "light", "dark"];
const ICONS = {
  system: Monitor,
  light: Sun,
  dark: Moon,
} as const;
const NEXT_LABEL = {
  system: "system",
  light: "light",
  dark: "dark",
} as const;

export interface ThemeToggleProps {
  className?: string;
}

/** Cycles system → light → dark and persists the choice to `pg-theme`. */
export function ThemeToggle({ className }: ThemeToggleProps) {
  const [preference, setPreference] = useState<ThemePreference>("system");
  const [systemDark, setSystemDark] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (
      stored === "system" ||
      stored === "light" ||
      stored === "dark"
    ) {
      setPreference(stored);
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(media.matches);
    const listener = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, []);

  useEffect(() => {
    const isDark = preference === "dark" || (preference === "system" && systemDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, [preference, systemDark]);

  const Icon = ICONS[preference];

  const cycle = () => {
    const index = ORDER.indexOf(preference);
    const next = ORDER[(index + 1) % ORDER.length] ?? "system";
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    setPreference(next);
  };

  return (
    <button
      type="button"
      onClick={cycle}
      title={`Theme: ${preference}. Switch to ${NEXT_LABEL[ORDER[(ORDER.indexOf(preference) + 1) % ORDER.length] ?? "system"]}`}
      aria-label={`Theme: ${preference}. Activate to change theme.`}
      className={cn(
        "flex size-9 cursor-pointer items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors duration-200 hover:border-line-strong hover:bg-sunken hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        className,
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  );
}
