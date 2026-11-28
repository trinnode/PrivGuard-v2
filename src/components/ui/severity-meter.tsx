import { findingSeverityConfig } from "@/lib/constants";

import type { BadgeTone } from "./badge";
import { cn } from "./cn";

export type FindingSeverityValue = keyof typeof findingSeverityConfig;

/* Square tracks. Fills are restricted to grayscale, #52a8ff blue and #62c073
 * green. No other hues enter the meter. */
const toneFill: Record<BadgeTone, string> = {
  neutral: "bg-muted",
  brand: "bg-brand",
  accent: "bg-accent",
  success: "bg-accent",
  warning: "bg-muted",
  danger: "bg-ink-strong",
  info: "bg-brand",
};

const toneText: Record<BadgeTone, string> = {
  neutral: "text-muted",
  brand: "text-brand",
  accent: "text-accent",
  success: "text-accent",
  warning: "text-muted",
  danger: "text-ink-strong",
  info: "text-brand",
};

/** The four ranked levels. INFO sits below them and fills nothing. */
const SEGMENTS: ReadonlyArray<{ value: FindingSeverityValue; label: string }> = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
];

export interface SeverityMeterProps {
  severity: FindingSeverityValue;
  /** Show the printed level names under each segment. Defaults to `true`. */
  showLabels?: boolean;
  className?: string;
}

/**
 * Four labelled square segments plus an explicit text value. A person using a
 * screen reader and a person with colour blindness both get the severity from
 * the label, never from hue alone.
 */
export function SeverityMeter({
  severity,
  showLabels = true,
  className,
}: SeverityMeterProps) {
  const config = findingSeverityConfig[severity];
  const filledCount = config.weight;
  const textClass = toneText[config.tone];
  const fillClass = toneFill[config.tone];

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex gap-1.5" aria-hidden="true">
        {SEGMENTS.map((segment, index) => {
          const filled = index < filledCount;
          return (
            <div key={segment.value} className="flex min-w-0 flex-1 flex-col gap-1">
              <span
                className={cn(
                  "h-1.5 w-full transition-colors duration-200",
                  filled ? fillClass : "bg-sunken ring-1 ring-line",
                )}
              />
              {showLabels ? (
                <span
                  className={cn(
                    "truncate font-mono text-[10px] uppercase leading-none",
                    filled ? textClass : "text-faint",
                  )}
                >
                  {segment.label}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
      <p className={cn("font-mono text-xs uppercase", textClass)}>
        {config.label}
        {filledCount === 0 ? " · no ranked levels met" : ""}
      </p>
    </div>
  );
}
