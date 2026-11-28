"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn-square-ghost"
    >
      <Printer size={15} aria-hidden="true" />
      Print / save PDF
    </button>
  );
}
