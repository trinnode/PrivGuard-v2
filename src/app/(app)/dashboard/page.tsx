import Link from "next/link";
import {
  ArrowUpRight,
  FileText,
  FolderOpen,
  Gavel,
  LifeBuoy,
  Plus,
  ShieldCheck,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { labelFor, INCIDENT_CLASSIFICATIONS, SEVERITY_LEVELS } from "@/lib/taxonomy";
import { requireViewer, scopeFor } from "@/components/app/access";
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

export const metadata = { title: "Overview" };

const harmLabels: Record<string, string> = {
  psychological: "Psychological",
  tangible: "Tangible",
  other: "Other",
};

const chartPalette = ["var(--brand)", "var(--info)", "var(--warning)", "var(--danger)", "var(--accent)"];

export default async function DashboardPage() {
  const viewer = await requireViewer();
  const scope = scopeFor(viewer);

  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - 29);

  const [total, activeCases, concealed, openFlags, recent, severityRows, harmRows, trendRows, atRisk] =
    await Promise.all([
      prisma.incident.count({ where: scope }),
      prisma.incidentCase.count({
        where: {
          status: { in: ["OPEN", "ACTIVE"] },
          ...(viewer.isAdmin ? {} : { incidents: { some: scope } }),
        },
      }),
      prisma.incident.count({ where: { ...scope, concealmentStatus: "GRANTED" } }),
      prisma.incidentFlag.count({
        where: { status: { in: ["OPEN", "INVESTIGATING"] }, incident: { is: scope } },
      }),
      prisma.incident.findMany({
        where: scope,
        take: 6,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          referenceCode: true,
          classification: true,
          severityRating: true,
          status: true,
          concealmentStatus: true,
          createdAt: true,
        },
      }),
      prisma.incident.groupBy({
        by: ["severityRating"],
        where: scope,
        _count: { _all: true },
      }),
      prisma.harm.groupBy({
        by: ["harmType"],
        where: { incident: { is: scope } },
        _count: { _all: true },
      }),
      prisma.incident.findMany({
        where: { ...scope, createdAt: { gte: since } },
        select: { createdAt: true, concealmentStatus: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.incident.count({
        where: { AND: [scope, { OR: [{ riskScore: { gte: 60 } }, { duplicateCandidate: true }] }] },
      }),
    ]);

  const trend = buildTrend(trendRows);

  const severity: CategoryPoint[] = SEVERITY_LEVELS.map((level, index) => ({
    label: level.label,
    count: severityRows.find((row) => row.severityRating === level.value)?._count._all ?? 0,
    color: chartPalette[index % chartPalette.length] ?? "var(--brand)",
  }));

  const harms: CategoryPoint[] = harmRows
    .map((row) => ({
      label: harmLabels[row.harmType] ?? row.harmType,
      count: row._count._all,
    }))
    .sort((a, b) => b.count - a.count);

  const quickActions = [
    { href: "/report", label: "Submit a report", detail: "Document a new incident privately", icon: Plus },
    { href: "/track", label: "Track a report", detail: "Look up a reference code", icon: FileText },
    { href: "/incidents", label: "My reports", detail: "Review your submissions", icon: FileText },
    { href: "/resources", label: "Support resources", detail: "Find help by harm type", icon: LifeBuoy },
    { href: "/settings/privacy", label: "Privacy settings", detail: "Manage your pseudonym", icon: ShieldCheck },
    ...(viewer.isStaff
      ? [{ href: "/admin/queue", label: "Review queue", detail: "Triage and concealment", icon: Gavel }]
      : []),
  ];

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title={`Welcome back, ${viewer.name.split(" ")[0] ?? viewer.name}`}
        description="A private view of your reports, the harm they describe, and the support available."
        actions={
          <Link
            href="/incidents"
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-brand px-3.5 py-2 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-strong"
          >
            View reports <ArrowUpRight size={15} />
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total reports" value={formatCompact(total)} hint="In your scope" icon={FileText} />
        <KpiCard label="Active cases" value={formatCompact(activeCases)} hint="Open or active" icon={FolderOpen} tone="info" />
        <KpiCard
          label="Concealment active"
          value={formatCompact(concealed)}
          hint="Identities protected"
          icon={ShieldCheck}
          tone="brand"
        />
        <KpiCard
          label={viewer.isAdmin ? "Agent flags" : "Flags on my reports"}
          value={formatCompact(openFlags)}
          hint="Awaiting resolution"
          icon={ShieldAlert}
          tone="warning"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card
          title="Reporting trend"
          description="Reports and concealments over the last 30 days"
          className="xl:col-span-2"
        >
          <TrendAreaChart data={trend} />
        </Card>
        <Card title="Severity distribution" description="Self-rated impact at submission">
          <CategoryBarChart data={severity} />
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card title="Harm breakdown" description="Aggregated by harm type">
          <CategoryDonutChart data={harms} />
        </Card>

        <Card title="Quick actions" description="The most useful next steps" className="xl:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="group flex items-center gap-3 rounded-[var(--radius-md)] border border-line bg-surface px-4 py-3 transition-colors hover:border-brand/50 hover:bg-brand-soft/40"
                >
                  <span className="grid size-9 place-items-center rounded-[var(--radius-sm)] bg-sunken text-brand">
                    <Icon size={17} strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">{action.label}</span>
                    <span className="block text-xs text-faint">{action.detail}</span>
                  </span>
                  <ArrowUpRight size={15} className="text-faint transition-colors group-hover:text-brand" />
                </Link>
              );
            })}
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-[var(--radius-md)] border border-warning/25 bg-warning-soft px-4 py-3 text-xs text-warning">
            <TrendingUp size={15} className="shrink-0" aria-hidden="true" />
            <span>
              <span className="numeric font-semibold">{atRisk}</span> report(s) currently carry elevated risk or a
              duplicate signal. Agents only advise — reviewers decide.
            </span>
          </div>
        </Card>
      </div>

      <Card
        title="Recent reports"
        description="Most recently submitted in your scope"
        className="mt-5"
        action={
          <Link href="/incidents" className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">
            See all <ArrowUpRight size={13} />
          </Link>
        }
        bodyClassName="px-0 py-0"
      >
        {recent.length === 0 ? (
          <EmptyState
            title="No reports yet"
            description="Once a report is submitted it will appear here with its current review state."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] border-collapse">
              <caption className="sr-only">Your most recent incident reports</caption>
              <thead>
                <tr>
                  <TableHead>Reference</TableHead>
                  <TableHead>Classification</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Identity</TableHead>
                  <TableHead>Submitted</TableHead>
                </tr>
              </thead>
              <tbody>
                {recent.map((incident) => (
                  <tr key={incident.id} className="transition-colors hover:bg-sunken/60">
                    <TableCell className="font-medium">
                      <Link href={`/incidents/${incident.referenceCode}`} className="numeric text-brand hover:underline">
                        {incident.referenceCode}
                      </Link>
                    </TableCell>
                    <TableCell>{labelFor(INCIDENT_CLASSIFICATIONS, incident.classification)}</TableCell>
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
                    <TableCell className="whitespace-nowrap text-muted">{formatDate(incident.createdAt)}</TableCell>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
