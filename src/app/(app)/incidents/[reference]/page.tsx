import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bot,
  ExternalLink,
  FileText,
  HeartHandshake,
  ShieldCheck,
} from "lucide-react";
import type { EventType } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  ACTOR_CHOICES,
  DURATION_CHOICES,
  HARM_CATEGORIES,
  INCIDENT_CLASSIFICATIONS,
  PLATFORM_CATEGORIES,
  labelFor,
} from "@/lib/taxonomy";
import { concealmentConfig } from "@/lib/constants";
import { requireViewer, scopeFor } from "@/components/app/access";
import { ReporterNoteForm, RequestConcealmentForm, RequestCourtRunForm } from "@/components/app/review-actions";
import { PrintButton } from "@/components/app/print-button";
import {
  Card,
  ConcealmentBadge,
  DataRow,
  FlagBadge,
  PageHeader,
  SeverityBadge,
  StatusBadge,
  ToneBadge,
} from "@/components/app/ui";
import { formatDateTime, severityLabel } from "@/components/app/format";

export const metadata = { title: "Report detail" };

const eventLabels: Partial<Record<EventType, string>> = {
  CREATED: "Report created",
  EDITED: "Report edited",
  STATUS_CHANGED: "Status changed",
  CONCEALMENT_REQUESTED: "Concealment requested",
  CONCEALMENT_GRANTED: "Identity concealed",
  CONCEALMENT_DENIED: "Concealment denied",
  CONCEALMENT_REVOKED: "Concealment revoked",
  FLAGGED: "Flagged for review",
  ASSIGNED: "Assigned to reviewer",
  NOTE_ADDED: "Note added",
  EXPORTED: "Exported",
  MERGED: "Merged into a case",
  AGENT_REVIEWED: "Agent court run",
  DELETED: "Deleted",
};

/* Six-pixel status dot for the mono event stream. */
function eventDot(type: EventType): string {
  if (type === "CONCEALMENT_GRANTED") return "bg-success";
  if (type === "CONCEALMENT_DENIED" || type === "CONCEALMENT_REVOKED" || type === "DELETED") return "bg-ink-strong";
  if (type === "FLAGGED" || type === "CONCEALMENT_REQUESTED") return "bg-muted";
  return "bg-brand";
}

