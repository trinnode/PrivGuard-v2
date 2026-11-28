import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bot, CircleAlert, Gavel, Scale, ShieldAlert } from "lucide-react";
import type { FindingSeverity, AgentRole } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { findingSeverityConfig, agentRoleConfig } from "@/lib/constants";
import { requireStaff } from "@/components/app/access";
import { HumanReviewForm } from "@/components/app/review-actions";
import type { ChipStatus } from "@/components/darktech";
import { VChip } from "@/components/darktech";
import { formatDateTime } from "@/components/app/format";

export const metadata = { title: "Court run" };

const severityOrder: FindingSeverity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"];
const roleOrder: AgentRole[] = ["INTAKE", "INVESTIGATOR", "CRITIC", "RESEARCHER", "FIXER", "JUDGE"];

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

function SectionLabel({ icon: Icon, children, aside }: { icon: React.ElementType; children: React.ReactNode; aside?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <Icon size={17} className="text-[#52a8ff]" aria-hidden="true" />
      <h2 className="font-display text-[17px] font-medium tracking-[-0.03em] text-white">{children}</h2>
      {aside ? <span className="data-row text-[#999999]">{aside}</span> : null}
    </div>
  );
}

export default async function CourtRunPage({ params }: { params: Promise<{ runId: string }> }) {
  await requireStaff();
  const { runId } = await params;

  const run = await prisma.agentRun.findUnique({
    where: { id: runId },
    include: {
      incident: { select: { id: true, referenceCode: true, classification: true, riskScore: true } },
      verdicts: { orderBy: { createdAt: "asc" } },
      findings: { orderBy: { createdAt: "asc" } },
      reviewedBy: { select: { name: true } },
    },
  });

  if (!run) notFound();

  const judge = run.verdicts.find((verdict) => verdict.role === "JUDGE");
  const verdictByRole = new Map(run.verdicts.map((verdict) => [verdict.role, verdict]));

  const grouped = new Map<FindingSeverity, typeof run.findings>();
  for (const severity of severityOrder) grouped.set(severity, []);
  for (const finding of run.findings) {
    const bucket = grouped.get(finding.severity);
    if (bucket) bucket.push(finding);
  }

  const referenceCode = run.incident?.referenceCode ?? "Unlinked run";

  return (
    <>
      <div className="mb-6">
        <Link href="/admin/court" className="inline-flex items-center gap-2 font-mono text-[12px] text-[#999999] hover:text-[#52a8ff]">
          <ArrowLeft size={15} aria-hidden="true" /> Back to agent court
        </Link>
      </div>

      <PageHead
        eyebrow={`Run ${run.id.slice(0, 12)}`}
        title={`Advisory verdict for ${referenceCode}`}
        description="Six independent roles review the same report; the judge synthesises them. Human reviewers retain the final decision."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone={run.status === "COMPLETED" ? "success" : run.status === "FAILED" ? "danger" : "info"}>{run.status}</Chip>
            <Chip tone={run.humanReview === "PENDING" ? "neutral" : "brand"}>{run.humanReview}</Chip>
          </div>
        }
      />

      <div className="mb-6 flex items-start gap-3 border border-[var(--line)] bg-[#0a0a0a] px-4 py-4">
        <ShieldAlert size={17} className="mt-0.5 shrink-0 text-[#999999]" aria-hidden="true" />
        <p className="data-row leading-relaxed">
          <span className="font-semibold text-white">ADVISORY ONLY.</span> Nothing on this page changes case outcomes,
          concealment or moderation status. Only the human decision panel below records a binding judgment.
        </p>
      </div>

      <Panel title="Run metadata" description="How this advisory output was produced">
        <dl className="sm:grid sm:grid-cols-2 sm:gap-x-8">
          <DataRow label="Run ID"><span className="break-all">{run.id}</span></DataRow>
          <DataRow label="Report">
            {run.incident ? (
              <Link href={`/admin/incidents/${run.incident.referenceCode}`} className="text-[#52a8ff] hover:underline">
                {run.incident.referenceCode}
              </Link>
            ) : (
              <span className="text-[#999999]">Unlinked</span>
            )}
          </DataRow>
          <DataRow label="Provider / model">{run.provider} · {run.model}</DataRow>
          <DataRow label="Started">{formatDateTime(run.startedAt)}</DataRow>
          <DataRow label="Finished">{formatDateTime(run.finishedAt)}</DataRow>
          <DataRow label="Duration">{run.durationMs === null ? "—" : `${run.durationMs} ms`}</DataRow>
          <DataRow label="Verdicts">{run.verdicts.length} of 6</DataRow>
          <DataRow label="Findings">{run.findings.length}</DataRow>
        </dl>
        {run.error ? (
          <p className="data-row mt-4 border border-[var(--line)] bg-[#0a0a0a] px-4 py-3 text-white">{run.error}</p>
        ) : null}
      </Panel>

      <section className="mt-7">
        <SectionLabel icon={Scale} aside="advisory">Judge synthesis</SectionLabel>
        {judge ? (
          <div className="border border-[#52a8ff] bg-[#0a0a0a] px-6 py-6">
            <p className="font-display text-[clamp(20px,2.4vw,28px)] font-medium leading-snug tracking-[-0.035em] text-white">
              “{judge.summary}”
            </p>
            <div className="mt-6 grid gap-6 border-t border-[var(--line)] pt-5 sm:grid-cols-[1fr_auto_auto] sm:items-end">
              <div>
                <p className="label">Recommendation</p>
                <p className="data-row mt-2 text-white">{judge.recommendation}</p>
              </div>
              <div>
                <span className="metric-value text-[36px]">{judge.riskScore}</span>
                <span className="metric-unit ml-2">RISK</span>
              </div>
              <div>
                <span className="metric-value text-[36px]">{Math.round(Math.min(Math.max(judge.confidence, 0), 1) * 100)}%</span>
                <span className="metric-unit ml-2">CONFIDENCE</span>
              </div>
            </div>
          </div>
        ) : (
          <Panel>
            <p className="data-row text-[#999999]">This run did not return a judge verdict.</p>
            {run.summary ? <p className="data-row mt-2 text-white">{run.summary}</p> : null}
          </Panel>
        )}
      </section>

      <section className="mt-7">
        <SectionLabel icon={Bot} aside="six roles · advisory">Role verdicts</SectionLabel>
        <div className="grid gap-px border border-[var(--line)] bg-[var(--line)] sm:grid-cols-2 xl:grid-cols-3">
          {roleOrder.map((role) => {
            const config = agentRoleConfig[role];
            const verdict = verdictByRole.get(role);
            const isJudge = role === "JUDGE";
            return (
              <article key={role} className={`flex flex-col gap-4 bg-[#0a0a0a] p-5 ${isJudge ? "shadow-[inset_0_0_0_1px_#52a8ff]" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={`grid size-8 shrink-0 place-items-center border font-mono text-[11px] font-medium ${
                        isJudge ? "border-[#52a8ff] bg-[#52a8ff] text-black" : "border-[var(--line)] bg-[#0a0a0a] text-[#999999]"
                      }`}
                      aria-hidden="true"
                    >
                      {config.short}
                    </span>
                    <div>
                      <h3 className="font-display text-[15px] font-medium tracking-[-0.02em] text-white">{config.label}</h3>
                      <p className="mt-0.5 font-mono text-[10px] text-[#999999]">{config.remit}</p>
                    </div>
                  </div>
                  {isJudge ? <Chip tone="brand">Synthesis</Chip> : null}
                </div>
                {verdict ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip tone={verdict.riskScore >= 75 ? "danger" : verdict.riskScore >= 50 ? "accent" : verdict.riskScore >= 25 ? "warning" : "neutral"}>
                        risk {verdict.riskScore}
                      </Chip>
                      <Chip tone="info">
                        confidence {Math.round(Math.min(Math.max(verdict.confidence, 0), 1) * 100)}%
                      </Chip>
                    </div>
                    <p className="text-sm leading-relaxed text-white">{verdict.summary}</p>
                    <div className="mt-auto border-t border-[var(--line)] pt-3">
                      <p className="label">Recommendation</p>
                      <p className="data-row mt-1 text-[#999999]">{verdict.recommendation}</p>
                    </div>
                  </>
                ) : (
                  <p className="data-row mt-auto text-[#999999]">No verdict returned by this role for this run.</p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <Panel
        title="Findings by severity"
        description="Structured signals returned by the panel"
        className="mt-7"
        action={<Chip tone="neutral">{run.findings.length} total</Chip>}
      >
        {run.findings.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <CircleAlert size={20} strokeWidth={1.7} className="text-[#999999]" aria-hidden="true" />
            <p className="data-row text-white">No findings</p>
            <p className="data-row">The panel returned no structured findings.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {severityOrder.map((severity) => {
              const findings = grouped.get(severity) ?? [];
              if (findings.length === 0) return null;
              const config = findingSeverityConfig[severity];
              return (
                <div key={severity}>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <Chip tone={config.tone}>{config.label}</Chip>
                    <span className="data-row">{findings.length} · weight {config.weight}</span>
                  </div>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {findings.map((finding) => (
                      <li key={finding.id} className="border border-[var(--line)] bg-[#0a0a0a] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <code className="font-mono text-[12px] font-medium text-white">{finding.code}</code>
                          <Chip tone={finding.resolved ? "success" : "neutral"}>{finding.resolved ? "resolved" : "open"}</Chip>
                        </div>
                        <p className="data-row mt-2 leading-relaxed text-[#999999]">{finding.message}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      <Panel
        title="Human decision"
        description="The binding record — agent output is advisory only"
        className="mt-7"
        action={<Gavel size={17} className="text-[#52a8ff]" aria-hidden="true" />}
      >
        <dl className="mb-6">
          <DataRow label="Current state">
            <Chip tone={run.humanReview === "PENDING" ? "neutral" : "brand"}>{run.humanReview}</Chip>
          </DataRow>
          <DataRow label="Reviewed by">{run.reviewedBy?.name ?? "Not yet reviewed"}</DataRow>
          <DataRow label="Reviewed at">{formatDateTime(run.reviewedAt)}</DataRow>
          {run.reviewNotes ? <DataRow label="Existing notes"><span className="text-[#999999]">{run.reviewNotes}</span></DataRow> : null}
        </dl>
        <div className="border-t border-[var(--line)] pt-5">
          <p className="data-row mb-4 leading-relaxed">
            Record a human review note for this run. Approving, rejecting or overriding the advisory recommendation is
            a human act and is captured in the audit trail.
          </p>
          <div className="max-w-2xl">
            <HumanReviewForm
              runId={run.id}
              incidentId={run.incident?.id ?? null}
              referenceCode={referenceCode}
              current={run.humanReview}
            />
          </div>
        </div>
      </Panel>
    </>
  );
}
