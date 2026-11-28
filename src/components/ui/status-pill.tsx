import { statusConfig } from "@/lib/constants";

import { Badge, type BadgeProps } from "./badge";
import { cn } from "./cn";

export type IncidentStatusValue = keyof typeof statusConfig;

export interface StatusPillProps
  extends Omit<BadgeProps, "tone" | "children"> {
  status: IncidentStatusValue;
  /** Override the label shown to people from the shared config. */
  label?: string;
  /** Show the small status dot. Defaults to `true`. */
  showDot?: boolean;
}

/** Incident status rendered from the single source of truth in `constants.ts`. */
export function StatusPill({
  status,
  label,
  showDot = true,
  className,
  ...props
}: StatusPillProps) {
  const config = statusConfig[status];

  return (
    <Badge
      tone={config.tone}
      className={cn(className, !showDot && "[&_.chip-dot]:hidden")}
      {...props}
    >
      {label ?? config.label}
    </Badge>
  );
}
