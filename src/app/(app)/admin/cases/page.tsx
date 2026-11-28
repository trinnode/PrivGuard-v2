import Link from "next/link";
import { ArrowUpRight, FolderOpen, Users } from "lucide-react";
import type { CaseStatus, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/components/app/access";
import { FilterBar } from "@/components/app/filter-bar";
import {
  Card,
  EmptyState,
  PageHeader,
  Pagination,
  RiskBadge,
  ToneBadge,
  TableCell,
  TableHead,
} from "@/components/app/ui";
import { clamp, formatDate, pageValue, paramValue } from "@/components/app/format";

export const metadata = { title: "Cases" };

type SearchParams = Record<string, string | string[] | undefined>;
const PAGE_SIZE = 12;

const caseStatusConfig: Record<CaseStatus, { label: string; tone: "info" | "accent" | "success" | "neutral" }> = {
  OPEN: { label: "Open", tone: "info" },
  ACTIVE: { label: "Active", tone: "accent" },
  RESOLVED: { label: "Resolved", tone: "success" },
  CLOSED: { label: "Closed", tone: "neutral" },
};

const caseStatusOptions = (Object.keys(caseStatusConfig) as CaseStatus[]).map((value) => ({
  value,
  label: caseStatusConfig[value].label,
}));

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

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Cases"
        description="Pseudonymous groupings of related reports. Membership and links never expose reporter contact details."
        actions={
          <span className="numeric rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2 text-xs text-muted">
            {total} cases
          </span>
        }
      />

      <FilterBar
        action="/admin/cases"
        q={q}
        queryLabel="Search case code or summary"
        fields={[{ name: "status", label: "Case status", options: caseStatusOptions }]}
      />

      <Card bodyClassName="px-0 py-0">
        {cases.length === 0 ? (
          <EmptyState icon={FolderOpen} title="No cases found" description="Cases appear once reviewers group related reports." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] border-collapse">
              <caption className="sr-only">Correlated incident cases</caption>
              <thead>
                <tr>
                  <TableHead>Case</TableHead>
                  <TableHead>Summary</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Members</TableHead>
                  <TableHead>Links</TableHead>
                  <TableHead>Risk</TableHead>
                  <TableHead>Lead</TableHead>
                  <TableHead>Updated</TableHead>
                </tr>
              </thead>
              <tbody>
                {cases.map((incidentCase) => {
                  const risks = incidentCase.incidents.map((incident) => incident.riskScore);
                  const maxRisk = risks.length > 0 ? Math.max(...risks) : incidentCase.riskLevel;
                  return (
                    <tr key={incidentCase.id} className="transition-colors hover:bg-sunken/60">
                      <TableCell className="whitespace-nowrap font-medium">
                        <span className="numeric text-ink">{incidentCase.caseCode}</span>
                      </TableCell>
                      <TableCell className="max-w-80">
                        <p className="truncate text-sm" title={incidentCase.summary ?? undefined}>
                          {incidentCase.summary ?? <span className="text-faint">No summary</span>}
                        </p>
                        {incidentCase.incidents.length > 0 ? (
                          <p className="mt-1 flex flex-wrap gap-1">
                            {incidentCase.incidents.map((incident) => (
                              <Link
                                key={incident.referenceCode}
                                href={`/admin/incidents/${incident.referenceCode}`}
                                className="numeric rounded border border-line px-1.5 py-0.5 text-[0.65rem] text-muted hover:border-brand hover:text-brand"
                              >
                                {incident.referenceCode}
                              </Link>
                            ))}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <ToneBadge tone={caseStatusConfig[incidentCase.status].tone}>
                          {caseStatusConfig[incidentCase.status].label}
                        </ToneBadge>
                      </TableCell>
                      <TableCell className="numeric">
                        <span className="inline-flex items-center gap-1.5">
                          <Users size={14} className="text-faint" aria-hidden="true" />
                          {incidentCase._count.incidents}
                        </span>
                      </TableCell>
                      <TableCell className="numeric">{incidentCase._count.links}</TableCell>
                      <TableCell>
                        <RiskBadge score={maxRisk} />
                      </TableCell>
                      <TableCell className="text-muted">{incidentCase.lead?.name ?? "Unassigned"}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          {formatDate(incidentCase.updatedAt)}
                          <ArrowUpRight size={13} className="text-faint" aria-hidden="true" />
                        </span>
                      </TableCell>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} totalPages={totalPages} pathname="/admin/cases" params={paginationParams} />
      </Card>
    </>
  );
}
