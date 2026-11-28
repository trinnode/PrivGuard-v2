"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled application error", { digest: error.digest, message: error.message });
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-6">
      <div className="card w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-xl bg-danger-soft text-danger">
          <TriangleAlert className="size-7" aria-hidden="true" />
        </div>
        <h1 className="text-2xl">Something interrupted the session</h1>
        <p className="mt-3 text-muted">
          Your saved reports are safe. Try again, or return to the dashboard.
        </p>
        {error.digest && (
          <p className="numeric mt-3 text-xs text-faint">Reference: {error.digest}</p>
        )}
        <button
          type="button"
          onClick={reset}
          className="mt-7 w-full rounded-[var(--radius-sm)] bg-brand px-5 py-2.5 text-sm font-medium text-brand-ink transition-colors duration-200 hover:bg-brand-strong"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
