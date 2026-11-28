import Link from "next/link";
import {
  ArrowUpRight,
  ClipboardList,
  FileWarning,
  FolderOpen,
  Gavel,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { concealmentConfig, statusConfig } from "@/lib/constants";
import { labelFor, INCIDENT_CLASSIFICATIONS } from "@/lib/taxonomy";
import { requireStaff } from "@/components/app/access";
import type { ChipStatus } from "@/components/darktech";
import { VChip } from "@/components/darktech";
import { buildTrend, formatCompact, formatDate } from "@/components/app/format";

export const metadata = { title: "Admin overview" };

type Tone = "neutral" | "brand" | "accent" | "success" | "warning" | "danger" | "info";

const chartPalette: Tone[] = ["brand", "info", "warning", "accent", "danger"];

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
    <header className="mb-8 flex flex-col gap-5 border-b border-[var(--line)] pb-7 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-[#52a8ff]">{eyebrow}</p>
        ) : null}
        <h1 className="font-display text-[clamp(30px,4vw,46px)] font-medium leading-[1.04] tracking-[-0.04em] text-white">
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

function Kpi({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  tone?: Tone;
}) {
  const color =
    tone === "brand" || tone === "info"
      ? "text-[#52a8ff]"
      : tone === "success" || tone === "accent"
        ? "text-[#62c073]"
        : "text-[#999999]";
  return (
    <article className="border-b border-r border-[var(--line)] bg-black p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#999999]">{label}</p>
        <Icon size={16} strokeWidth={1.7} className={color} aria-hidden="true" />
      </div>
      <div className="mt-5 flex items-baseline gap-2">
        <span className="metric-value text-[40px]">{value}</span>
        <span className="metric-unit">TOTAL</span>
      </div>
      <p className="metric-sub mt-4">{hint}</p>
    </article>
  );
}

function BarList({ items }: { items: { label: string; count: number; tone: Tone }[] }) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.label} className="grid gap-2 sm:grid-cols-[132px_1fr_44px] sm:items-center">
          <span className="data-row truncate" title={item.label}>
            {item.label}
          </span>
          <span className="timeline-track" role="img" aria-label={`${item.label}: ${item.count}`}>
            <span
              className="timeline-fill block h-[6px]"
              style={{
                width: `${(item.count / max) * 100}%`,
                background:
                  item.tone === "brand" || item.tone === "info"
                    ? "#52a8ff"
                    : item.tone === "success" || item.tone === "accent"
                      ? "#62c073"
                      : "#999999",
              }}
            />
          </span>
          <span className="data-row text-right text-white">{item.count}</span>
        </li>
      ))}
    </ul>
  );
}

