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
import type { ChipStatus } from "@/components/darktech";
import { TimelineBar, VChip } from "@/components/darktech";
import {
  AssignmentForm,
  ConcealmentDecisionForm,
  ModerationForm,
  StatusForm,
} from "@/components/app/review-actions";
import { clamp, formatDate, pageValue, paramValue } from "@/components/app/format";

export const metadata = { title: "Review queue" };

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

const riskTone = (score: number): Tone =>
  score >= 75 ? "danger" : score >= 50 ? "accent" : score >= 25 ? "warning" : "neutral";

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

  const filterFields = [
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
  ];

  const columns = [
    "Reference / trace",
    "Reporter",
    "Classification",
    "Risk",
    "Status",
    "Triage",
    "Identity",
    "Concealment decision",
    "Assignee",
    "Flags",
    "Updated",
  ];

  // Relative recency is derived only from the rows being rendered, keeping
  // this server component pure (no Date.now() call during render).
  const referenceTime = incidents.reduce(
    (max, item) => Math.max(max, item.updatedAt.getTime()),
    0,
  );

  return (
    <>
      <PageHead
        eyebrow="Operations / Admin"
        title="Review queue"
        description="Human-controlled moderation. Concealment approvals, triage states and assignments are recorded as decisions — agent output never changes them automatically."
        actions={
          <span className="data-row border border-[var(--line)] bg-[#0a0a0a] px-3 py-2">{total} in view</span>
        }
      />

      <form method="get" action="/admin/queue" className="card mb-5 px-5 py-5">
        <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.14em] text-[#999999]">Filters</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <label className="block">
            <span className="label">Search</span>
            <input className="input" type="search" name="q" defaultValue={q} placeholder="Search reference or classification" aria-label="Search reference or classification" />
          </label>
          {filterFields.map((field) => (
            <label key={field.name} className="block">
              <span className="label">{field.label}</span>
              <select className="input" name={field.name} defaultValue="" aria-label={field.label}>
                <option value="">All</option>
                {field.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <div className="flex items-end gap-2">
            <button type="submit" className="btn-square">Apply filters</button>
            <Link href="/admin/queue" className="px-3 py-2 font-mono text-[12px] text-[#999999] hover:text-[#52a8ff]">
              Clear
            </Link>
          </div>
        </div>
      </form>

      <section className="card overflow-hidden">
        {incidents.length === 0 ? (
          <p className="data-row px-5 py-14 text-center">
            No reports match these filters. Clear a filter or widen the search to see more of the queue.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[86rem] border-collapse">
              <caption className="sr-only">Review queue of submitted incident reports</caption>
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
                {incidents.map((incident) => {
                  const ageMs = referenceTime - incident.updatedAt.getTime();
                  const recency = Math.max(0, 100 - Math.min(100, (ageMs / (1000 * 60 * 60 * 24 * 30)) * 100));
                  return (
                    <tr key={incident.id} className="align-top transition-colors hover:bg-white/[0.025]">
                      <td className="data-row whitespace-nowrap border-b border-[var(--line)] px-4 py-3">
                        <span className="flex items-center gap-2">
                          <span
                            className={`h-[6px] w-[6px] shrink-0 ${
                              incident.concealmentStatus === "GRANTED"
                                ? "bg-[#52a8ff]"
                                : incident.flags.length > 0 || incident.riskScore >= 60
                                  ? "bg-white"
                                  : "bg-[#999999]"
                            }`}
                            aria-hidden="true"
                          />
                          <Link href={`/admin/incidents/${incident.referenceCode}`} className="text-[#52a8ff] hover:underline">
                            {incident.referenceCode}
                          </Link>
                        </span>
                        <span className="mt-1 block text-[10px] text-[#999999]">TRC-{incident.id.slice(0, 8).toUpperCase()}</span>
                      </td>
                      <td className="data-row whitespace-nowrap border-b border-[var(--line)] px-4 py-3">
                        <span className="block text-white">{incident.reporter?.alias ?? "Unlinked"}</span>
                        <span className="mt-0.5 block text-[10px] text-[#999999]">{incident.reporter?.publicId.slice(0, 8) ?? "—"}</span>
                      </td>
                      <td className="data-row max-w-52 border-b border-[var(--line)] px-4 py-3" title={labelFor(INCIDENT_CLASSIFICATIONS, incident.classification)}>
                        <span className="block truncate">{labelFor(INCIDENT_CLASSIFICATIONS, incident.classification)}</span>
                      </td>
                      <td className="border-b border-[var(--line)] px-4 py-3">
                        <Chip tone={riskTone(incident.riskScore)}>risk {incident.riskScore}</Chip>
                      </td>
                      <td className="border-b border-[var(--line)] px-4 py-3">
                        <div className="space-y-2">
                          <Chip tone={statusConfig[incident.status].tone}>{statusConfig[incident.status].label}</Chip>
                          <StatusForm incidentId={incident.id} referenceCode={incident.referenceCode} current={incident.status} options={statusOptions} />
                        </div>
                      </td>
                      <td className="border-b border-[var(--line)] px-4 py-3">
                        <div className="space-y-2">
                          <Chip tone={moderationConfig[incident.moderationStatus].tone}>{moderationConfig[incident.moderationStatus].label}</Chip>
                          <ModerationForm incidentId={incident.id} referenceCode={incident.referenceCode} current={incident.moderationStatus} options={moderationOptions} />
                        </div>
                      </td>
                      <td className="border-b border-[var(--line)] px-4 py-3">
                        <Chip tone={concealmentConfig[incident.concealmentStatus].tone}>
                          {concealmentConfig[incident.concealmentStatus].label}
                        </Chip>
                      </td>
                      <td className="border-b border-[var(--line)] px-4 py-3">
                        {incident.concealmentStatus === "REQUESTED" ? (
                          <div className="flex flex-wrap gap-1.5">
                            <ConcealmentDecisionForm incidentId={incident.id} referenceCode={incident.referenceCode} decision="GRANTED" label="Approve" />
                            <ConcealmentDecisionForm incidentId={incident.id} referenceCode={incident.referenceCode} decision="DENIED" label="Deny" />
                          </div>
                        ) : incident.concealmentStatus === "GRANTED" ? (
                          <ConcealmentDecisionForm incidentId={incident.id} referenceCode={incident.referenceCode} decision="REVOKED" label="Revoke" />
                        ) : (
                          <span className="data-row text-[#999999]">No action</span>
                        )}
                      </td>
                      <td className="data-row border-b border-[var(--line)] px-4 py-3">
                        <AssignmentForm incidentId={incident.id} referenceCode={incident.referenceCode} current={incident.assignedToId} reviewers={reviewers} />
                        {incident.assignedTo ? <span className="mt-1 block text-[10px] text-[#999999]">{incident.assignedTo.name}</span> : null}
                      </td>
                      <td className="border-b border-[var(--line)] px-4 py-3">
                        {incident.flags.length === 0 ? (
                          <span className="data-row text-[#999999]">None</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {incident.flags.map((flag, index) => (
                              <Chip key={`${flag.flagType}-${index}`} tone="warning">{flag.flagType.replaceAll("_", " ")}</Chip>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="data-row whitespace-nowrap border-b border-[var(--line)] px-4 py-3">
                        <span className="block text-white">{formatDate(incident.updatedAt)}</span>
                        <span className="mt-2 block w-24">
                          <TimelineBar start={0} duration={recency} active={recency > 60} />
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
              <Link href={`/admin/queue?${new URLSearchParams({ ...paginationParams, page: String(page - 1) }).toString()}`} className="btn-square btn-square-ghost">
                Previous
              </Link>
            ) : (
              <span className="btn-square btn-square-ghost opacity-50" aria-disabled="true">Previous</span>
            )}
            {page < totalPages ? (
              <Link href={`/admin/queue?${new URLSearchParams({ ...paginationParams, page: String(page + 1) }).toString()}`} className="btn-square btn-square-ghost">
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
