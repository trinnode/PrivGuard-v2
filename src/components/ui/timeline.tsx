import type { LucideIcon } from "lucide-react";
import { CircleDot } from "lucide-react";

import type { BadgeTone } from "./badge";
import { cn } from "./cn";

const toneClass: Record<BadgeTone, string> = {
  neutral: "text-muted",
  brand: "text-brand",
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
};

export interface TimelineEvent {
  id: string;
  title: string;
  /** Pre-formatted, human-readable date string. */
  date: string;
  /** Machine-readable ISO date for the underlying `<time>` element. */
  dateTime?: string;
  description?: string;
  icon?: LucideIcon;
  tone?: BadgeTone;
}

export interface TimelineProps {
  events: ReadonlyArray<TimelineEvent>;
  className?: string;
}

/** Vertical audit/history list with an icon and date for each event. */
export function Timeline({ events, className }: TimelineProps) {
  return (
    <div className={cn("relative", className)}>
      <span
        className="absolute bottom-3 left-[15px] top-3 w-px bg-line"
        aria-hidden="true"
      />
      <ol className="flex flex-col gap-6">
        {events.map((event) => {
          const Icon = event.icon ?? CircleDot;
          const tone = event.tone ?? "neutral";

          return (
            <li key={event.id} className="relative flex gap-4">
              <span
                className={cn(
                  "relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface",
                  toneClass[tone],
                )}
                aria-hidden="true"
              >
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1 pt-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="text-sm font-semibold text-ink-strong">
                    {event.title}
                  </p>
                  <time
                    dateTime={event.dateTime}
                    className="numeric text-xs text-faint"
                  >
                    {event.date}
                  </time>
                </div>
                {event.description ? (
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {event.description}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
