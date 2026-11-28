import { cn } from "./cn";

const toneClass = {
  neutral: "bg-muted",
  brand: "bg-brand",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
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
          {label ? <span className="text-xs text-muted">{label}</span> : <span />}
          {showValue ? (
            <span className="numeric text-xs font-medium text-ink">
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
        className="h-2 w-full overflow-hidden rounded-full bg-sunken"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-300 ease-out",
            toneClass[tone],
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
