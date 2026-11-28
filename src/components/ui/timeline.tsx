import type { LucideIcon } from "lucide-react";
import { CircleDot } from "lucide-react";

import type { BadgeTone } from "./badge";
import { cn } from "./cn";

/* Status colour is limited to grayscale, #52a8ff blue and #62c073 green. The
 * event title and date remain literal text so hue is never the only signal. */
const toneClass: Record<BadgeTone, string> = {
  neutral: "text-muted",
  brand: "text-brand",
  accent: "text-accent",
  success: "text-accent",
  warning: "text-muted",
  danger: "text-ink-strong",
  info: "text-brand",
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

/** Vertical audit/history list with a square status marker and mono dates. */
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
                  "relative z-10 flex size-8 shrink-0 items-center justify-center border border-line bg-surface",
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
                    className="font-mono text-[11px] tabular text-faint"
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
