import type { ComponentProps } from "react";
import { Loader2 } from "lucide-react";

import { cn } from "./cn";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "outline";

export type ButtonSize = "sm" | "md" | "lg" | "icon";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border border-transparent bg-brand text-brand-ink shadow-sm hover:bg-brand-strong",
  secondary:
    "border border-line bg-sunken text-ink hover:border-line-strong hover:bg-line/40",
  ghost:
    "border border-transparent bg-transparent text-muted hover:bg-sunken hover:text-ink",
  danger:
    "border border-danger/30 bg-danger-soft text-danger hover:bg-danger/15",
  outline:
    "border border-line-strong bg-transparent text-ink hover:border-brand hover:bg-brand-soft hover:text-brand",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 rounded-sm px-3 text-xs",
  md: "h-10 gap-2 rounded-md px-4 text-sm",
  lg: "h-12 gap-2.5 rounded-md px-6 text-base",
  icon: "size-10 rounded-md",
};

export interface ButtonProps extends ComponentProps<"button"> {
  /** Visual treatment. Defaults to `primary`. */
  variant?: ButtonVariant;
  /** Control height and padding. Defaults to `md`. */
  size?: ButtonSize;
  /** Shows a spinner, sets `aria-busy` and disables interaction. */
  loading?: boolean;
}

/**
 * Standard action button. Deliberately asChild-free — use the `as` pattern of a
 * separate component when a link style is needed.
 */
export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center justify-center font-medium",
        "transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        "disabled:pointer-events-none disabled:opacity-50",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}
