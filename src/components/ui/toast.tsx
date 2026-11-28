"use client";

import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from "lucide-react";

import type { BadgeTone } from "./badge";
import { cn } from "./cn";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: BadgeTone;
  /** Milliseconds before automatic dismissal. `0` keeps it open. */
  duration?: number;
}

const toneIcon: Record<BadgeTone, LucideIcon> = {
  neutral: Info,
  brand: Info,
  accent: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
  info: Info,
};

/* Toast panels are square and grayscale. The only accent is the #52a8ff focus
 * ring on the dismiss control; no green brand colour survives here. */
const toneClass: Record<BadgeTone, string> = {
  neutral: "text-muted",
  brand: "text-brand",
  accent: "text-ink",
  success: "text-ink",
  warning: "text-muted",
  danger: "text-ink-strong",
  info: "text-brand",
};

export interface ToastProps {
  message: ToastMessage;
  onDismiss: (id: string) => void;
}

/** Presentational notification. Rendered by `ToastProvider`. */
export function Toast({ message, onDismiss }: ToastProps) {
  const tone = message.tone ?? "neutral";
  const Icon = toneIcon[tone];

  return (
    <div className="card-raised pointer-events-auto flex w-full gap-3 p-4">
      <Icon
        className={cn("mt-0.5 size-5 shrink-0", toneClass[tone])}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink-strong">{message.title}</p>
        {message.description ? (
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            {message.description}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(message.id)}
        aria-label="Dismiss notification"
        className="flex size-7 shrink-0 cursor-pointer items-center justify-center text-faint transition-colors duration-150 hover:bg-sunken hover:text-ink-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
