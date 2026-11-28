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
        <div className="mx-auto mb-5 grid size-14 place-items-center border border-line bg-sunken text-ink-strong">
          <TriangleAlert className="size-7" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-medium tracking-[-0.035em] text-ink-strong">
          Something interrupted the session
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Your saved reports are safe. Try again, or return to the dashboard.
        </p>
        {error.digest ? (
          <p className="data-row mt-3">Reference: {error.digest}</p>
        ) : null}
        <button type="button" onClick={reset} className="btn-square mt-7 w-full">
          Try again
        </button>
      </div>
    </main>
  );
}
