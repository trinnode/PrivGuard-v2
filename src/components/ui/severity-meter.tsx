import { findingSeverityConfig } from "@/lib/constants";

import type { BadgeTone } from "./badge";
import { cn } from "./cn";

export type FindingSeverityValue = keyof typeof findingSeverityConfig;

const toneText: Record<BadgeTone, string> = {
  neutral: "text-muted",
  brand: "text-brand",
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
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
 * Four labelled segments plus an explicit text value. A screen-reader user and
 * a colour-blind user both get the severity from the label, never from hue alone.
 */
export function SeverityMeter({
  severity,
  showLabels = true,
  className,
}: SeverityMeterProps) {
  const config = findingSeverityConfig[severity];
  const filledCount = config.weight;
  const textClass = toneText[config.tone];

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex gap-1.5">
        {SEGMENTS.map((segment, index) => {
          const filled = index < filledCount;
          return (
            <div key={segment.value} className="flex min-w-0 flex-1 flex-col gap-1">
              <span
                className={cn(
                  "h-1.5 w-full rounded-full transition-colors duration-200",
                  filled ? cn(textClass, "bg-current") : "bg-line",
                )}
                aria-hidden="true"
              />
              {showLabels ? (
                <span
                  className={cn(
                    "truncate text-[10px] font-medium leading-none",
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
      <p className={cn("text-xs font-semibold", textClass)}>
        {config.label}
        {filledCount === 0 ? " · no ranked levels met" : ""}
      </p>
    </div>
  );
}
