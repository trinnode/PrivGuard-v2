import Link from "next/link";
import { ArrowUpRight, FolderOpen, Users } from "lucide-react";
import type { CaseStatus, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/components/app/access";
import type { ChipStatus } from "@/components/darktech";
import { VChip } from "@/components/darktech";
import { clamp, formatDate, pageValue, paramValue } from "@/components/app/format";

export const metadata = { title: "Cases" };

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

const caseStatusConfig: Record<CaseStatus, { label: string; tone: Tone }> = {
  OPEN: { label: "Open", tone: "info" },
  ACTIVE: { label: "Active", tone: "accent" },
  RESOLVED: { label: "Resolved", tone: "success" },
  CLOSED: { label: "Closed", tone: "neutral" },
};

const caseStatusOptions = (Object.keys(caseStatusConfig) as CaseStatus[]).map((value) => ({
  value,
  label: caseStatusConfig[value].label,
}));

const riskTone = (score: number): Tone =>
  score >= 75 ? "danger" : score >= 50 ? "accent" : score >= 25 ? "warning" : "neutral";

export default async function CasesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireStaff();
  const params = await searchParams;

  const q = paramValue(params.q);
  const status = paramValue(params.status);
  const clauses: Prisma.IncidentCaseWhereInput[] = [];
  if (q) {
    clauses.push({
      OR: [
        { caseCode: { contains: q, mode: "insensitive" } },
        { summary: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (status in caseStatusConfig) clauses.push({ status: status as CaseStatus });
  const where: Prisma.IncidentCaseWhereInput = clauses.length > 0 ? { AND: clauses } : {};

  const total = await prisma.incidentCase.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = clamp(pageValue(params.page), 1, totalPages);

  const cases = await prisma.incidentCase.findMany({
    where,
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    orderBy: { updatedAt: "desc" },
    include: {
      lead: { select: { name: true } },
      _count: { select: { incidents: true, links: true } },
      incidents: {
        select: { referenceCode: true, riskScore: true },
        orderBy: { riskScore: "desc" },
        take: 4,
      },
    },
  });

  const paginationParams: Record<string, string> = {};
  if (q) paginationParams.q = q;
  if (status) paginationParams.status = status;

  const columns = ["Case", "Summary", "Status", "Members", "Links", "Risk", "Lead", "Updated"];

  return (
    <>
      <PageHead
        eyebrow="Operations / Admin"
        title="Cases"
        description="Pseudonymous groupings of related reports. Membership and links never expose reporter contact details."
        actions={<span className="data-row border border-[var(--line)] bg-[#0a0a0a] px-3 py-2">{total} cases</span>}
      />

      <form method="get" action="/admin/cases" className="card mb-5 px-5 py-5">
        <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.14em] text-[#999999]">Filters</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="label">Search</span>
            <input className="input" type="search" name="q" defaultValue={q} placeholder="Search case code or summary" aria-label="Search case code or summary" />
          </label>
          <label className="block">
            <span className="label">Case status</span>
            <select className="input" name="status" defaultValue="" aria-label="Case status">
              <option value="">All</option>
              {caseStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button type="submit" className="btn-square">Apply filters</button>
            <Link href="/admin/cases" className="px-3 py-2 font-mono text-[12px] text-[#999999] hover:text-[#52a8ff]">
              Clear
            </Link>
          </div>
        </div>
      </form>

      <section className="card overflow-hidden">
        {cases.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-5 py-14 text-center">
            <FolderOpen size={20} strokeWidth={1.7} className="text-[#999999]" aria-hidden="true" />
            <p className="data-row text-white">No cases found</p>
            <p className="data-row">Cases appear once reviewers group related reports.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] border-collapse">
              <caption className="sr-only">Correlated incident cases</caption>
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
                {cases.map((incidentCase) => {
                  const risks = incidentCase.incidents.map((incident) => incident.riskScore);
                  const maxRisk = risks.length > 0 ? Math.max(...risks) : incidentCase.riskLevel;
                  return (
                    <tr key={incidentCase.id} className="align-top transition-colors hover:bg-white/[0.025]">
                      <td className="data-row whitespace-nowrap border-b border-[var(--line)] px-4 py-3 text-white">
                        {incidentCase.caseCode}
                      </td>
                      <td className="data-row max-w-80 border-b border-[var(--line)] px-4 py-3">
                        <p className="truncate text-white" title={incidentCase.summary ?? undefined}>
                          {incidentCase.summary ?? <span className="text-[#999999]">No summary</span>}
                        </p>
                        {incidentCase.incidents.length > 0 ? (
                          <p className="mt-2 flex flex-wrap gap-1.5">
                            {incidentCase.incidents.map((incident) => (
                              <Link
                                key={incident.referenceCode}
                                href={`/admin/incidents/${incident.referenceCode}`}
                                className="border border-[var(--line)] bg-[#0a0a0a] px-1.5 py-0.5 font-mono text-[10px] text-[#999999] transition-colors hover:border-[#52a8ff] hover:text-[#52a8ff]"
                              >
                                {incident.referenceCode}
                              </Link>
                            ))}
                          </p>
                        ) : null}
                      </td>
                      <td className="border-b border-[var(--line)] px-4 py-3">
                        <Chip tone={caseStatusConfig[incidentCase.status].tone}>{caseStatusConfig[incidentCase.status].label}</Chip>
                      </td>
                      <td className="data-row border-b border-[var(--line)] px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-white">
                          <Users size={14} className="text-[#999999]" aria-hidden="true" />
                          {incidentCase._count.incidents}
                        </span>
                      </td>
                      <td className="data-row border-b border-[var(--line)] px-4 py-3 text-white">{incidentCase._count.links}</td>
                      <td className="border-b border-[var(--line)] px-4 py-3">
                        <Chip tone={riskTone(maxRisk)}>risk {maxRisk}</Chip>
                      </td>
                      <td className="data-row border-b border-[var(--line)] px-4 py-3">{incidentCase.lead?.name ?? "Unassigned"}</td>
                      <td className="data-row whitespace-nowrap border-b border-[var(--line)] px-4 py-3">
                        <span className="inline-flex items-center gap-2">
                          {formatDate(incidentCase.updatedAt)}
                          <ArrowUpRight size={13} className="text-[#999999]" aria-hidden="true" />
                        </span>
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
              <Link href={`/admin/cases?${new URLSearchParams({ ...paginationParams, page: String(page - 1) }).toString()}`} className="btn-square btn-square-ghost">
                Previous
              </Link>
            ) : (
              <span className="btn-square btn-square-ghost opacity-50" aria-disabled="true">Previous</span>
            )}
            {page < totalPages ? (
              <Link href={`/admin/cases?${new URLSearchParams({ ...paginationParams, page: String(page + 1) }).toString()}`} className="btn-square btn-square-ghost">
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