function Distribution({
  items,
  total,
}: {
  items: { label: string; count: number; tone: Tone }[];
  total: number;
}) {
  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden border border-[var(--line)] bg-[#0a0a0a]" role="img" aria-label="Distribution">
        {items.map((item) => (
          <span
            key={item.label}
            style={{
              width: `${total > 0 ? (item.count / total) * 100 : 0}%`,
              background:
                item.tone === "brand" || item.tone === "info"
                  ? "#52a8ff"
                  : item.tone === "success" || item.tone === "accent"
                    ? "#62c073"
                    : "#999999",
            }}
          />
        ))}
      </div>
      <ul className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.label} className="flex items-center justify-between gap-3 border-b border-[var(--line)] pb-2">
            <span className="data-row truncate" title={item.label}>
              {item.label}
            </span>
            <span className="font-mono text-[12px] text-white">{item.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TrendStrip({ points }: { points: { label: string; reports: number; concealed: number }[] }) {
  const max = Math.max(1, ...points.map((point) => point.reports));
  return (
    <div>
      <div className="flex h-40 items-end gap-[3px] border-b border-[var(--line)]" role="img" aria-label="Reports over the last thirty days">
        {points.map((point, index) => (
          <span key={`${point.label}-${index}`} className="group relative flex h-full flex-1 items-end justify-center">
            <span
              className="block w-full bg-[#52a8ff] opacity-70 transition-opacity group-hover:opacity-100"
              style={{ height: `${Math.max((point.reports / max) * 100, 2)}%` }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap border border-[var(--line)] bg-[#0a0a0a] px-2 py-1 font-mono text-[10px] text-white group-hover:block">
              {point.label} · {point.reports} reports · {point.concealed} concealed
            </span>
          </span>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.1em] text-[#999999]">
        <span>30 day window</span>
        <span className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 bg-[#52a8ff]" aria-hidden="true" /> Reports
        </span>
      </div>
    </div>
  );
}

export default async function AdminOverviewPage() {
  await requireStaff();

  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - 29);

  const [
    total,
    requests,
    granted,
    deniedOrRevoked,
    openFlags,
    highRisk,
    completedRuns,
    pendingReview,
    casesOpen,
    severityRows,
    statusRows,
    concealRows,
    trendRows,
    queueRows,
  ] = await Promise.all([
    prisma.incident.count(),
    prisma.incident.count({ where: { concealmentStatus: "REQUESTED" } }),
    prisma.incident.count({ where: { concealmentStatus: "GRANTED" } }),
    prisma.incident.count({ where: { concealmentStatus: { in: ["DENIED", "REVOKED"] } } }),
    prisma.incidentFlag.count({ where: { status: { in: ["OPEN", "INVESTIGATING"] } } }),
    prisma.incident.count({ where: { OR: [{ riskScore: { gte: 60 } }, { duplicateCandidate: true }] } }),
    prisma.agentRun.count({ where: { status: "COMPLETED" } }),
    prisma.agentRun.count({ where: { humanReview: "PENDING" } }),
    prisma.incidentCase.count({ where: { status: { in: ["OPEN", "ACTIVE"] } } }),
    prisma.incident.groupBy({ by: ["severityRating"], _count: { _all: true } }),
    prisma.incident.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.incident.groupBy({ by: ["concealmentStatus"], _count: { _all: true } }),
    prisma.incident.findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true, concealmentStatus: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.incident.findMany({
      where: {
        OR: [
          { concealmentStatus: "REQUESTED" },
          { flags: { some: { status: { in: ["OPEN", "INVESTIGATING"] } } } },
          { riskScore: { gte: 60 } },
        ],
      },
      take: 6,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        referenceCode: true,
        classification: true,
        status: true,
        moderationStatus: true,
        concealmentStatus: true,
        riskScore: true,
        severityRating: true,
        updatedAt: true,
        reporter: { select: { alias: true, publicId: true } },
      },
    }),
  ]);

  const severity: { label: string; count: number; tone: Tone }[] = [1, 2, 3, 4].map((level, index) => ({
    label: ["Mild", "Moderate", "Severe", "Critical"][index] ?? String(level),
    count: severityRows.find((row) => row.severityRating === level)?._count._all ?? 0,
    tone: chartPalette[index % chartPalette.length] ?? "neutral",
  }));

  const statuses: { label: string; count: number; tone: Tone }[] = statusRows
    .map((row, index) => ({
      label: statusConfig[row.status].label,
      count: row._count._all,
      tone: chartPalette[index % chartPalette.length] ?? "neutral",
    }))
    .sort((a, b) => b.count - a.count);

  const concealment: { label: string; count: number; tone: Tone }[] = concealRows
    .map((row, index) => ({
      label: concealmentConfig[row.concealmentStatus].label,
      count: row._count._all,
      tone: chartPalette[index % chartPalette.length] ?? "neutral",
    }))
    .sort((a, b) => b.count - a.count);

  const links = [
    { href: "/admin/queue", label: "Review queue", detail: "Concealment, triage and assignment", icon: ClipboardList },
    { href: "/admin/court", label: "Agent court", detail: "Advisory verdicts and human review", icon: Scale },
    { href: "/admin/cases", label: "Cases", detail: "Correlated incident groups", icon: FolderOpen },
  ];

  return (
    <>
      <PageHead
        eyebrow="Operations / Admin"
        title="Platform overview"
        description="Aggregate health across every report. Individual identities are hidden by default and only revealed under an active, authorised review."
        actions={
          <Link href="/admin/queue" className="btn-square">
            Open queue <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        }
      />

      <div className="grid border-l border-t border-[var(--line)] sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="All reports" value={formatCompact(total)} hint="Platform-wide" icon={ClipboardList} tone="neutral" />
        <Kpi label="Concealment requests" value={formatCompact(requests)} hint="Awaiting a human decision" icon={ShieldCheck} tone="warning" />
        <Kpi label="Open flags" value={formatCompact(openFlags)} hint="Need triage" icon={ShieldAlert} tone="danger" />
        <Kpi label="High-risk reports" value={formatCompact(highRisk)} hint="Score ≥ 60 or duplicate" icon={FileWarning} tone="accent" />
        <Kpi label="Identity concealed" value={formatCompact(granted)} hint="Active protection" icon={ShieldCheck} tone="brand" />
        <Kpi label="Denied / revoked" value={formatCompact(deniedOrRevoked)} hint="Historical decisions" icon={Gavel} tone="neutral" />
        <Kpi label="Agent runs" value={formatCompact(completedRuns)} hint="Completed" icon={Scale} tone="info" />
        <Kpi label="Awaiting review" value={formatCompact(pendingReview)} hint="Human review pending" icon={Gavel} tone="warning" />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-3">
        <Panel title="Reporting trend" description="Last 30 days across the platform" className="xl:col-span-2">
          <TrendStrip points={buildTrend(trendRows)} />
        </Panel>
        <Panel title="Status distribution" description="Where reports currently sit">
          <Distribution items={statuses} total={total} />
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Panel title="Severity profile" description="Self-rated impact across all reports">
          <BarList items={severity} />
        </Panel>
        <Panel title="Identity protection" description="Concealment state breakdown" className="xl:col-span-2">
          <Distribution items={concealment} total={total} />
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className="card group flex items-center gap-4 px-5 py-5 transition-colors hover:shadow-[inset_0_0_0_1px_var(--line-strong)]"
            >
              <span className="grid size-10 shrink-0 place-items-center border border-[var(--line)] bg-[#0a0a0a] text-[#52a8ff]">
                <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[15px] font-medium tracking-[-0.02em] text-white">{link.label}</span>
                <span className="mt-0.5 block font-mono text-[11px] text-[#999999]">{link.detail}</span>
              </span>
              <ArrowUpRight size={16} className="text-[#999999] transition-colors group-hover:text-[#52a8ff]" aria-hidden="true" />
            </Link>
          );
        })}
      </div>

      <Panel
        title="Attention queue"
        description="Requests, flags and elevated-risk reports"
        className="mt-5"
        bodyClassName="px-0 py-0"
        action={
          <Link href="/admin/queue" className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#52a8ff] hover:underline">
            Full queue <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        }
      >
        {queueRows.length === 0 ? (
          <p className="data-row px-5 py-12 text-center">Queue is clear — no requests, flags or elevated-risk reports.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[52rem] border-collapse">
              <caption className="sr-only">Reports requiring attention</caption>
              <thead>
                <tr>
                  {["Reference", "Reporter", "Classification", "Severity", "Status", "Identity", "Risk", "Updated"].map((column) => (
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
                {queueRows.map((incident) => (
                  <tr key={incident.id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="data-row whitespace-nowrap border-b border-[var(--line)] px-4 py-3">
                      <Link href={`/admin/incidents/${incident.referenceCode}`} className="text-[#52a8ff] hover:underline">
                        {incident.referenceCode}
                      </Link>
                    </td>
                    <td className="data-row whitespace-nowrap border-b border-[var(--line)] px-4 py-3">
                      {incident.reporter?.alias ?? "Unlinked"}
                    </td>
                    <td className="data-row max-w-52 truncate border-b border-[var(--line)] px-4 py-3" title={labelFor(INCIDENT_CLASSIFICATIONS, incident.classification)}>
                      {labelFor(INCIDENT_CLASSIFICATIONS, incident.classification)}
                    </td>
                    <td className="border-b border-[var(--line)] px-4 py-3">
                      <Chip tone={(["brand", "info", "warning", "accent", "danger"] as const)[(incident.severityRating ?? 1) - 1] ?? "neutral"}>
                        {["Mild", "Moderate", "Severe", "Critical"][(incident.severityRating ?? 1) - 1] ?? "Unknown"}
                      </Chip>
                    </td>
                    <td className="border-b border-[var(--line)] px-4 py-3">
                      <Chip tone={statusConfig[incident.status].tone}>{statusConfig[incident.status].label}</Chip>
                    </td>
                    <td className="border-b border-[var(--line)] px-4 py-3">
                      <Chip tone={concealmentConfig[incident.concealmentStatus].tone}>
                        {concealmentConfig[incident.concealmentStatus].label}
                      </Chip>
                    </td>
                    <td className="data-row border-b border-[var(--line)] px-4 py-3 text-white">{incident.riskScore}</td>
                    <td className="data-row whitespace-nowrap border-b border-[var(--line)] px-4 py-3">{formatDate(incident.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <p className="data-row mt-5 flex items-center gap-2">
        <ShieldCheck size={14} aria-hidden="true" />
        {casesOpen} open case(s). Agent verdicts are advisory only; human reviewers make every final decision.
      </p>
    </>
  );
}
