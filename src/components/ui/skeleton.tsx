import type { ComponentProps } from "react";

import { cn } from "./cn";

export type SkeletonVariant = "text" | "circle" | "rect";

export interface SkeletonProps extends ComponentProps<"div"> {
  variant?: SkeletonVariant;
  /** Number of lines when `variant="text"`. Defaults to `3`. */
  lines?: number;
}

/** Loading placeholder with a screen-reader status announcement. */
export function Skeleton({
  variant = "text",
  lines = 3,
  className,
  ...props
}: SkeletonProps) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn("w-full", className)}
      {...props}
    >
      <span className="sr-only">Loading</span>
      {variant === "text" ? (
        <span className="flex flex-col gap-2" aria-hidden="true">
          {Array.from({ length: Math.max(1, lines) }).map((_, index) => (
            <span
              key={index}
              className={cn(
                "skeleton h-3 w-full",
                index === lines - 1 && lines > 1 && "w-2/3",
              )}
            />
          ))}
        </span>
      ) : variant === "circle" ? (
        <span className="skeleton block size-10 rounded-full" aria-hidden="true" />
      ) : (
        <span className="skeleton block h-24 w-full rounded-md" aria-hidden="true" />
      )}
    </div>
  );
}
