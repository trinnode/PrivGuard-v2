import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Fingerprint,
  Scale,
  ShieldCheck,
  UserRound,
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
import { requireStaff } from "@/components/app/access";
import {
  AddFlagForm,
  AddNoteForm,
  AssignmentForm,
  ConcealmentDecisionForm,
  ModerationForm,
  RequestCourtRunForm,
  ResolveFlagForm,
  StatusForm,
} from "@/components/app/review-actions";
import { moderationOptions, statusOptions } from "@/components/app/filter-options";
import {
  Card,
  ConcealmentBadge,
  DataRow,
  EmptyState,
  FlagBadge,
  ModerationBadge,
  PageHeader,
  RiskBadge,
  SeverityBadge,
  StatusBadge,
  ToneBadge,
} from "@/components/app/ui";
import { formatDateTime, severityLabel } from "@/components/app/format";

export const metadata = { title: "Incident review" };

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

export default async function AdminIncidentPage({ params }: { params: Promise<{ reference: string }> }) {
  const viewer = await requireStaff();
  const { reference } = await params;

  const [incident, reviewers] = await Promise.all([
    prisma.incident.findUnique({
      where: { referenceCode: reference },
      include: {
        harms: { orderBy: { severityScore: "desc" } },
        reporter: {
          select: {
            alias: true,
            publicId: true,
            kind: true,
            consentForLinkage: true,
            retiredAt: true,
            user: { select: { email: true, name: true } },
          },
        },
        accountOwner: { select: { id: true, name: true, email: true } },
        assignedTo: { select: { id: true, name: true } },
        case: { select: { id: true, caseCode: true, status: true } },
        caseLinks: {
          include: { case: { select: { caseCode: true, status: true } } },
          orderBy: { createdAt: "desc" },
        },
        events: { orderBy: { createdAt: "asc" } },
        flags: { orderBy: { createdAt: "desc" } },
        notes: {
          orderBy: { createdAt: "desc" },
          include: {
            authorUser: { select: { name: true } },
            authorReporter: { select: { alias: true } },
          },
        },
        decisions: {
          orderBy: { decidedAt: "desc" },
          include: { decidedBy: { select: { name: true } } },
        },
        tags: { include: { tag: true } },
        agentRuns: {
          orderBy: { startedAt: "desc" },
          include: {
            verdicts: { select: { role: true, summary: true, riskScore: true } },
            _count: { select: { verdicts: true } },
          },
        },
      },
    }),
    prisma.user.findMany({
      where: { role: { in: ["MODERATOR", "ADMIN"] } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 50,
    }),
  ]);

  if (!incident) notFound();

  // Email is deliberately gated: admin role AND concealment inactive.
  const canShowEmail = viewer.isAdmin && incident.concealmentStatus === "NONE";
  const email = canShowEmail ? (incident.accountOwner?.email ?? incident.reporter?.user?.email ?? null) : null;

  return (
    <>
      <div className="mb-5">
        <Link href="/admin/queue" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-brand">
          <ArrowLeft size={15} /> Back to review queue
        </Link>
      </div>

      <PageHeader
        eyebrow={`Admin · ${incident.referenceCode}`}
        title={labelFor(INCIDENT_CLASSIFICATIONS, incident.classification)}
        description="Full case record for human review. Agent verdicts shown here are advisory; the decision record below is authoritative."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/incidents/${incident.referenceCode}`}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2 text-sm font-medium text-ink hover:border-brand hover:text-brand"
            >
              Reporter view <ArrowUpRight size={14} />
            </Link>
          </div>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <StatusBadge status={incident.status} />
        <ModerationBadge status={incident.moderationStatus} />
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
        <RiskBadge score={incident.riskScore} />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card title="Submitted report" description="Original narrative and structured context">
            <dl>
              <DataRow label="Platform">
                {incident.platformName ?? labelFor(PLATFORM_CATEGORIES, incident.platformCategory)}
              </DataRow>
              <DataRow label="Occurred">{formatDateTime(incident.dateOfOccurrence)}</DataRow>
              <DataRow label="Severity">{severityLabel(incident.severityRating)}</DataRow>
              <DataRow label="Who was involved">{labelFor(ACTOR_CHOICES, incident.actorInvolvement)}</DataRow>
              {incident.actorDescription ? <DataRow label="Description">{incident.actorDescription}</DataRow> : null}
              <DataRow label="Duplicate signal">
                {incident.duplicateCandidate ? <ToneBadge tone="warning">Candidate</ToneBadge> : "None"}
              </DataRow>
            </dl>
            <div className="mt-4 border-t border-line pt-4">
              <p className="label">Narrative</p>
              <p className="text-pretty text-sm leading-relaxed text-ink">{incident.narrative}</p>
            </div>
          </Card>

          <Card title="Harms" description="Impact recorded at submission">
            {incident.harms.length === 0 ? (
              <p className="text-sm text-faint">No harms recorded.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {incident.harms.map((harm) => (
                  <li key={harm.id} className="rounded-[var(--radius-md)] border border-line bg-sunken/40 px-4 py-3">
                    <p className="text-sm font-medium text-ink">{labelFor(HARM_CATEGORIES, harm.harmCategory)}</p>
                    <p className="mt-1 text-xs text-faint">
                      {harm.harmType} · {labelFor(DURATION_CHOICES, harm.duration)} · {harm.severityScore}/5
                    </p>
                    {harm.elaboration ? <p className="mt-2 text-xs text-muted">{harm.elaboration}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Timeline" description="Append-only history, including internal events">
            <ol>
              {incident.events.map((event) => (
                <li key={event.id} className="flex gap-3 border-b border-line py-2.5 last:border-0">
                  <span className="numeric w-32 shrink-0 text-xs text-faint">{formatDateTime(event.createdAt)}</span>
                  <div>
                    <p className="text-sm text-ink">
                      {eventLabels[event.eventType] ?? event.eventType.replaceAll("_", " ")}
                    </p>
                    {event.reason ? <p className="mt-0.5 text-xs text-muted">{event.reason}</p> : null}
                    {event.fromValue || event.toValue ? (
                      <p className="mt-0.5 text-xs text-faint">
                        {event.fromValue ?? "—"}
                        <ArrowRight className="mx-1 inline h-3 w-3" aria-hidden="true" />
                        {event.toValue ?? "—"}
                      </p>
                    ) : null}
                    <p className="mt-0.5 text-[0.65rem] uppercase tracking-wide text-faint">{event.visibility}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <Card title="Notes" description="Internal and reporter-visible context">
            {incident.notes.length === 0 ? (
              <p className="mb-4 text-sm text-faint">No notes yet.</p>
            ) : (
              <ul className="mb-5 space-y-3">
                {incident.notes.map((note) => (
                  <li key={note.id} className="rounded-[var(--radius-md)] border border-line px-4 py-3">
                    <div className="flex flex-wrap justify-between gap-2">
                      <p className="text-xs font-medium text-ink">
                        {note.authorUser?.name ?? note.authorReporter?.alias ?? "Unknown"}
                      </p>
                      <p className="text-xs text-faint">{formatDateTime(note.createdAt)}</p>
                    </div>
                    <p className="mt-2 text-sm text-muted">{note.body}</p>
                    <p className="mt-1 text-[0.65rem] uppercase tracking-wide text-faint">{note.visibility}</p>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-line pt-4">
              <AddNoteForm
                incidentId={incident.id}
                referenceCode={incident.referenceCode}
                visibility="INTERNAL"
                label="Add internal note"
              />
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Reporter identity" description="Pseudonymous by default">
            <dl>
              <DataRow label="Alias">
                <span className="numeric inline-flex items-center gap-1.5 font-medium">
                  <Fingerprint size={14} className="text-brand" aria-hidden="true" />
                  {incident.reporter?.alias ?? "Unlinked"}
                </span>
              </DataRow>
              <DataRow label="Public ID">
                <span className="numeric block max-w-52 truncate text-xs" title={incident.reporter?.publicId}>
                  {incident.reporter?.publicId ?? "—"}
                </span>
              </DataRow>
              <DataRow label="Kind">{incident.reporter?.kind ?? "Unknown"}</DataRow>
              <DataRow label="Linkage consent">
                {incident.reporter?.consentForLinkage ? <ToneBadge tone="success">Granted</ToneBadge> : <ToneBadge tone="neutral">Not granted</ToneBadge>}
              </DataRow>
              <DataRow label="Email">
                {email ? (
                  <span className="break-all">{email}</span>
                ) : (
                  <span className="flex items-center gap-1.5 text-xs text-faint">
                    <ShieldCheck size={13} aria-hidden="true" />
                    Hidden — {canShowEmail ? "concealment active" : "admin role required"}
                  </span>
                )}
              </DataRow>
            </dl>
            <p className="mt-3 border-t border-line pt-3 text-[0.7rem] leading-relaxed text-faint">
              Email is shown only to administrators while concealment is inactive. Aliases and public IDs are stable
              pseudonyms, not contact details.
            </p>
          </Card>

          <Card title="Concealment decisions" description="Full decision history, newest first">
            {incident.decisions.filter((decision) => decision.decisionType === "CONCEALMENT").length === 0 ? (
              <p className="text-sm text-faint">No concealment decisions recorded.</p>
            ) : (
              <ul className="space-y-2">
                {incident.decisions
                  .filter((decision) => decision.decisionType === "CONCEALMENT")
                  .map((decision) => (
                    <li key={decision.id} className="rounded-[var(--radius-md)] border border-line px-3 py-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-medium text-ink">{decision.decision}</span>
                        <span className="text-xs text-faint">{formatDateTime(decision.decidedAt)}</span>
                      </div>
                      {decision.rationale ? <p className="mt-1 text-xs text-muted">{decision.rationale}</p> : null}
                      <p className="mt-1 text-[0.65rem] text-faint">
                        {decision.decidedBy?.name ?? "System"} · {decision.isActive ? "active" : "superseded"}
                      </p>
                    </li>
                  ))}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-4">
              {incident.concealmentStatus === "REQUESTED" ? (
                <>
                  <ConcealmentDecisionForm incidentId={incident.id} referenceCode={incident.referenceCode} decision="GRANTED" label="Approve" />
                  <ConcealmentDecisionForm incidentId={incident.id} referenceCode={incident.referenceCode} decision="DENIED" label="Deny" />
                </>
              ) : null}
              {incident.concealmentStatus === "GRANTED" ? (
                <ConcealmentDecisionForm incidentId={incident.id} referenceCode={incident.referenceCode} decision="REVOKED" label="Revoke" />
              ) : null}
              {(incident.concealmentStatus === "DENIED" || incident.concealmentStatus === "REVOKED") ? (
                <ConcealmentDecisionForm incidentId={incident.id} referenceCode={incident.referenceCode} decision="GRANTED" label="Grant concealment" />
              ) : null}
            </div>
          </Card>

          <Card title="Review controls" description="Human decisions only">
            <div className="space-y-4">
              <div>
                <p className="label">Incident status</p>
                <StatusForm incidentId={incident.id} referenceCode={incident.referenceCode} current={incident.status} options={statusOptions} />
              </div>
              <div>
                <p className="label">Triage state</p>
                <ModerationForm
                  incidentId={incident.id}
                  referenceCode={incident.referenceCode}
                  current={incident.moderationStatus}
                  options={moderationOptions}
                />
              </div>
              <div>
                <p className="label">Assignee</p>
                <AssignmentForm
                  incidentId={incident.id}
                  referenceCode={incident.referenceCode}
                  current={incident.assignedToId}
                  reviewers={reviewers}
                />
              </div>
              <div className="border-t border-line pt-4">
                <RequestCourtRunForm incidentId={incident.id} referenceCode={incident.referenceCode} />
              </div>
            </div>
          </Card>

          <Card title="Case links" description="Correlations are pseudonymous">
            {incident.case ? (
              <p className="mb-2 text-sm">
                Primary case:{" "}
                <Link href="/admin/cases" className="numeric text-brand hover:underline">
                  {incident.case.caseCode}
                </Link>
              </p>
            ) : null}
            {incident.caseLinks.length === 0 ? (
              <p className="text-sm text-faint">No case links.</p>
            ) : (
              <ul className="space-y-1.5">
                {incident.caseLinks.map((link) => (
                  <li key={link.id} className="flex items-center justify-between gap-2 text-sm">
                    <Link href="/admin/cases" className="numeric text-brand hover:underline">
                      {link.case.caseCode}
                    </Link>
                    <ToneBadge tone="neutral">{link.relation.replaceAll("_", " ")}</ToneBadge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Flags" description="Review signals">
            {incident.flags.length === 0 ? (
              <p className="mb-3 text-sm text-faint">No flags.</p>
            ) : (
              <ul className="mb-4 space-y-2">
                {incident.flags.map((flag) => (
                  <li key={flag.id} className="rounded-[var(--radius-md)] border border-line px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <FlagBadge type={flag.flagType} />
                      <ToneBadge tone={flag.status === "OPEN" ? "warning" : "neutral"}>{flag.status.toLowerCase()}</ToneBadge>
                    </div>
                    {flag.reason ? <p className="mt-1.5 text-xs text-muted">{flag.reason}</p> : null}
                    {flag.status === "OPEN" || flag.status === "INVESTIGATING" ? (
                      <div className="mt-2">
                        <ResolveFlagForm flagId={flag.id} incidentId={incident.id} referenceCode={incident.referenceCode} />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-line pt-4">
              <AddFlagForm incidentId={incident.id} referenceCode={incident.referenceCode} />
            </div>
          </Card>

          <Card title="Agent runs" description="Advisory output only">
            {incident.agentRuns.length === 0 ? (
              <EmptyState icon={Bot} title="No agent runs" description="Request a review to generate advisory verdicts." />
            ) : (
              <ul className="space-y-2">
                {incident.agentRuns.map((run) => (
                  <li key={run.id} className="rounded-[var(--radius-md)] border border-line px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/admin/court/${run.id}`} className="numeric text-sm font-medium text-brand hover:underline">
                        {run.id.slice(0, 12)}…
                      </Link>
                      <ToneBadge tone={run.status === "COMPLETED" ? "success" : run.status === "FAILED" ? "danger" : "info"}>
                        {run.status}
                      </ToneBadge>
                    </div>
                    <p className="mt-1 text-xs text-faint">
                      {formatDateTime(run.startedAt)} · {run._count.verdicts}/6 verdicts · human review {run.humanReview}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/admin/court" className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:underline">
              <Scale size={13} /> Open agent court
            </Link>
          </Card>

          <Card title="Classification" description="Filtered view">
            <Link
              href={`/incidents?classification=${encodeURIComponent(incident.classification)}`}
              className="inline-flex items-center gap-1.5 text-sm text-brand hover:underline"
            >
              <UserRound size={14} /> See similar in my scope <ArrowUpRight size={13} />
            </Link>
          </Card>
        </div>
      </div>
    </>
  );
}
