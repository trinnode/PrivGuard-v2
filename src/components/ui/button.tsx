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

/*
 * Dark Tech actions are always zero-radius squares. Solid actions are white on
 * #121212; secondary treatments use the transparent hairline-ring ghost.
 * Every hover state is grayscale. The only accent allowed on a button is the
 * #52a8ff focus ring supplied globally by `:focus-visible`.
 */
const variantClasses: Record<ButtonVariant, string> = {
  primary: "btn-square",
  secondary: "btn-square btn-square-ghost",
  ghost: "btn-square btn-square-ghost",
  danger: "btn-square",
  outline: "btn-square btn-square-ghost",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-3 text-xs",
  md: "h-10 gap-2 px-4 text-sm",
  lg: "h-12 gap-2.5 px-6 text-base",
  icon: "size-10 px-0",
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
 * Standard action button. It deliberately avoids asChild. Use the `as` pattern
 * of a separate component when a link style is needed.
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
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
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
