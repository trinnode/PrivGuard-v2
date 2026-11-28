import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";

import { cn } from "./cn";

export interface EmptyStateProps extends ComponentProps<"div"> {
  title: string;
  description?: string;
  icon?: LucideIcon;
  /** Optional action, typically a `Button`. */
  action?: ReactNode;
}

/** Calm placeholder for zero-result lists and tables. */
export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-line bg-sunken/50 px-6 py-12 text-center",
        className,
      )}
      {...props}
    >
      <span
        className="flex size-12 items-center justify-center rounded-full border border-line bg-surface text-muted"
        aria-hidden="true"
      >
        <Icon className="size-5" />
      </span>
      <div className="space-y-1">
        <p className="font-display text-base font-semibold text-ink-strong">
          {title}
        </p>
        {description ? (
          <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
