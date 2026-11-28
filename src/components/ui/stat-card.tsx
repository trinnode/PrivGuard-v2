import type { ComponentProps } from "react";
import type { LucideIcon } from "lucide-react";

import type { BadgeTone } from "./badge";
import { Card } from "./card";
import { cn } from "./cn";

const iconTone: Record<BadgeTone, string> = {
  neutral: "bg-sunken text-muted",
  brand: "bg-brand-soft text-brand",
  accent: "bg-accent-soft text-accent",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
};

export interface StatCardProps extends Omit<ComponentProps<"div">, "title"> {
  label: string;
  value: string | number;
  /** Short supporting line, e.g. a delta or comparison window. */
  hint?: string;
  icon?: LucideIcon;
  tone?: BadgeTone;
}

/** Single headline metric. The label and value are always visible text. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
  className,
  ...props
}: StatCardProps) {
  return (
    <Card className={cn("p-5", className)} {...props}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            {label}
          </p>
          <p className="numeric mt-2 font-display text-3xl font-semibold text-ink-strong">
            {value}
          </p>
          {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
        </div>
        {Icon ? (
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-md",
              iconTone[tone],
            )}
            aria-hidden="true"
          >
            <Icon className="size-5" />
          </span>
        ) : null}
      </div>
    </Card>
  );
}
