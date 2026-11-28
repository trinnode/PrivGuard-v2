import type { ComponentProps } from "react";
import type { LucideIcon } from "lucide-react";

import type { BadgeTone } from "./badge";
import { Card } from "./card";
import { cn } from "./cn";

/* Icon tiles stay square and have a gray surface. Tone only selects an allowed
 * ink colour, never a coloured or rounded background. */
const iconTone: Record<BadgeTone, string> = {
  neutral: "bg-sunken text-muted",
  brand: "bg-sunken text-brand",
  accent: "bg-sunken text-accent",
  success: "bg-sunken text-ink",
  warning: "bg-sunken text-muted",
  danger: "bg-sunken text-ink-strong",
  info: "bg-sunken text-brand",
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
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            {label}
          </p>
          <p className="mt-2 font-mono text-3xl tabular text-ink-strong">
            {value}
          </p>
          {hint ? (
            <p className="mt-1 font-mono text-xs text-muted">{hint}</p>
          ) : null}
        </div>
        {Icon ? (
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center ring-1 ring-line",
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
