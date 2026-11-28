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
import {
  concealmentConfig,
  flagConfig,
  moderationConfig,
  statusConfig,
} from "@/lib/constants";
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
import type { ChipStatus } from "@/components/darktech";
import { VChip } from "@/components/darktech";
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
        <h1 className="font-display text-[clamp(28px,3.6vw,42px)] font-medium leading-[1.04] tracking-[-0.04em] text-white">
          {title}
        </h1>
        {description ? <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#999999]">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

function Panel({
  title,
  description,
  action,
  children,
  className = "",
  bodyClassName = "",
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {title ? (
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--line)] px-5 py-4">
          <div>
            <h2 className="font-display text-[17px] font-medium tracking-[-0.03em] text-white">{title}</h2>
            {description ? (
              <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#999999]">{description}</p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      <div className={`px-5 py-5 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

function DataRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-[var(--line)] py-3 last:border-0 sm:grid-cols-[168px_1fr] sm:gap-4">
      <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#999999]">{label}</dt>
      <dd className="data-row min-w-0 text-white">{children}</dd>
    </div>
  );
}

const riskTone = (score: number): Tone =>
  score >= 75 ? "danger" : score >= 50 ? "accent" : score >= 25 ? "warning" : "neutral";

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
      <div className="mb-6">
        <Link href="/admin/queue" className="inline-flex items-center gap-2 font-mono text-[12px] text-[#999999] hover:text-[#52a8ff]">
          <ArrowLeft size={15} aria-hidden="true" /> Back to review queue
        </Link>
      </div>

      <PageHead
        eyebrow={`Admin · ${incident.referenceCode}`}
        title={labelFor(INCIDENT_CLASSIFICATIONS, incident.classification)}
        description="Full case record for human review. Agent verdicts shown here are advisory; the decision record below is authoritative."
        actions={
          <Link href={`/incidents/${incident.referenceCode}`} className="btn-square btn-square-ghost">
            Reporter view <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Chip tone={statusConfig[incident.status].tone}>{statusConfig[incident.status].label}</Chip>
        <Chip tone={moderationConfig[incident.moderationStatus].tone}>{moderationConfig[incident.moderationStatus].label}</Chip>
        <Chip tone={concealmentConfig[incident.concealmentStatus].tone}>{concealmentConfig[incident.concealmentStatus].label}</Chip>
        <Chip tone="warning">{severityLabel(incident.severityRating)}</Chip>
        <Chip tone={riskTone(incident.riskScore)}>risk {incident.riskScore}</Chip>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Panel title="Submitted report" description="Original narrative and structured context">
            <dl>
              <DataRow label="Platform">
                {incident.platformName ?? labelFor(PLATFORM_CATEGORIES, incident.platformCategory)}
              </DataRow>
              <DataRow label="Occurred">{formatDateTime(incident.dateOfOccurrence)}</DataRow>
              <DataRow label="Severity">{severityLabel(incident.severityRating)}</DataRow>
              <DataRow label="Who was involved">{labelFor(ACTOR_CHOICES, incident.actorInvolvement)}</DataRow>
              {incident.actorDescription ? <DataRow label="Description">{incident.actorDescription}</DataRow> : null}
              <DataRow label="Duplicate signal">
                {incident.duplicateCandidate ? <Chip tone="warning">Candidate</Chip> : "None"}
              </DataRow>
            </dl>
            <div className="mt-5 border-t border-[var(--line)] pt-5">
              <p className="label">Narrative</p>
              <p className="text-pretty text-sm leading-relaxed text-white">{incident.narrative}</p>
            </div>
          </Panel>

          <Panel title="Harms" description="Impact recorded at submission">
            {incident.harms.length === 0 ? (
              <p className="data-row text-[#999999]">No harms recorded.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {incident.harms.map((harm) => (
                  <li key={harm.id} className="border border-[var(--line)] bg-[#0a0a0a] p-4">
                    <p className="font-display text-[15px] font-medium text-white">{labelFor(HARM_CATEGORIES, harm.harmCategory)}</p>
                    <p className="data-row mt-2">
                      {harm.harmType} · {labelFor(DURATION_CHOICES, harm.duration)} · {harm.severityScore}/5
                    </p>
                    {harm.elaboration ? <p className="data-row mt-2 text-[#999999]">{harm.elaboration}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Timeline" description="Append-only history, including internal events" bodyClassName="px-0 py-0">
            <ol>
              {incident.events.map((event) => (
                <li key={event.id} className="flex flex-wrap gap-4 border-b border-[var(--line)] px-5 py-3 last:border-0">
                  <span className="data-row w-40 shrink-0 text-[#999999]">{formatDateTime(event.createdAt)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="data-row text-white">{eventLabels[event.eventType] ?? event.eventType.replaceAll("_", " ")}</p>
                    {event.reason ? <p className="data-row mt-1 text-[#999999]">{event.reason}</p> : null}
                    {event.fromValue || event.toValue ? (
                      <p className="data-row mt-1 text-[#999999]">
                        {event.fromValue ?? "—"}
                        <ArrowRight className="mx-1 inline h-3 w-3" aria-hidden="true" />
                        {event.toValue ?? "—"}
                      </p>
                    ) : null}
                    <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#999999]">{event.visibility}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>

          <Panel title="Notes" description="Internal and reporter-visible context">
            {incident.notes.length === 0 ? (
              <p className="data-row mb-5 text-[#999999]">No notes yet.</p>
            ) : (
              <ul className="mb-5 space-y-3">
                {incident.notes.map((note) => (
                  <li key={note.id} className="border border-[var(--line)] bg-[#0a0a0a] p-4">
                    <div className="flex flex-wrap justify-between gap-2">
                      <p className="data-row text-white">{note.authorUser?.name ?? note.authorReporter?.alias ?? "Unknown"}</p>
                      <p className="data-row text-[#999999]">{formatDateTime(note.createdAt)}</p>
                    </div>
                    <p className="data-row mt-3 text-[#999999]">{note.body}</p>
                    <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#999999]">{note.visibility}</p>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-[var(--line)] pt-5">
              <AddNoteForm
                incidentId={incident.id}
                referenceCode={incident.referenceCode}
                visibility="INTERNAL"
                label="Add internal note"
              />
            </div>
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title="Reporter identity" description="Pseudonymous by default" action={<Fingerprint size={18} className="text-[#52a8ff]" aria-hidden="true" />}>
            <div className="mb-5 grid gap-px border border-[var(--line)] bg-[var(--line)] sm:grid-cols-2">
              <div className="bg-[#0a0a0a] p-4">
                <p className="label">Alias</p>
                <p className="data-row mt-2 break-all text-white">{incident.reporter?.alias ?? "Unlinked"}</p>
              </div>
              <div className="bg-[#0a0a0a] p-4">
                <p className="label">Public ID</p>
                <p className="data-row mt-2 break-all text-white" title={incident.reporter?.publicId}>
                  {incident.reporter?.publicId ?? "—"}
                </p>
              </div>
            </div>
            <dl>
              <DataRow label="Kind">{incident.reporter?.kind ?? "Unknown"}</DataRow>
              <DataRow label="Linkage consent">
                <Chip tone={incident.reporter?.consentForLinkage ? "success" : "neutral"}>
                  {incident.reporter?.consentForLinkage ? "Granted" : "Not granted"}
                </Chip>
              </DataRow>
              <DataRow label="Email">
                {email ? (
                  <span className="break-all">{email}</span>
                ) : (
                  <span className="flex items-center gap-2 text-[#999999]">
                    <ShieldCheck size={13} aria-hidden="true" />
                    Hidden — {canShowEmail ? "concealment active" : "admin role required"}
                  </span>
                )}
              </DataRow>
            </dl>
            <p className="data-row mt-4 border-t border-[var(--line)] pt-4 leading-relaxed">
              Email is shown only to administrators while concealment is inactive. Aliases and public IDs are stable
              pseudonyms, not contact details.
            </p>
          </Panel>

          <Panel title="Concealment decisions" description="Full decision history, newest first">
            {incident.decisions.filter((decision) => decision.decisionType === "CONCEALMENT").length === 0 ? (
              <p className="data-row text-[#999999]">No concealment decisions recorded.</p>
            ) : (
              <ul className="space-y-2">
                {incident.decisions
                  .filter((decision) => decision.decisionType === "CONCEALMENT")
                  .map((decision) => (
                    <li key={decision.id} className="border border-[var(--line)] bg-[#0a0a0a] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="data-row text-white">{decision.decision}</span>
                        <span className="data-row text-[#999999]">{formatDateTime(decision.decidedAt)}</span>
                      </div>
                      {decision.rationale ? <p className="data-row mt-2 text-[#999999]">{decision.rationale}</p> : null}
                      <p className="data-row mt-2 text-[10px]">
                        {decision.decidedBy?.name ?? "System"} · {decision.isActive ? "active" : "superseded"}
                      </p>
                    </li>
                  ))}
              </ul>
            )}
            <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[var(--line)] pt-5">
              {incident.concealmentStatus === "REQUESTED" ? (
                <>
                  <ConcealmentDecisionForm incidentId={incident.id} referenceCode={incident.referenceCode} decision="GRANTED" label="Approve" />
                  <ConcealmentDecisionForm incidentId={incident.id} referenceCode={incident.referenceCode} decision="DENIED" label="Deny" />
                </>
              ) : null}
              {incident.concealmentStatus === "GRANTED" ? (
                <ConcealmentDecisionForm incidentId={incident.id} referenceCode={incident.referenceCode} decision="REVOKED" label="Revoke" />
              ) : null}
              {incident.concealmentStatus === "DENIED" || incident.concealmentStatus === "REVOKED" ? (
                <ConcealmentDecisionForm incidentId={incident.id} referenceCode={incident.referenceCode} decision="GRANTED" label="Grant concealment" />
              ) : null}
            </div>
          </Panel>

          <Panel title="Review controls" description="Human decisions only">
            <div className="space-y-5">
              <div>
                <p className="label">Incident status</p>
                <div className="mt-2"><StatusForm incidentId={incident.id} referenceCode={incident.referenceCode} current={incident.status} options={statusOptions} /></div>
              </div>
              <div>
                <p className="label">Triage state</p>
                <div className="mt-2">
                  <ModerationForm incidentId={incident.id} referenceCode={incident.referenceCode} current={incident.moderationStatus} options={moderationOptions} />
                </div>
              </div>
              <div>
                <p className="label">Assignee</p>
                <div className="mt-2">
                  <AssignmentForm incidentId={incident.id} referenceCode={incident.referenceCode} current={incident.assignedToId} reviewers={reviewers} />
                </div>
              </div>
              <div className="border-t border-[var(--line)] pt-5">
                <RequestCourtRunForm incidentId={incident.id} referenceCode={incident.referenceCode} />
              </div>
            </div>
          </Panel>

          <Panel title="Case links" description="Correlations are pseudonymous">
            {incident.case ? (
              <p className="data-row mb-3">
                Primary case:{" "}
                <Link href="/admin/cases" className="text-[#52a8ff] hover:underline">{incident.case.caseCode}</Link>
              </p>
            ) : null}
            {incident.caseLinks.length === 0 ? (
              <p className="data-row text-[#999999]">No case links.</p>
            ) : (
              <ul className="space-y-2">
                {incident.caseLinks.map((link) => (
                  <li key={link.id} className="flex items-center justify-between gap-2 border-b border-[var(--line)] pb-2 last:border-0">
                    <Link href="/admin/cases" className="data-row text-[#52a8ff] hover:underline">{link.case.caseCode}</Link>
                    <Chip tone="neutral">{link.relation.replaceAll("_", " ")}</Chip>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Flags" description="Review signals">
            {incident.flags.length === 0 ? (
              <p className="data-row mb-3 text-[#999999]">No flags.</p>
            ) : (
              <ul className="mb-4 space-y-2">
                {incident.flags.map((flag) => (
                  <li key={flag.id} className="border border-[var(--line)] bg-[#0a0a0a] p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip tone={flagConfig[flag.flagType].tone}>{flagConfig[flag.flagType].label}</Chip>
                      <Chip tone={flag.status === "OPEN" ? "warning" : "neutral"}>{flag.status.toLowerCase()}</Chip>
                    </div>
                    {flag.reason ? <p className="data-row mt-2 text-[#999999]">{flag.reason}</p> : null}
                    {flag.status === "OPEN" || flag.status === "INVESTIGATING" ? (
                      <div className="mt-3"><ResolveFlagForm flagId={flag.id} incidentId={incident.id} referenceCode={incident.referenceCode} /></div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-[var(--line)] pt-5">
              <AddFlagForm incidentId={incident.id} referenceCode={incident.referenceCode} />
            </div>
          </Panel>

          <Panel title="Agent runs" description="Advisory output only">
            {incident.agentRuns.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <Bot size={20} strokeWidth={1.7} className="text-[#999999]" aria-hidden="true" />
                <p className="data-row text-white">No agent runs</p>
                <p className="data-row">Request a review to generate advisory verdicts.</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {incident.agentRuns.map((run) => (
                  <li key={run.id} className="border border-[var(--line)] bg-[#0a0a0a] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/admin/court/${run.id}`} className="data-row text-[#52a8ff] hover:underline">
                        {run.id.slice(0, 12)}
                      </Link>
                      <Chip tone={run.status === "COMPLETED" ? "success" : run.status === "FAILED" ? "danger" : "info"}>{run.status}</Chip>
                    </div>
                    <p className="data-row mt-2 text-[10px]">
                      {formatDateTime(run.startedAt)} · {run._count.verdicts}/6 verdicts · human review {run.humanReview}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/admin/court" className="mt-5 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#52a8ff] hover:underline">
              <Scale size={13} aria-hidden="true" /> Open agent court
            </Link>
          </Panel>

          <Panel title="Classification" description="Filtered view">
            <Link
              href={`/incidents?classification=${encodeURIComponent(incident.classification)}`}
              className="inline-flex items-center gap-2 text-sm text-[#52a8ff] hover:underline"
            >
              <UserRound size={14} aria-hidden="true" /> See similar in my scope <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </Panel>
        </div>
      </div>
    </>
  );
}
