import Link from "next/link";
import { ArrowUpRight, FileText, ShieldCheck } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { labelFor, INCIDENT_CLASSIFICATIONS, PLATFORM_CATEGORIES } from "@/lib/taxonomy";
import { concealmentConfig, statusConfig } from "@/lib/constants";
import { requireViewer, scopeFor } from "@/components/app/access";
import {
  classificationOptions,
  concealmentOptions,
  incidentSeverityOptions,
  platformOptions,
  statusOptions,
} from "@/components/app/filter-options";
import { FilterBar } from "@/components/app/filter-bar";
import {
  Card,
  ConcealmentBadge,
  EmptyState,
  FlagBadge,
  ModerationBadge,
  PageHeader,
  Pagination,
  SeverityBadge,
  StatusBadge,
  TableCell,
  TableHead,
  ToneBadge,
} from "@/components/app/ui";
import { clamp, formatDate, pageValue, paramValue } from "@/components/app/format";

export const metadata = { title: "My reports" };

type SearchParams = Record<string, string | string[] | undefined>;
const PAGE_SIZE = 10;

export default async function IncidentsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const viewer = await requireViewer();
  const params = await searchParams;

  const q = paramValue(params.q);
  const status = paramValue(params.status);
  const classification = paramValue(params.classification);
  const platform = paramValue(params.platform);
  const severity = paramValue(params.severity);
  const concealment = paramValue(params.concealment);

  const clauses: Prisma.IncidentWhereInput[] = [scopeFor(viewer)];

  if (q) {
    clauses.push({
      OR: [
        { referenceCode: { contains: q, mode: "insensitive" } },
        { classification: { contains: q, mode: "insensitive" } },
        { platformName: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (status && status in statusConfig) {
    clauses.push({ status: status as keyof typeof statusConfig });
  }
  if (classification && INCIDENT_CLASSIFICATIONS.some((item) => item.value === classification)) {
    clauses.push({ classification });
  }
  if (platform && PLATFORM_CATEGORIES.some((item) => item.value === platform)) {
    clauses.push({ platformCategory: platform });
  }
  const severityNumber = Number.parseInt(severity, 10);
  if (severityNumber >= 1 && severityNumber <= 4) {
    clauses.push({ severityRating: severityNumber });
  }
  if (concealment && concealment in concealmentConfig) {
    clauses.push({ concealmentStatus: concealment as keyof typeof concealmentConfig });
  }

  const where: Prisma.IncidentWhereInput = { AND: clauses };

  const total = await prisma.incident.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = clamp(pageValue(params.page), 1, totalPages);

  const incidents = await prisma.incident.findMany({
    where,
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      referenceCode: true,
      classification: true,
      platformCategory: true,
      platformName: true,
      severityRating: true,
      status: true,
      moderationStatus: true,
      concealmentStatus: true,
      createdAt: true,
      flags: {
        where: { status: { in: ["OPEN", "INVESTIGATING"] } },
        select: { flagType: true },
        take: 3,
      },
    },
  });

  const paginationParams: Record<string, string> = {};
  if (q) paginationParams.q = q;
  if (status) paginationParams.status = status;
  if (classification) paginationParams.classification = classification;
  if (platform) paginationParams.platform = platform;
  if (severity) paginationParams.severity = severity;
  if (concealment) paginationParams.concealment = concealment;

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="My reports"
        description="Every report visible to you, with its review and identity-protection state. Select a reference to read the full record."
        actions={
          <span className="numeric rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2 text-xs text-muted">
            {total} total
          </span>
        }
      />

      <FilterBar
        action="/incidents"
        q={q}
        fields={[
          { name: "status", label: "Status", options: statusOptions },
          { name: "classification", label: "Classification", options: classificationOptions },
          { name: "platform", label: "Platform", options: platformOptions },
          { name: "severity", label: "Severity", options: incidentSeverityOptions },
          { name: "concealment", label: "Identity", options: concealmentOptions },
        ]}
      />

      <Card bodyClassName="px-0 py-0">
        {incidents.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No matching reports"
            description="Try clearing a filter, or submit a new report to begin."
            action={
              <Link href="/incidents" className="text-sm font-medium text-brand hover:underline">
                Clear filters
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[64rem] border-collapse">
              <caption className="sr-only">Your incident reports with filters applied</caption>
              <thead>
                <tr>
                  <TableHead>Reference</TableHead>
                  <TableHead>Classification</TableHead>
                  <TableHead>Platform</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Triage</TableHead>
                  <TableHead>Identity</TableHead>
                  <TableHead>Flags</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>
                    <span className="sr-only">Open</span>
                  </TableHead>
                </tr>
              </thead>
              <tbody>
                {incidents.map((incident) => (
                  <tr key={incident.id} className="transition-colors hover:bg-sunken/60">
                    <TableCell className="whitespace-nowrap font-medium">
                      <Link href={`/incidents/${incident.referenceCode}`} className="numeric text-brand hover:underline">
                        {incident.referenceCode}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-56 truncate" title={labelFor(INCIDENT_CLASSIFICATIONS, incident.classification)}>
                      {labelFor(INCIDENT_CLASSIFICATIONS, incident.classification)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted">
                      {incident.platformName ?? labelFor(PLATFORM_CATEGORIES, incident.platformCategory)}
                    </TableCell>
                    <TableCell>
                      <SeverityBadge
                        severity={
                          incident.severityRating === 1
                            ? "LOW"
                            : incident.severityRating === 2
                              ? "MEDIUM"
                              : incident.severityRating === 3
                                ? "HIGH"
                                : "CRITICAL"
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={incident.status} />
                    </TableCell>
                    <TableCell>
                      <ModerationBadge status={incident.moderationStatus} />
                    </TableCell>
                    <TableCell>
                      <ConcealmentBadge status={incident.concealmentStatus} />
                    </TableCell>
                    <TableCell>
                      {incident.flags.length === 0 ? (
                        <span className="text-xs text-faint">None</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {incident.flags.map((flag, index) => (
                            <FlagBadge key={`${flag.flagType}-${index}`} type={flag.flagType} />
                          ))}
                          {incident.flags.length > 3 ? (
                            <ToneBadge tone="neutral">+{incident.flags.length - 3}</ToneBadge>
                          ) : null}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted">{formatDate(incident.createdAt)}</TableCell>
                    <TableCell>
                      <Link
                        href={`/incidents/${incident.referenceCode}`}
                        aria-label={`Open report ${incident.referenceCode}`}
                        className="inline-grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-brand-soft hover:text-brand"
                      >
                        <ArrowUpRight size={16} />
                      </Link>
                    </TableCell>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          page={page}
          totalPages={totalPages}
          pathname="/incidents"
          params={paginationParams}
        />
      </Card>

      <p className="mt-4 flex items-center gap-2 text-xs text-faint">
        <ShieldCheck size={14} aria-hidden="true" />
        Identity labels show protection state only — never private contact details.
      </p>
    </>
  );
}
