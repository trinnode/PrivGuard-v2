import type { ComponentProps } from "react";

import { cn } from "./cn";
import { CopyButton } from "./copy-button";

export interface ReferenceChipProps
  extends Omit<ComponentProps<"span">, "children"> {
  /** Full reference code, e.g. `PG-8F2A1`. */
  code: string;
  label?: string;
  showCopy?: boolean;
}

/** Monospace reference code with an optional copy affordance. */
export function ReferenceChip({
  code,
  label = "reference",
  showCopy = true,
  className,
  ...props
}: ReferenceChipProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm border border-line bg-sunken px-1.5 py-1 font-mono text-xs text-ink",
        className,
      )}
      {...props}
    >
      <span>{code}</span>
      {showCopy ? (
        <CopyButton value={code} label={`${label} ${code}`} />
      ) : null}
    </span>
  );
}
