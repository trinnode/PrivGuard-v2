import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-10 lg:px-8" role="status" aria-live="polite">
      <span className="sr-only">Loading your workspace…</span>
      <div className="mb-8 space-y-3">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-[var(--radius-lg)]" />
        ))}
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Skeleton className="h-80 rounded-[var(--radius-lg)]" />
        <Skeleton className="h-80 rounded-[var(--radius-lg)]" />
      </div>
    </main>
  );
}
