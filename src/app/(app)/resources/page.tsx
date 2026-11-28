import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireViewer } from "@/components/app/access";
import { ExternalLink, LifeBuoy, Mail, Phone, Search } from "lucide-react";
import { paramValue } from "@/components/app/format";
import { VChip } from "@/components/darktech";

export const metadata = { title: "Support resources" };

function categoryLabel(value: string): string {
  return value
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function PageHead({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <header className="mb-7 border-b border-[var(--line)] pb-7">
      {eyebrow ? <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-[#52a8ff]">{eyebrow}</p> : null}
      <h1 className="font-display text-[clamp(30px,4vw,46px)] font-medium leading-[1.04] tracking-[-0.04em] text-white">
        {title}
      </h1>
      {description ? <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#999999]">{description}</p> : null}
    </header>
  );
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
      <PageHead
        eyebrow="Workspace"
        title="Support resources"
        description="Practical help, mapped to the harms and platforms in your reports. External services have their own privacy terms."
      />

      <form method="get" action="/resources" className="card mb-7 flex flex-wrap items-end gap-3 p-5">
        <label className="min-w-64 flex-1">
          <span className="label">Search resources</span>
          <span className="relative block">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#999999]" aria-hidden="true" />
            <input
              className="input pl-9"
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Try anxiety, image sharing, platform name…"
              aria-label="Search resources"
            />
          </span>
        </label>
        <button type="submit" className="btn-square">Search</button>
        {q ? (
          <Link href="/resources" className="px-3 py-2 font-mono text-[12px] text-[#999999] hover:text-[#52a8ff]">
            Clear
          </Link>
        ) : null}
      </form>

      {resources.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 px-5 py-14 text-center">
          <LifeBuoy size={20} strokeWidth={1.7} className="text-[#999999]" aria-hidden="true" />
          <p className="data-row text-white">No resources matched</p>
          <p className="data-row">Try a broader term, or clear the search to see everything available.</p>
          <Link href="/resources" className="mt-2 text-sm text-[#52a8ff] hover:underline">Show all resources</Link>
        </div>
      ) : (
        <div className="space-y-9">
          {Array.from(groups.entries()).map(([category, items]) => (
            <section key={category}>
              <div className="mb-4 flex flex-wrap items-center gap-3 border-b border-[var(--line)] pb-3">
                <h2 className="font-mono text-[12px] font-medium uppercase tracking-[0.18em] text-[#999999]">
                  {categoryLabel(category)}
                </h2>
                <VChip status="neutral">{String(items.length).padStart(2, "0")}</VChip>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {items.map((resource) => (
                  <article key={resource.id} className="card flex flex-col gap-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-[17px] font-medium leading-snug tracking-[-0.03em] text-white">
                        {resource.title}
                      </h3>
                      <span className="grid size-9 shrink-0 place-items-center border border-[var(--line)] bg-[#0a0a0a] text-[#52a8ff]">
                        <LifeBuoy size={17} strokeWidth={1.7} aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-pretty text-sm leading-relaxed text-[#999999]">{resource.description}</p>
                    {resource.relevanceTags ? (
                      <div className="flex flex-wrap gap-1.5">
                        {resource.relevanceTags
                          .split(",")
                          .map((tag) => tag.trim())
                          .filter(Boolean)
                          .slice(0, 5)
                          .map((tag) => (
                            <VChip key={tag} status="neutral">{tag}</VChip>
                          ))}
                      </div>
                    ) : null}
                    <div className="mt-auto flex flex-wrap items-center gap-4 border-t border-[var(--line)] pt-4">
                      {resource.externalLink ? (
                        <a
                          href={resource.externalLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-[12px] uppercase tracking-[0.08em] text-[#52a8ff] hover:underline"
                        >
                          Visit website <ExternalLink size={13} aria-hidden="true" />
                        </a>
                      ) : null}
                      {resource.contactPhone ? (
                        <a
                          href={`tel:${resource.contactPhone.replace(/[^+\d]/g, "")}`}
                          className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#999999] hover:text-[#52a8ff]"
                        >
                          <Phone size={13} aria-hidden="true" /> {resource.contactPhone}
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

      <p className="data-row mt-9 flex items-center gap-2 border-t border-[var(--line)] pt-5">
        <Mail size={14} aria-hidden="true" />
        Resources are informational. In immediate danger, contact your local emergency services.
      </p>
    </>
  );
}
