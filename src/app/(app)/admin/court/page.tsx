import Link from "next/link";
import { ArrowUpRight, Scale, ShieldAlert } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { labelFor, INCIDENT_CLASSIFICATIONS } from "@/lib/taxonomy";
import { requireStaff } from "@/components/app/access";
import type { ChipStatus } from "@/components/darktech";
import { VChip } from "@/components/darktech";
import { clamp, formatDateTime, pageValue, paramValue } from "@/components/app/format";

export const metadata = { title: "Agent court" };

type SearchParams = Record<string, string | string[] | undefined>;
const PAGE_SIZE = 12;

type Tone = "neutral" | "brand" | "accent" | "success" | "warning" | "danger" | "info";

function chipStatus(tone: Tone): ChipStatus {
  if (tone === "brand" || tone === "info") return "active";
  if (tone === "success" || tone === "accent") return "pass";
  if (tone === "warning") return "warn";
  if (tone === "danger") return "fail";
  return "neutral";
}

function Chip({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <VChip status={chipStatus(tone)}>{children}</VChip>;
}

function PageHead({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-col gap-5 border-b border-[var(--line)] pb-7 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-[#52a8ff]">{eyebrow}</p> : null}
        <h1 className="font-display text-[clamp(30px,4vw,46px)] font-medium leading-[1.04] tracking-[-0.04em] text-white">
          {title}
        </h1>
        {description ? <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#999999]">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

const runStatusOptions = [
  { value: "QUEUED", label: "Queued" },
  { value: "RUNNING", label: "Running" },
  { value: "COMPLETED", label: "Completed" },
  { value: "FAILED", label: "Failed" },
];
const reviewOptions = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "OVERRIDDEN", label: "Overridden" },
];

export default async function CourtListPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireStaff();
  const params = await searchParams;

  const q = paramValue(params.q);
  const status = paramValue(params.status);
  const review = paramValue(params.review);

  const clauses: Prisma.AgentRunWhereInput[] = [];
  if (q) clauses.push({ incident: { referenceCode: { contains: q, mode: "insensitive" } } });
  if (runStatusOptions.some((option) => option.value === status)) {
    clauses.push({ status: status as "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" });
  }
  if (reviewOptions.some((option) => option.value === review)) {
    clauses.push({ humanReview: review as "PENDING" | "APPROVED" | "REJECTED" | "OVERRIDDEN" });
  }
  const where: Prisma.AgentRunWhereInput = clauses.length > 0 ? { AND: clauses } : {};

  const total = await prisma.agentRun.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = clamp(pageValue(params.page), 1, totalPages);

  const runs = await prisma.agentRun.findMany({
    where,
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    orderBy: { startedAt: "desc" },
    include: {
      incident: { select: { referenceCode: true, classification: true } },
      verdicts: { select: { role: true, riskScore: true } },
      _count: { select: { verdicts: true, findings: true } },
      reviewedBy: { select: { name: true } },
    },
  });

  const paginationParams: Record<string, string> = {};
  if (q) paginationParams.q = q;
  if (status) paginationParams.status = status;
  if (review) paginationParams.review = review;

  const columns = [
    "Run / trace",
    "Report",
    "Classification",
    "Status",
    "Human review",
    "Risk",
    "Verdicts",
    "Findings",
    "Started",
    "Open",
  ];

  return (
    <>
      <PageHead
        eyebrow="Operations / Admin"
        title="Agent court"
        description="A supervised panel of six advisory roles. Every verdict is non-binding: people approve, reject or override the recommendation."
        actions={<span className="data-row border border-[var(--line)] bg-[#0a0a0a] px-3 py-2">{total} runs</span>}
      />

      <div className="mb-5 flex items-start gap-3 border border-[var(--line)] bg-[#0a0a0a] px-4 py-4">
        <ShieldAlert size={17} className="mt-0.5 shrink-0 text-[#999999]" aria-hidden="true" />
        <p className="data-row leading-relaxed">
          <span className="font-semibold text-white">ADVISORY ONLY.</span> Agent verdicts are decision support. They never
          change moderation status, concealment or case outcomes on their own.
        </p>
      </div>

      <form method="get" action="/admin/court" className="card mb-5 px-5 py-5">
        <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.14em] text-[#999999]">Filters</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="label">Search</span>
            <input className="input" type="search" name="q" defaultValue={q} placeholder="Search by report reference" aria-label="Search by report reference" />
          </label>
          <label className="block">
            <span className="label">Run status</span>
            <select className="input" name="status" defaultValue="" aria-label="Run status">
              <option value="">All</option>
              {runStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Human review</span>
            <select className="input" name="review" defaultValue="" aria-label="Human review">
              <option value="">All</option>
              {reviewOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button type="submit" className="btn-square">Apply filters</button>
            <Link href="/admin/court" className="px-3 py-2 font-mono text-[12px] text-[#999999] hover:text-[#52a8ff]">
              Clear
            </Link>
          </div>
        </div>
      </form>

      <section className="card overflow-hidden">
        {runs.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-5 py-14 text-center">
            <Scale size={20} strokeWidth={1.7} className="text-[#999999]" aria-hidden="true" />
            <p className="data-row text-white">No agent runs yet</p>
            <p className="data-row">Runs appear here after a reviewer requests an advisory review for a report.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[58rem] border-collapse">
              <caption className="sr-only">Agent court runs and human review status</caption>
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th
                      key={column}
                      scope="col"
                      className="border-b border-[var(--line)] px-4 py-3 text-left font-mono text-[11px] font-normal uppercase tracking-[0.14em] text-[#999999]"
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => {
                  const risks = run.verdicts.map((verdict) => verdict.riskScore);
                  const maxRisk = risks.length > 0 ? Math.max(...risks) : 0;
                  const judge = run.verdicts.find((verdict) => verdict.role === "JUDGE");
                  return (
                    <tr key={run.id} className="align-top transition-colors hover:bg-white/[0.025]">
                      <td className="data-row whitespace-nowrap border-b border-[var(--line)] px-4 py-3">
                        <span className="flex items-center gap-2">
                          <span className={`h-[6px] w-[6px] shrink-0 ${run.status === "COMPLETED" ? "bg-[#62c073]" : run.status === "FAILED" ? "bg-white" : "bg-[#52a8ff]"}`} aria-hidden="true" />
                          <Link href={`/admin/court/${run.id}`} className="text-[#52a8ff] hover:underline">
                            {run.id.slice(0, 12)}
                          </Link>
                        </span>
                        <span className="mt-1 block text-[10px] text-[#999999]">TRC-{run.id.slice(0, 8).toUpperCase()}</span>
                      </td>
                      <td className="data-row whitespace-nowrap border-b border-[var(--line)] px-4 py-3">
                        {run.incident ? (
                          <Link href={`/admin/incidents/${run.incident.referenceCode}`} className="text-[#52a8ff] hover:underline">
                            {run.incident.referenceCode}
                          </Link>
                        ) : (
                          <span className="text-[#999999]">Unlinked</span>
                        )}
                      </td>
                      <td className="data-row max-w-52 border-b border-[var(--line)] px-4 py-3" title={run.incident ? labelFor(INCIDENT_CLASSIFICATIONS, run.incident.classification) : undefined}>
                        <span className="block truncate">{run.incident ? labelFor(INCIDENT_CLASSIFICATIONS, run.incident.classification) : "—"}</span>
                      </td>
                      <td className="border-b border-[var(--line)] px-4 py-3">
                        <Chip tone={run.status === "COMPLETED" ? "success" : run.status === "FAILED" ? "danger" : "info"}>{run.status}</Chip>
                      </td>
                      <td className="border-b border-[var(--line)] px-4 py-3">
                        <Chip tone={run.humanReview === "PENDING" ? "neutral" : "brand"}>
                          {run.humanReview}{run.reviewedBy ? ` · ${run.reviewedBy.name}` : ""}
                        </Chip>
                      </td>
                      <td className="border-b border-[var(--line)] px-4 py-3">
                        <Chip tone={maxRisk >= 75 ? "danger" : maxRisk >= 50 ? "accent" : maxRisk >= 25 ? "warning" : "neutral"}>
                          {judge ? `judge ${judge.riskScore}` : `max ${maxRisk}`}
                        </Chip>
                      </td>
                      <td className="data-row border-b border-[var(--line)] px-4 py-3 text-white">{run._count.verdicts}/6</td>
                      <td className="data-row border-b border-[var(--line)] px-4 py-3 text-white">{run._count.findings}</td>
                      <td className="data-row whitespace-nowrap border-b border-[var(--line)] px-4 py-3">{formatDateTime(run.startedAt)}</td>
                      <td className="border-b border-[var(--line)] px-4 py-3">
                        <Link
                          href={`/admin/court/${run.id}`}
                          aria-label={`Open run ${run.id}`}
                          className="grid size-8 place-items-center border border-[var(--line)] bg-[#0a0a0a] text-[#999999] transition-colors hover:border-[#52a8ff] hover:text-[#52a8ff]"
                        >
                          <ArrowUpRight size={16} aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <nav className="flex items-center justify-between gap-3 border-t border-[var(--line)] px-5 py-3" aria-label="Pagination">
          <span className="data-row">
            Page <span className="text-white">{page}</span> of <span className="text-white">{totalPages}</span>
          </span>
          <div className="flex items-center gap-2">
            {page > 1 ? (
              <Link href={`/admin/court?${new URLSearchParams({ ...paginationParams, page: String(page - 1) }).toString()}`} className="btn-square btn-square-ghost">
                Previous
              </Link>
            ) : (
              <span className="btn-square btn-square-ghost opacity-50" aria-disabled="true">Previous</span>
            )}
            {page < totalPages ? (
              <Link href={`/admin/court?${new URLSearchParams({ ...paginationParams, page: String(page + 1) }).toString()}`} className="btn-square btn-square-ghost">
                Next
              </Link>
            ) : (
              <span className="btn-square btn-square-ghost opacity-50" aria-disabled="true">Next</span>
            )}
          </div>
        </nav>
      </section>
    </>
  );
}
