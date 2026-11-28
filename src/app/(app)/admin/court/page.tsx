import Link from "next/link";
import { ArrowUpRight, Scale, ShieldAlert } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { labelFor, INCIDENT_CLASSIFICATIONS } from "@/lib/taxonomy";
import { requireStaff } from "@/components/app/access";
import { FilterBar } from "@/components/app/filter-bar";
import {
  Card,
  EmptyState,
  PageHeader,
  Pagination,
  ToneBadge,
  TableCell,
  TableHead,
} from "@/components/app/ui";
import { clamp, formatDateTime, pageValue, paramValue } from "@/components/app/format";

export const metadata = { title: "Agent court" };

type SearchParams = Record<string, string | string[] | undefined>;
const PAGE_SIZE = 12;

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

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Agent court"
        description="A supervised panel of six advisory roles. Every verdict is non-binding: people approve, reject or override the recommendation."
        actions={
          <span className="numeric rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2 text-xs text-muted">
            {total} runs
          </span>
        }
      />

      <div className="mb-5 flex items-start gap-3 rounded-[var(--radius-lg)] border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">
        <ShieldAlert size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p>
          <strong className="font-semibold">Advisory only.</strong> Agent verdicts are decision support. They never
          change moderation status, concealment or case outcomes on their own.
        </p>
      </div>

      <FilterBar
        action="/admin/court"
        q={q}
        queryLabel="Search by report reference"
        fields={[
          { name: "status", label: "Run status", options: runStatusOptions },
          { name: "review", label: "Human review", options: reviewOptions },
        ]}
      />

      <Card bodyClassName="px-0 py-0">
        {runs.length === 0 ? (
          <EmptyState
            icon={Scale}
            title="No agent runs yet"
            description="Runs appear here after a reviewer requests an advisory review for a report."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[58rem] border-collapse">
              <caption className="sr-only">Agent court runs and human review status</caption>
              <thead>
                <tr>
                  <TableHead>Run</TableHead>
                  <TableHead>Report</TableHead>
                  <TableHead>Classification</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Human review</TableHead>
                  <TableHead>Risk</TableHead>
                  <TableHead>Verdicts</TableHead>
                  <TableHead>Findings</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>
                    <span className="sr-only">Open</span>
                  </TableHead>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => {
                  const risks = run.verdicts.map((verdict) => verdict.riskScore);
                  const maxRisk = risks.length > 0 ? Math.max(...risks) : 0;
                  const judge = run.verdicts.find((verdict) => verdict.role === "JUDGE");
                  return (
                    <tr key={run.id} className="transition-colors hover:bg-sunken/60">
                      <TableCell className="numeric whitespace-nowrap font-medium">
                        <Link href={`/admin/court/${run.id}`} className="text-brand hover:underline">
                          {run.id.slice(0, 12)}…
                        </Link>
                      </TableCell>
                      <TableCell className="numeric whitespace-nowrap">
                        {run.incident ? (
                          <Link
                            href={`/admin/incidents/${run.incident.referenceCode}`}
                            className="text-brand hover:underline"
                          >
                            {run.incident.referenceCode}
                          </Link>
                        ) : (
                          <span className="text-faint">Unlinked</span>
                        )}
                      </TableCell>
                      <TableCell className="max-w-52 truncate">
                        {run.incident ? labelFor(INCIDENT_CLASSIFICATIONS, run.incident.classification) : "—"}
                      </TableCell>
                      <TableCell>
                        <ToneBadge
                          tone={run.status === "COMPLETED" ? "success" : run.status === "FAILED" ? "danger" : "info"}
                        >
                          {run.status}
                        </ToneBadge>
                      </TableCell>
                      <TableCell>
                        <ToneBadge tone={run.humanReview === "PENDING" ? "neutral" : "brand"}>
                          {run.humanReview}
                          {run.reviewedBy ? ` · ${run.reviewedBy.name}` : ""}
                        </ToneBadge>
                      </TableCell>
                      <TableCell>
                        <ToneBadge tone={maxRisk >= 75 ? "danger" : maxRisk >= 50 ? "accent" : maxRisk >= 25 ? "warning" : "neutral"}>
                          {judge ? `judge ${judge.riskScore}` : `max ${maxRisk}`}
                        </ToneBadge>
                      </TableCell>
                      <TableCell className="numeric">{run._count.verdicts}/6</TableCell>
                      <TableCell className="numeric">{run._count.findings}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted">{formatDateTime(run.startedAt)}</TableCell>
                      <TableCell>
                        <Link
                          href={`/admin/court/${run.id}`}
                          aria-label={`Open run ${run.id}`}
                          className="inline-grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-brand-soft hover:text-brand"
                        >
                          <ArrowUpRight size={16} />
                        </Link>
                      </TableCell>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} totalPages={totalPages} pathname="/admin/court" params={paginationParams} />
      </Card>
    </>
  );
}
