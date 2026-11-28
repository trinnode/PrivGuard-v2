"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2 text-sm font-medium text-ink transition-colors hover:border-brand hover:text-brand"
    >
      <Printer size={15} aria-hidden="true" />
      Print / save PDF
    </button>
  );
}
