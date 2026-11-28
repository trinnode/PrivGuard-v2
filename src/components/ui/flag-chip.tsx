import type { LucideIcon } from "lucide-react";
import {
  Ban,
  Eye,
  Flag as FlagIcon,
  ShieldAlert,
  ShieldX,
  Siren,
  Tag,
} from "lucide-react";

import { flagConfig } from "@/lib/constants";

import { Badge, type BadgeProps } from "./badge";

export type FlagTypeValue = keyof typeof flagConfig;

const flagIcons: Record<FlagTypeValue, LucideIcon> = {
  SPAM: Ban,
  DUPLICATE: FlagIcon,
  FALSE_REPORT: ShieldX,
  DISTRESS: Siren,
  UNSAFE_DISCLOSURE: ShieldAlert,
  NEEDS_REVIEW: Eye,
  OTHER: Tag,
};

export interface FlagChipProps extends Omit<BadgeProps, "tone" | "children"> {
  type: FlagTypeValue;
  /** Override the label from `flagConfig`. */
  label?: string;
  /** Hide the leading icon. Defaults to `false`. */
  hideIcon?: boolean;
}

/** Flag chip with a lucide icon, status dot and text, driven by `flagConfig`. */
export function FlagChip({
  type,
  label,
  hideIcon = false,
  className,
  ...props
}: FlagChipProps) {
  const config = flagConfig[type];
  const Icon = flagIcons[type];

  return (
    <Badge tone={config.tone} className={className} {...props}>
      {hideIcon ? null : (
        <Icon className="size-3 shrink-0" aria-hidden="true" />
      )}
      {label ?? config.label}
    </Badge>
  );
}
