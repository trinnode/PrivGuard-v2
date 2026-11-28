import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { labelFor, INCIDENT_CLASSIFICATIONS } from "@/lib/taxonomy";
import { concealmentConfig, moderationConfig, statusConfig } from "@/lib/constants";
import { requireStaff } from "@/components/app/access";
import {
  classificationOptions,
  concealmentOptions,
  moderationOptions,
  statusOptions,
} from "@/components/app/filter-options";
import { FilterBar } from "@/components/app/filter-bar";
import {
  AssignmentForm,
  ConcealmentDecisionForm,
  ModerationForm,
  StatusForm,
} from "@/components/app/review-actions";
import {
  Card,
  ConcealmentBadge,
  EmptyState,
  FlagBadge,
  ModerationBadge,
  PageHeader,
  Pagination,
  RiskBadge,
  StatusBadge,
  TableCell,
  TableHead,
} from "@/components/app/ui";
import { clamp, formatDate, pageValue, paramValue } from "@/components/app/format";

export const metadata = { title: "Review queue" };

type SearchParams = Record<string, string | string[] | undefined>;
const PAGE_SIZE = 12;

export default async function AdminQueuePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireStaff();
  const params = await searchParams;

  const q = paramValue(params.q);
  const status = paramValue(params.status);
  const moderation = paramValue(params.moderation);
  const concealment = paramValue(params.concealment);
  const classification = paramValue(params.classification);
  const risk = paramValue(params.risk);
  const flagged = paramValue(params.flagged);

  const clauses: Prisma.IncidentWhereInput[] = [];
  if (q) {
    clauses.push({
      OR: [
        { referenceCode: { contains: q, mode: "insensitive" } },
        { classification: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (status && status in statusConfig) clauses.push({ status: status as keyof typeof statusConfig });
  if (moderation && moderation in moderationConfig) {
    clauses.push({ moderationStatus: moderation as keyof typeof moderationConfig });
  }
  if (concealment && concealment in concealmentConfig) {
    clauses.push({ concealmentStatus: concealment as keyof typeof concealmentConfig });
  }
  if (classification && INCIDENT_CLASSIFICATIONS.some((item) => item.value === classification)) {
    clauses.push({ classification });
  }
  if (risk === "high") clauses.push({ riskScore: { gte: 60 } });
  if (flagged === "true") clauses.push({ flags: { some: { status: { in: ["OPEN", "INVESTIGATING"] } } } });

  const where: Prisma.IncidentWhereInput = clauses.length > 0 ? { AND: clauses } : {};

  const [total, reviewers] = await Promise.all([
    prisma.incident.count({ where }),
    prisma.user.findMany({
      where: { role: { in: ["MODERATOR", "ADMIN"] } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 50,
    }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = clamp(pageValue(params.page), 1, totalPages);

  const incidents = await prisma.incident.findMany({
    where,
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    orderBy: [{ riskScore: "desc" }, { updatedAt: "desc" }],
    select: {
      id: true,
      referenceCode: true,
      classification: true,
      status: true,
      moderationStatus: true,
      concealmentStatus: true,
      riskScore: true,
      updatedAt: true,
      assignedToId: true,
      assignedTo: { select: { name: true } },
      reporter: { select: { alias: true, publicId: true } },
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
  if (moderation) paginationParams.moderation = moderation;
  if (concealment) paginationParams.concealment = concealment;
  if (classification) paginationParams.classification = classification;
  if (risk) paginationParams.risk = risk;
  if (flagged) paginationParams.flagged = flagged;

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Review queue"
        description="Human-controlled moderation. Concealment approvals, triage states and assignments are recorded as decisions — agent output never changes them automatically."
        actions={
          <span className="numeric rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2 text-xs text-muted">
            {total} in view
          </span>
        }
      />

      <FilterBar
        action="/admin/queue"
        q={q}
        queryLabel="Search reference or classification"
        fields={[
          { name: "status", label: "Incident status", options: statusOptions },
          { name: "moderation", label: "Triage", options: moderationOptions },
          { name: "concealment", label: "Identity", options: concealmentOptions },
          { name: "classification", label: "Classification", options: classificationOptions },
          {
            name: "risk",
            label: "Risk",
            options: [
              { value: "high", label: "60 and above" },
              { value: "normal", label: "Below 60" },
            ],
          },
          {
            name: "flagged",
            label: "Open flags",
            options: [
              { value: "true", label: "Flagged" },
              { value: "false", label: "Unflagged" },
            ],
          },
        ]}
      />

      <Card bodyClassName="px-0 py-0">
        {incidents.length === 0 ? (
          <EmptyState
            title="No reports match these filters"
            description="Clear a filter or widen the search to see more of the queue."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[86rem] border-collapse">
              <caption className="sr-only">Review queue of submitted incident reports</caption>
              <thead>
                <tr>
                  <TableHead>Reference</TableHead>
                  <TableHead>Reporter</TableHead>
                  <TableHead>Classification</TableHead>
                  <TableHead>Risk</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Triage</TableHead>
                  <TableHead>Identity</TableHead>
                  <TableHead>Concealment decision</TableHead>
                  <TableHead>Assignee</TableHead>
                  <TableHead>Flags</TableHead>
                  <TableHead>Updated</TableHead>
                </tr>
              </thead>
              <tbody>
                {incidents.map((incident) => (
                  <tr key={incident.id} className="align-top transition-colors hover:bg-sunken/40">
                    <TableCell className="whitespace-nowrap font-medium">
                      <Link
                        href={`/admin/incidents/${incident.referenceCode}`}
                        className="numeric text-brand hover:underline"
                      >
                        {incident.referenceCode}
                      </Link>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="numeric block text-xs text-ink">{incident.reporter?.alias ?? "Unlinked"}</span>
                      <span className="numeric block text-[0.65rem] text-faint">
                        {incident.reporter?.publicId.slice(0, 8) ?? "—"}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-52">
                      <span className="block truncate text-sm" title={labelFor(INCIDENT_CLASSIFICATIONS, incident.classification)}>
                        {labelFor(INCIDENT_CLASSIFICATIONS, incident.classification)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <RiskBadge score={incident.riskScore} />
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1.5">
                        <StatusBadge status={incident.status} />
                        <StatusForm
                          incidentId={incident.id}
                          referenceCode={incident.referenceCode}
                          current={incident.status}
                          options={statusOptions}
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1.5">
                        <ModerationBadge status={incident.moderationStatus} />
                        <ModerationForm
                          incidentId={incident.id}
                          referenceCode={incident.referenceCode}
                          current={incident.moderationStatus}
                          options={moderationOptions}
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <ConcealmentBadge status={incident.concealmentStatus} />
                    </TableCell>
                    <TableCell>
                      {incident.concealmentStatus === "REQUESTED" ? (
                        <div className="flex flex-wrap gap-1.5">
                          <ConcealmentDecisionForm
                            incidentId={incident.id}
                            referenceCode={incident.referenceCode}
                            decision="GRANTED"
                            label="Approve"
                          />
                          <ConcealmentDecisionForm
                            incidentId={incident.id}
                            referenceCode={incident.referenceCode}
                            decision="DENIED"
                            label="Deny"
                          />
                        </div>
                      ) : incident.concealmentStatus === "GRANTED" ? (
                        <ConcealmentDecisionForm
                          incidentId={incident.id}
                          referenceCode={incident.referenceCode}
                          decision="REVOKED"
                          label="Revoke"
                        />
                      ) : (
                        <span className="text-xs text-faint">No action</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <AssignmentForm
                        incidentId={incident.id}
                        referenceCode={incident.referenceCode}
                        current={incident.assignedToId}
                        reviewers={reviewers}
                      />
                      {incident.assignedTo ? (
                        <span className="mt-1 block text-[0.65rem] text-faint">{incident.assignedTo.name}</span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {incident.flags.length === 0 ? (
                        <span className="text-xs text-faint">None</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {incident.flags.map((flag, index) => (
                            <FlagBadge key={`${flag.flagType}-${index}`} type={flag.flagType} />
                          ))}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted">{formatDate(incident.updatedAt)}</TableCell>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} totalPages={totalPages} pathname="/admin/queue" params={paginationParams} />
      </Card>
    </>
  );
}
