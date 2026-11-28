import { statusConfig } from "@/lib/constants";

import { Badge, type BadgeProps } from "./badge";

export type IncidentStatusValue = keyof typeof statusConfig;

export interface StatusPillProps
  extends Omit<BadgeProps, "tone" | "children"> {
  status: IncidentStatusValue;
  /** Override the human-readable label from the shared config. */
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
    <Badge tone={config.tone} className={className} {...props}>
      {showDot ? (
        <span
          className="size-1.5 shrink-0 rounded-full bg-current"
          aria-hidden="true"
        />
      ) : null}
      {label ?? config.label}
    </Badge>
  );
}
