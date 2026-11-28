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
import { prisma } from "@/lib/prisma";
import { concealmentConfig, statusConfig } from "@/lib/constants";
import { labelFor, INCIDENT_CLASSIFICATIONS } from "@/lib/taxonomy";
import { requireStaff } from "@/components/app/access";
import {
  CategoryBarChart,
  CategoryDonutChart,
  TrendAreaChart,
  type CategoryPoint,
} from "@/components/app/charts";
import {
  Card,
  ConcealmentBadge,
  EmptyState,
  KpiCard,
  PageHeader,
  SeverityBadge,
  StatusBadge,
  TableCell,
  TableHead,
} from "@/components/app/ui";
import { buildTrend, formatCompact, formatDate } from "@/components/app/format";

export const metadata = { title: "Admin overview" };

const chartPalette = ["var(--brand)", "var(--info)", "var(--warning)", "var(--accent)", "var(--danger)"];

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

  const severity: CategoryPoint[] = [1, 2, 3, 4].map((level, index) => ({
    label: ["Mild", "Moderate", "Severe", "Critical"][index] ?? String(level),
    count: severityRows.find((row) => row.severityRating === level)?._count._all ?? 0,
    color: chartPalette[index % chartPalette.length] ?? "var(--brand)",
  }));

  const statuses: CategoryPoint[] = statusRows
    .map((row) => ({
      label: statusConfig[row.status].label,
      count: row._count._all,
    }))
    .sort((a, b) => b.count - a.count);

  const concealment: CategoryPoint[] = concealRows
    .map((row) => ({
      label: concealmentConfig[row.concealmentStatus].label,
      count: row._count._all,
    }))
    .sort((a, b) => b.count - a.count);

  const links = [
    { href: "/admin/queue", label: "Review queue", detail: "Concealment, triage and assignment", icon: ClipboardList },
    { href: "/admin/court", label: "Agent court", detail: "Advisory verdicts and human review", icon: Scale },
    { href: "/admin/cases", label: "Cases", detail: "Correlated incident groups", icon: FolderOpen },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Platform overview"
        description="Aggregate health across every report. Individual identities are hidden by default and only revealed under an active, authorised review."
        actions={
          <Link
            href="/admin/queue"
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-brand px-3.5 py-2 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-strong"
          >
            Open queue <ArrowUpRight size={15} />
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="All reports" value={formatCompact(total)} hint="Platform-wide" icon={ClipboardList} />
        <KpiCard
          label="Concealment requests"
          value={formatCompact(requests)}
          hint="Awaiting a human decision"
          icon={ShieldCheck}
          tone="warning"
        />
        <KpiCard label="Open flags" value={formatCompact(openFlags)} hint="Need triage" icon={ShieldAlert} tone="danger" />
        <KpiCard label="High-risk reports" value={formatCompact(highRisk)} hint="Score ≥ 60 or duplicate" icon={FileWarning} tone="accent" />
        <KpiCard label="Identity concealed" value={formatCompact(granted)} hint="Active protection" icon={ShieldCheck} tone="brand" />
        <KpiCard label="Denied / revoked" value={formatCompact(deniedOrRevoked)} hint="Historical decisions" icon={Gavel} tone="neutral" />
        <KpiCard label="Agent runs" value={formatCompact(completedRuns)} hint="Completed" icon={Scale} tone="info" />
        <KpiCard label="Awaiting review" value={formatCompact(pendingReview)} hint="Human review pending" icon={Gavel} tone="warning" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card title="Reporting trend" description="Last 30 days across the platform" className="xl:col-span-2">
          <TrendAreaChart data={buildTrend(trendRows)} />
        </Card>
        <Card title="Status distribution" description="Where reports currently sit">
          <CategoryDonutChart data={statuses} />
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card title="Severity profile" description="Self-rated impact across all reports">
          <CategoryBarChart data={severity} />
        </Card>
        <Card title="Identity protection" description="Concealment state breakdown" className="xl:col-span-2">
          <CategoryDonutChart data={concealment} />
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className="card group flex items-center gap-3 px-5 py-4 transition-colors hover:border-brand/50 hover:bg-brand-soft/30"
            >
              <span className="grid size-10 place-items-center rounded-[var(--radius-md)] bg-brand-soft text-brand">
                <Icon size={18} strokeWidth={1.8} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink">{link.label}</span>
                <span className="block text-xs text-faint">{link.detail}</span>
              </span>
              <ArrowUpRight size={16} className="text-faint group-hover:text-brand" />
            </Link>
          );
        })}
      </div>

      <Card
        title="Attention queue"
        description="Requests, flags and elevated-risk reports"
        className="mt-5"
        bodyClassName="px-0 py-0"
        action={
          <Link href="/admin/queue" className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">
            Full queue <ArrowUpRight size={13} />
          </Link>
        }
      >
        {queueRows.length === 0 ? (
          <EmptyState title="Queue is clear" description="No concealment requests, open flags or elevated-risk reports." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[52rem] border-collapse">
              <caption className="sr-only">Reports requiring attention</caption>
              <thead>
                <tr>
                  <TableHead>Reference</TableHead>
                  <TableHead>Reporter</TableHead>
                  <TableHead>Classification</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Identity</TableHead>
                  <TableHead>Risk</TableHead>
                  <TableHead>Updated</TableHead>
                </tr>
              </thead>
              <tbody>
                {queueRows.map((incident) => (
                  <tr key={incident.id} className="transition-colors hover:bg-sunken/60">
                    <TableCell className="whitespace-nowrap font-medium">
                      <Link
                        href={`/admin/incidents/${incident.referenceCode}`}
                        className="numeric text-brand hover:underline"
                      >
                        {incident.referenceCode}
                      </Link>
                    </TableCell>
                    <TableCell className="numeric whitespace-nowrap text-muted">
                      {incident.reporter?.alias ?? "Unlinked"}
                    </TableCell>
                    <TableCell className="max-w-52 truncate">
                      {labelFor(INCIDENT_CLASSIFICATIONS, incident.classification)}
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
                      <ConcealmentBadge status={incident.concealmentStatus} />
                    </TableCell>
                    <TableCell className="numeric">{incident.riskScore}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted">{formatDate(incident.updatedAt)}</TableCell>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="mt-4 flex items-center gap-2 text-xs text-faint">
        <ShieldCheck size={14} aria-hidden="true" />
        {casesOpen} open case(s). Agent verdicts are advisory only; human reviewers make every final decision.
      </p>
    </>
  );
}
