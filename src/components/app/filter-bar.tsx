import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import type { FilterOption } from "@/components/app/filter-options";
import { SubmitButton } from "@/components/app/submit-button";

export type FilterField = {
  name: string;
  label: string;
  options: FilterOption[];
  placeholder?: string;
};

/** Plain GET form — no client JS, so filters are shareable and crawlable. */
export function FilterBar({
  action,
  q,
  fields,
  queryLabel = "Search reference, classification or platform",
}: {
  action: string;
  q: string;
  fields: FilterField[];
  queryLabel?: string;
}) {
  return (
    <form method="get" action={action} className="card mb-5 px-5 py-4">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-faint">
        <SlidersHorizontal size={14} aria-hidden="true" />
        Filters
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <label className="block">
          <span className="label">Search</span>
          <span className="relative block">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
              aria-hidden="true"
            />
            <input
              className="input pl-9"
              type="search"
              name="q"
              defaultValue={q}
              placeholder={queryLabel}
              aria-label={queryLabel}
            />
          </span>
        </label>
        {fields.map((field) => (
          <label key={field.name} className="block">
            <span className="label">{field.label}</span>
            <select className="input" name={field.name} defaultValue="" aria-label={field.label}>
              <option value="">All</option>
              {field.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ))}
        <div className="flex items-end gap-2">
          <SubmitButton variant="secondary">Apply filters</SubmitButton>
          <Link
            href={action}
            className="rounded-[var(--radius-sm)] px-3 py-2 text-sm text-muted transition-colors hover:text-brand"
          >
            Clear
          </Link>
        </div>
      </div>
    </form>
  );
}
