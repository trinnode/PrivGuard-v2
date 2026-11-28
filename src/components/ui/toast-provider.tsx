"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { Toast, type ToastMessage } from "./toast";

export type ToastInput = Omit<ToastMessage, "id"> & { id?: string };

export interface ToastContextValue {
  /** Queue a notification and return its id. */
  push: (toast: ToastInput) => string;
  /** Remove a notification by id. */
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let sequence = 0;
function nextId(): string {
  sequence += 1;
  return `toast-${sequence}`;
}

function ToastInstance({
  message,
  onDismiss,
}: {
  message: ToastMessage;
  onDismiss: (id: string) => void;
}) {
  // WCAG 2.2.1: errors and warnings stay until the user dismisses them.
  const duration =
    message.duration ??
    (message.tone === "danger" || message.tone === "warning" ? 0 : 5000);

  useEffect(() => {
    if (duration === 0) return;
    const timer = window.setTimeout(() => onDismiss(message.id), duration);
    return () => window.clearTimeout(timer);
  }, [duration, message.id, onDismiss]);

  return <Toast message={message} onDismiss={onDismiss} />;
}

export interface ToastProviderProps {
  children: ReactNode;
}

/** Toast host driven by context, with automatic dismissal and an `aria-live` viewport. */
export function ToastProvider({ children }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback((toast: ToastInput) => {
    const id = toast.id ?? nextId();
    setToasts((current) => [...current, { ...toast, id }]);
    return id;
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({ push, dismiss }),
    [push, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
      >
        {toasts.map((toast) => (
          <ToastInstance
            key={toast.id}
            message={toast}
            onDismiss={dismiss}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** Access the toast queue. Must be used inside `ToastProvider`. */
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
