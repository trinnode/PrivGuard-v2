"use client";

import { useFormStatus } from "react-dom";

const variants = {
  primary:
    "bg-brand text-brand-ink hover:bg-brand-strong border border-brand hover:border-brand-strong",
  secondary: "bg-surface text-ink border border-line hover:border-brand hover:text-brand",
  danger: "bg-danger-soft text-danger border border-danger/30 hover:border-danger",
  quiet: "bg-transparent text-muted border border-transparent hover:text-ink hover:bg-sunken",
} as const;

export function SubmitButton({
  children,
  pendingLabel = "Saving…",
  variant = "primary",
  className = "",
  disabled = false,
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  variant?: keyof typeof variants;
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-sm)] px-3 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
