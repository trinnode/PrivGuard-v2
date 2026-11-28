import Link from "next/link";
import { ShieldQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-6">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-2xl border border-line bg-surface text-brand shadow-[var(--shadow-sm)]">
          <ShieldQuestion className="size-8" aria-hidden="true" />
        </div>
        <p className="numeric mb-2 text-xs font-medium uppercase tracking-[0.2em] text-muted">404 / No record</p>
        <h1 className="text-balance text-3xl">This page is not on the record</h1>
        <p className="mx-auto mt-3 max-w-sm text-pretty text-muted">
          The link may be outdated, or the report may have been removed at the reporter&apos;s request.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="rounded-[var(--radius-sm)] bg-brand px-5 py-2.5 text-sm font-medium text-brand-ink transition-colors duration-200 hover:bg-brand-strong">
            Back to safety
          </Link>
          <Link href="/track" className="rounded-[var(--radius-sm)] border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink transition-colors duration-200 hover:border-line-strong">
            Track a report
          </Link>
        </div>
      </div>
    </main>
  );
}