export default async function IncidentDetailPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const viewer = await requireViewer();
  const { reference } = await params;

  const incident = await prisma.incident.findFirst({
    where: { AND: [scopeFor(viewer), { referenceCode: reference }] },
    include: {
      harms: { orderBy: { severityScore: "desc" } },
      events: {
        orderBy: { createdAt: "asc" },
        ...(viewer.isAdmin ? {} : { where: { visibility: { in: ["REPORTER_VISIBLE", "BOTH"] } } }),
      },
      flags: { orderBy: { createdAt: "desc" } },
      notes: {
        orderBy: { createdAt: "desc" },
        ...(viewer.isAdmin ? {} : { where: { visibility: { in: ["REPORTER_VISIBLE", "BOTH"] } } }),
        include: {
          authorUser: { select: { name: true } },
          authorReporter: { select: { alias: true } },
        },
      },
      decisions: {
        where: { decisionType: "CONCEALMENT" },
        orderBy: { decidedAt: "desc" },
      },
      tags: { include: { tag: true } },
      case: { select: { id: true, caseCode: true, status: true } },
      agentRuns: {
        orderBy: { startedAt: "desc" },
        take: 1,
        include: {
          verdicts: { select: { role: true, summary: true, riskScore: true, confidence: true } },
          _count: { select: { verdicts: true } },
        },
      },
    },
  });

  if (!incident) notFound();

  const allResources = await prisma.resource.findMany({
    where: { isVisible: true },
    orderBy: [{ order: "asc" }, { title: "asc" }],
    take: 40,
  });
  const interests = new Set<string>([incident.classification, ...incident.harms.map((harm) => harm.harmCategory)]);
  const tagMatches = (value: string | null): boolean => {
    if (!value) return false;
    return value
      .split(",")
      .map((tag) => tag.trim())
      .some((tag) => interests.has(tag));
  };
  const recommended = allResources
    .filter(
      (resource) =>
        tagMatches(resource.incidentTypes) ||
        tagMatches(resource.harmCategories) ||
        tagMatches(resource.relevanceTags),
    )
    .slice(0, 4);
  const resources = recommended.length > 0 ? recommended : allResources.slice(0, 3);

  const latestRun = incident.agentRuns[0];
  const judgeVerdict = latestRun?.verdicts.find((verdict) => verdict.role === "JUDGE");
  const canRequestConcealment =
    !viewer.isAdmin &&
    (incident.concealmentStatus === "NONE" ||
      incident.concealmentStatus === "DENIED" ||
      incident.concealmentStatus === "REVOKED");

  return (
    <>
      <div className="no-print mb-5">
        <Link
          href="/incidents"
          className="inline-flex items-center gap-1.5 font-mono text-[12px] uppercase tracking-[0.08em] text-muted transition-colors hover:text-brand"
        >
          <ArrowLeft size={15} aria-hidden="true" /> Back to reports
        </Link>
      </div>

      <PageHeader
        eyebrow={`Report ${incident.referenceCode}`}
        title={labelFor(INCIDENT_CLASSIFICATIONS, incident.classification)}
        description="The complete report record. Identity-protection state is shown as a label; private contact details are never displayed here."
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <PrintButton />
            {viewer.isStaff ? (
              <Link href={`/admin/incidents/${incident.referenceCode}`} className="btn-square-ghost">
                Admin view <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <StatusBadge status={incident.status} />
        <ConcealmentBadge status={incident.concealmentStatus} />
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
        <ToneBadge tone="neutral">Reported {formatDateTime(incident.createdAt)}</ToneBadge>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card title="Report details" description="What was submitted">
            <dl>
              <DataRow label="Reference">
                <span className="data-strong">{incident.referenceCode}</span>
              </DataRow>
              <DataRow label="Platform">
                {incident.platformName ?? labelFor(PLATFORM_CATEGORIES, incident.platformCategory)}
              </DataRow>
              <DataRow label="Date of occurrence">{formatDateTime(incident.dateOfOccurrence)}</DataRow>
              <DataRow label="Severity">{severityLabel(incident.severityRating)}</DataRow>
              <DataRow label="Who was involved">{labelFor(ACTOR_CHOICES, incident.actorInvolvement)}</DataRow>
            </dl>
            <div className="mt-4 border-t border-line pt-4">
              <p className="label">Narrative</p>
              <p className="text-pretty text-sm leading-relaxed text-ink">{incident.narrative}</p>
            </div>
            {incident.tags.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-4">
                {incident.tags.map((link) => (
                  <ToneBadge key={link.id} tone="neutral">
                    {link.tag.label}
                  </ToneBadge>
                ))}
              </div>
            ) : null}
          </Card>

          <Card title="Harms recorded" description="Impact captured at submission">
            {incident.harms.length === 0 ? (
              <p className="font-mono text-[12px] text-muted">No individual harms were recorded.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {incident.harms.map((harm) => (
                  <li key={harm.id} className="border border-line bg-sunken/40 px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium text-ink">
                        {labelFor(HARM_CATEGORIES, harm.harmCategory)}
                      </p>
                      <ToneBadge tone={harm.severityScore >= 4 ? "danger" : harm.severityScore >= 3 ? "accent" : "neutral"}>
                        {harm.severityScore}/5
                      </ToneBadge>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-muted">
                      {harm.harmType} · {labelFor(DURATION_CHOICES, harm.duration)}
                    </p>
                    {harm.elaboration ? (
                      <p className="mt-2 text-xs leading-relaxed text-muted">{harm.elaboration}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Timeline" description="Append-only record of what happened to this report">
            {incident.events.length === 0 ? (
              <p className="font-mono text-[12px] text-muted">No timeline events are visible yet.</p>
            ) : (
              <ol className="border-t border-line">
                {incident.events.map((event) => (
                  <li key={event.id} className="data-row flex gap-3 border-b border-line py-3 last:border-0">
                    <span className={`mt-1 size-1.5 shrink-0 rounded-full ${eventDot(event.eventType)}`} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <span className="data-strong text-ink">
                          {eventLabels[event.eventType] ?? event.eventType.replaceAll("_", " ")}
                        </span>
                        <span className="shrink-0 text-muted">{formatDateTime(event.createdAt)}</span>
                      </div>
                      {event.reason ? <p className="mt-1 text-muted">{event.reason}</p> : null}
                      {event.fromValue || event.toValue ? (
                        <p className="mt-1 text-muted">
                          {event.fromValue ?? "—"}
                          <ArrowRight className="mx-1 inline size-3" aria-hidden="true" />
                          {event.toValue ?? "—"}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card title="Notes" description="Context added by reporters and reviewers">
            {incident.notes.length === 0 ? (
              <p className="mb-4 font-mono text-[12px] text-muted">No notes have been added.</p>
            ) : (
              <ul className="mb-5 space-y-3">
                {incident.notes.map((note) => (
                  <li key={note.id} className="border border-line bg-sunken/40 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="data-row data-strong">
                        {note.authorUser?.name ?? note.authorReporter?.alias ?? "Unknown author"}
                      </p>
                      <p className="data-row">{formatDateTime(note.createdAt)}</p>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-ink">{note.body}</p>
                    {note.isRedacted ? <span className="mt-2 block"><ToneBadge tone="warning">Redacted</ToneBadge></span> : null}
                  </li>
                ))}
              </ul>
            )}
            <div className="no-print border-t border-line pt-4">
              <ReporterNoteForm incidentId={incident.id} referenceCode={incident.referenceCode} />
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Identity & concealment" description="Your pseudonym protects this report">
            <dl>
              <DataRow label="Current state">
                <ConcealmentBadge status={incident.concealmentStatus} />
              </DataRow>
              <DataRow label="Protection reason">
                {incident.decisions[0]?.rationale ?? concealmentConfig[incident.concealmentStatus].label}
              </DataRow>
              <DataRow label="Case">
                {incident.case ? (
                  viewer.isStaff ? (
                    <Link href="/admin/cases" className="data-strong text-brand hover:underline">
                      {incident.case.caseCode}
                    </Link>
                  ) : (
                    <span className="data-strong">{incident.case.caseCode}</span>
                  )
                ) : (
                  <span className="text-muted">Not linked</span>
                )}
              </DataRow>
            </dl>
            {canRequestConcealment ? (
              <div className="no-print mt-4 border-t border-line pt-4">
                <p className="mb-3 text-xs leading-relaxed text-muted">
                  Request that your identity be concealed from review staff. A human approves or denies the request.
                </p>
                <RequestConcealmentForm incidentId={incident.id} referenceCode={incident.referenceCode} />
              </div>
            ) : null}
          </Card>

          <Card title="Flags" description="Review signals on this report">
            {incident.flags.length === 0 ? (
              <p className="font-mono text-[12px] text-muted">No active flags.</p>
            ) : (
              <ul className="space-y-2">
                {incident.flags.map((flag) => (
                  <li key={flag.id} className="border border-line px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <FlagBadge type={flag.flagType} />
                      <ToneBadge tone={flag.status === "OPEN" ? "warning" : "neutral"}>{flag.status.toLowerCase()}</ToneBadge>
                      <span className="ml-auto font-mono text-[11px] text-muted">{flag.source}</span>
                    </div>
                    {flag.reason ? <p className="mt-1.5 text-xs leading-relaxed text-muted">{flag.reason}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Agent court" description="Advisory only — never a final decision">
            {latestRun ? (
              <>
                <dl>
                  <DataRow label="Run">
                    <span className="data-strong">{latestRun.id.slice(0, 12)}…</span>
                  </DataRow>
                  <DataRow label="Status">
                    <ToneBadge tone={latestRun.status === "COMPLETED" ? "success" : latestRun.status === "FAILED" ? "danger" : "info"}>
                      {latestRun.status}
                    </ToneBadge>
                  </DataRow>
                  <DataRow label="Verdicts">{latestRun._count.verdicts} of 6 roles</DataRow>
                  <DataRow label="Human review">
                    <ToneBadge tone={latestRun.humanReview === "PENDING" ? "neutral" : "brand"}>
                      {latestRun.humanReview}
                    </ToneBadge>
                  </DataRow>
                </dl>
                {judgeVerdict ? (
                  <blockquote className="mt-3 border-l-2 border-brand bg-brand-soft px-4 py-3 text-sm italic leading-relaxed text-brand">
                    “{judgeVerdict.summary}”
                  </blockquote>
                ) : null}
                {viewer.isStaff ? (
                  <Link
                    href={`/admin/court/${latestRun.id}`}
                    className="mt-4 inline-flex items-center gap-1.5 font-mono text-[12px] uppercase tracking-[0.08em] text-brand hover:underline"
                  >
                    Open verdict <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                ) : null}
              </>
            ) : (
              <>
                <p className="mb-3 font-mono text-[12px] text-muted">No agent run has been recorded for this report.</p>
                {viewer.isStaff ? (
                  <div className="no-print">
                    <RequestCourtRunForm incidentId={incident.id} referenceCode={incident.referenceCode} />
                  </div>
                ) : null}
              </>
            )}
          </Card>

          <Card
            title="Recommended support"
            description="Matched to the classification and harms in this report"
            action={<HeartHandshake size={16} className="text-brand" aria-hidden="true" />}
          >
            {resources.length === 0 ? (
              <p className="font-mono text-[12px] text-muted">No resources are available yet.</p>
            ) : (
              <ul className="space-y-2">
                {resources.map((resource) => (
                  <li key={resource.id} className="border border-line px-3 py-2.5">
                    <p className="text-sm font-medium text-ink">{resource.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{resource.description}</p>
                    {resource.externalLink ? (
                      <a
                        href={resource.externalLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.08em] text-brand hover:underline"
                      >
                        Visit resource <ExternalLink size={12} aria-hidden="true" />
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Export note">
            <p className="text-xs leading-relaxed text-muted">
              Printing produces a local copy for your records. Platform exports are recorded in the audit log; your
              pseudonym stays protected wherever concealment is active.
            </p>
            <Link href="/resources" className="mt-3 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-brand hover:underline">
              <Bot size={13} aria-hidden="true" /> How the court uses this data
            </Link>
          </Card>

          {incident.decisions.length > 0 ? (
            <Card title="Concealment history" description="All recorded decisions">
              <ul className="border-t border-line">
                {incident.decisions.map((decision) => (
                  <li key={decision.id} className="data-row border-b border-line py-2.5 last:border-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="data-strong text-ink">{decision.decision}</span>
                      <span className="shrink-0 text-muted">{formatDateTime(decision.decidedAt)}</span>
                    </div>
                    {decision.rationale ? <p className="mt-1 text-muted">{decision.rationale}</p> : null}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>

      {incident.case ? (
        <div className="mt-5 flex items-center gap-2 font-mono text-[11px] text-muted">
          <FileText size={14} aria-hidden="true" />
          Linked case <span className="data-strong text-brand">{incident.case.caseCode}</span>
          <ShieldCheck size={14} className="ml-2" aria-hidden="true" />
          Case membership never exposes reporter contact details.
        </div>
      ) : null}
    </>
  );
}
