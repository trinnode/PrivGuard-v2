import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "./cn";

/** Mirrors the `Tone` union used by the shared configuration maps. */
export type BadgeTone =
  | "neutral"
  | "brand"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info";

/*
 * All badges are `.v-chip` pills: 100px radius, #1f1f1f surface, 12px Geist
 * Mono uppercase text and a 6px status dot. Only four dot colours are used.
 * They are pass #62c073, warn #999999, fail #ededed and active #52a8ff. The
 * text label is always rendered with the dot so colour is never the only signal.
 */
const toneClass: Record<BadgeTone, string> = {
  neutral: "v-chip",
  brand: "v-chip v-chip--active",
  accent: "v-chip v-chip--pass",
  success: "v-chip v-chip--pass",
  warning: "v-chip v-chip--warn",
  danger: "v-chip v-chip--fail",
  info: "v-chip v-chip--active",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children: ReactNode;
}

/** Compact label that cannot be clicked. Always pairs colour with its text. */
export function Badge({
  tone = "neutral",
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span className={cn(toneClass[tone], className)} {...props}>
      <span className="chip-dot" aria-hidden="true" />
      {children}
    </span>
  );
}
