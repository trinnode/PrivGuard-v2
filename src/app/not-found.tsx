import Link from "next/link";
import { ShieldQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-6">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto mb-6 grid size-16 place-items-center border border-line bg-surface text-brand">
          <ShieldQuestion className="size-8" aria-hidden="true" />
        </div>
        <p className="mb-2 font-mono text-[12px] uppercase tracking-[0.16em] text-muted">404 / No record</p>
        <h1 className="text-balance font-display text-3xl font-medium tracking-[-0.035em] text-ink-strong">
          This page is not on the record
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-pretty text-sm leading-relaxed text-muted">
          The link may be outdated, or the report may have been removed at the reporter&apos;s request.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-square">
            Back to safety
          </Link>
          <Link href="/track" className="btn-square-ghost">
            Track a report
          </Link>
        </div>
      </div>
    </main>
  );
}
