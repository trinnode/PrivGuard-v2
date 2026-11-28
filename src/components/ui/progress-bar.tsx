import { cn } from "./cn";

/* Square track; fills limited to grayscale, blue and green. */
const toneClass = {
  neutral: "bg-muted",
  brand: "bg-brand",
  accent: "bg-accent",
  success: "bg-accent",
  warning: "bg-muted",
  danger: "bg-ink-strong",
  info: "bg-brand",
} as const;

export type ProgressTone = keyof typeof toneClass;

export interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  /** Print the percentage next to the label. Defaults to `true`. */
  showValue?: boolean;
  tone?: ProgressTone;
  className?: string;
}

/** Deterministic bar exposed as a `meter`, with a text percentage by default. */
export function ProgressBar({
  value,
  max = 100,
  label,
  showValue = true,
  tone = "brand",
  className,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.max(0, Math.min(value, safeMax));
  const percent = Math.round((clamped / safeMax) * 100);
  const accessibleName = label ?? "Progress";

  return (
    <div className={cn("w-full", className)}>
      {label || showValue ? (
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          {label ? (
            <span className="font-mono text-xs uppercase text-muted">
              {label}
            </span>
          ) : (
            <span />
          )}
          {showValue ? (
            <span className="font-mono text-xs tabular text-ink">
              {percent}%
            </span>
          ) : null}
        </div>
      ) : null}
      <div
        role="meter"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuetext={`${percent}%`}
        aria-label={accessibleName}
        className="h-2 w-full overflow-hidden bg-sunken ring-1 ring-line"
      >
        <div
          className={cn(
            "h-full transition-[width] duration-300 ease-out",
            toneClass[tone],
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
