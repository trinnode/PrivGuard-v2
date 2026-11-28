import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireViewer } from "@/components/app/access";
import { EmptyState, PageHeader, ToneBadge } from "@/components/app/ui";
import { ExternalLink, LifeBuoy, Mail, Phone } from "lucide-react";
import { paramValue } from "@/components/app/format";

export const metadata = { title: "Support resources" };

function categoryLabel(value: string): string {
  return value
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export default async function ResourcesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireViewer();
  const { q: rawQuery } = await searchParams;
  const q = paramValue(rawQuery);

  const where: Prisma.ResourceWhereInput = { isVisible: true };
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { category: { contains: q, mode: "insensitive" } },
      { relevanceTags: { contains: q, mode: "insensitive" } },
      { incidentTypes: { contains: q, mode: "insensitive" } },
      { harmCategories: { contains: q, mode: "insensitive" } },
    ];
  }

  const resources = await prisma.resource.findMany({
    where,
    orderBy: [{ order: "asc" }, { title: "asc" }],
  });

  const groups = new Map<string, typeof resources>();
  for (const resource of resources) {
    const bucket = groups.get(resource.category) ?? [];
    bucket.push(resource);
    groups.set(resource.category, bucket);
  }

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Support resources"
        description="Practical help, mapped to the harms and platforms in your reports. External services have their own privacy terms."
      />

      <form method="get" action="/resources" className="card mb-6 flex flex-wrap items-end gap-3 px-5 py-4">
        <label className="min-w-64 flex-1">
          <span className="label">Search resources</span>
          <input
            className="input"
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Try anxiety, image sharing, platform name…"
            aria-label="Search resources"
          />
        </label>
        <button
          type="submit"
          className="rounded-[var(--radius-sm)] bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-strong"
        >
          Search
        </button>
        {q ? (
          <Link href="/resources" className="px-3 py-2.5 text-sm text-muted hover:text-brand">
            Clear
          </Link>
        ) : null}
      </form>

      {resources.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={LifeBuoy}
            title="No resources matched"
            description="Try a broader term, or clear the search to see everything available."
            action={
              <Link href="/resources" className="text-sm font-medium text-brand hover:underline">
                Show all resources
              </Link>
            }
          />
        </div>
      ) : (
        <div className="space-y-8">
          {Array.from(groups.entries()).map(([category, items]) => (
            <section key={category}>
              <div className="mb-3 flex items-center gap-2">
                <h2 className="text-lg">{categoryLabel(category)}</h2>
                <ToneBadge tone="neutral">{items.length}</ToneBadge>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {items.map((resource) => (
                  <article key={resource.id} className="card flex flex-col gap-3 px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base leading-snug text-ink-strong">{resource.title}</h3>
                      <span className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-brand-soft text-brand">
                        <LifeBuoy size={17} strokeWidth={1.8} aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-pretty text-sm leading-relaxed text-muted">{resource.description}</p>
                    {resource.relevanceTags ? (
                      <div className="flex flex-wrap gap-1.5">
                        {resource.relevanceTags
                          .split(",")
                          .map((tag) => tag.trim())
                          .filter(Boolean)
                          .slice(0, 5)
                          .map((tag) => (
                            <ToneBadge key={tag} tone="neutral">
                              {tag}
                            </ToneBadge>
                          ))}
                      </div>
                    ) : null}
                    <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-line pt-3 text-sm">
                      {resource.externalLink ? (
                        <a
                          href={resource.externalLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-medium text-brand hover:underline"
                        >
                          Visit website <ExternalLink size={13} />
                        </a>
                      ) : null}
                      {resource.contactPhone ? (
                        <a
                          href={`tel:${resource.contactPhone.replace(/[^+\d]/g, "")}`}
                          className="inline-flex items-center gap-1.5 text-muted hover:text-brand"
                        >
                          <Phone size={13} /> {resource.contactPhone}
                        </a>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <p className="mt-8 flex items-center gap-2 text-xs text-faint">
        <Mail size={14} aria-hidden="true" />
        Resources are informational. In immediate danger, contact your local emergency services.
      </p>
    </>
  );
}
