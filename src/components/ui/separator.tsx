import type { ComponentProps } from "react";

import { cn } from "./cn";

export interface SeparatorProps extends ComponentProps<"div"> {
  orientation?: "horizontal" | "vertical";
  /** Optional centred text; the visual rule still carries `role="separator"`. */
  label?: string;
}

/** Thematic break, optionally labelled. */
export function Separator({
  orientation = "horizontal",
  label,
  className,
  ...props
}: SeparatorProps) {
  if (orientation === "vertical") {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={label}
        className={cn("mx-2 h-full w-px shrink-0 bg-line", className)}
        {...props}
      />
    );
  }

  if (label) {
    return (
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={label}
        className={cn("flex items-center gap-3", className)}
        {...props}
      >
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
        <span
          className="font-mono text-[10px] uppercase tracking-wider text-faint"
          aria-hidden="true"
        >
          {label}
        </span>
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      className={cn("h-px w-full bg-line", className)}
      {...props}
    />
  );
}
