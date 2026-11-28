export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-[92rem] px-4 py-7 sm:px-6 lg:px-8 lg:py-9" role="status" aria-live="polite">
      <span className="sr-only">Loading your workspace…</span>

      <div className="mb-7 space-y-3 border-b border-line pb-5">
        <div className="skeleton h-3 w-28" />
        <div className="skeleton h-9 w-72 max-w-full" />
        <div className="skeleton h-4 w-full max-w-md" />
      </div>

      <div className="grid grid-cols-2 border-t border-l border-line lg:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="border-b border-r border-line bg-canvas p-6 sm:p-8">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton mt-5 h-10 w-20" />
            <div className="skeleton mt-5 h-2 w-28" />
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]" aria-hidden="true">
        <div className="card h-80 p-5">
          <div className="skeleton h-3 w-40" />
          <div className="skeleton mt-6 h-52 w-full" />
        </div>
        <div className="card h-80 p-5">
          <div className="skeleton h-3 w-36" />
          <div className="skeleton mt-6 h-52 w-full" />
        </div>
      </div>
    </main>
  );
}
