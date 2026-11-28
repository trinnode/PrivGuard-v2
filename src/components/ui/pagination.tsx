"use client";

import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";

import { cn } from "./cn";

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** Pages shown either side of the current one. Defaults to `1`. */
  siblings?: number;
  className?: string;
}

type PageItem = number | "ellipsis";

function buildPages(
  current: number,
  total: number,
  siblings: number,
): PageItem[] {
  if (total <= 0) return [];
  const wanted = new Set<number>([1, total]);
  for (let i = current - siblings; i <= current + siblings; i += 1) {
    if (i >= 1 && i <= total) wanted.add(i);
  }
  const sorted = Array.from(wanted).sort((a, b) => a - b);
  const items: PageItem[] = [];
  sorted.forEach((value, index) => {
    const previous = sorted[index - 1] ?? 0;
    if (index > 0 && value - previous > 1) items.push("ellipsis");
    items.push(value);
  });
  return items;
}

const pageButtonClass =
  "flex size-9 cursor-pointer items-center justify-center border border-line bg-surface font-mono text-xs tabular text-ink transition-colors duration-150 hover:border-line-strong hover:bg-sunken disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** Page navigation with ellipses, the current page and disabled bounds. */
export function Pagination({
  page,
  totalPages,
  onPageChange,
  siblings = 1,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;
  const items = buildPages(page, totalPages, siblings);

  return (
    <nav
      aria-label="Pagination"
      className={cn("flex items-center gap-1.5", className)}
    >
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
        className={pageButtonClass}
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
      </button>
      {items.map((item, index) =>
        item === "ellipsis" ? (
          <span
            key={`ellipsis-${index}`}
            aria-hidden="true"
            className="flex size-9 items-center justify-center font-mono text-xs text-faint"
          >
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onPageChange(item)}
            aria-current={item === page ? "page" : undefined}
            className={cn(
              pageButtonClass,
              item === page &&
                "border-ink-strong bg-ink-strong font-semibold text-[var(--button-fg)] hover:bg-ink-strong",
            )}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
        className={pageButtonClass}
      >
        <ChevronRight className="size-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
