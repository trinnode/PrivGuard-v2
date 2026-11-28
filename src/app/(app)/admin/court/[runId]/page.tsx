import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bot, CircleAlert, Gavel, Scale, ShieldAlert } from "lucide-react";
import type { FindingSeverity } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { findingSeverityConfig } from "@/lib/constants";
import { requireStaff } from "@/components/app/access";
import { HumanReviewForm } from "@/components/app/review-actions";
import { VerdictCards, type VerdictView } from "@/components/app/verdict-cards";
import {
  Card,
  DataRow,
  EmptyState,
  PageHeader,
  SeverityBadge,
  ToneBadge,
} from "@/components/app/ui";
import { formatDateTime } from "@/components/app/format";

export const metadata = { title: "Court run" };

const severityOrder: FindingSeverity[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"];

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

  const verdicts: VerdictView[] = run.verdicts.map((verdict) => ({
    role: verdict.role,
    summary: verdict.summary,
    recommendation: verdict.recommendation,
    confidence: verdict.confidence,
    riskScore: verdict.riskScore,
  }));
  const judge = run.verdicts.find((verdict) => verdict.role === "JUDGE");

  const grouped = new Map<FindingSeverity, typeof run.findings>();
  for (const severity of severityOrder) grouped.set(severity, []);
  for (const finding of run.findings) {
    const bucket = grouped.get(finding.severity);
    if (bucket) bucket.push(finding);
  }

  const referenceCode = run.incident?.referenceCode ?? "Unlinked run";

  return (
    <>
      <div className="mb-5">
        <Link href="/admin/court" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-brand">
          <ArrowLeft size={15} /> Back to agent court
        </Link>
      </div>

      <PageHeader
        eyebrow={`Run ${run.id.slice(0, 12)}…`}
        title={`Advisory verdict for ${referenceCode}`}
        description="Six independent roles review the same report; the judge synthesises them. Human reviewers retain the final decision."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToneBadge tone={run.status === "COMPLETED" ? "success" : run.status === "FAILED" ? "danger" : "info"}>
              {run.status}
            </ToneBadge>
            <ToneBadge tone={run.humanReview === "PENDING" ? "neutral" : "brand"}>{run.humanReview}</ToneBadge>
          </div>
        }
      />

      <div className="mb-5 flex items-start gap-3 rounded-[var(--radius-lg)] border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">
        <ShieldAlert size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p>
          <strong className="font-semibold">ADVISORY ONLY.</strong> Nothing on this page changes case outcomes,
          concealment or moderation status. Only the human decision panel below records a binding judgment.
        </p>
      </div>

      <Card title="Run metadata" description="How this advisory output was produced">
        <dl className="sm:grid sm:grid-cols-2 sm:gap-x-8">
          <DataRow label="Run ID">
            <span className="numeric break-all">{run.id}</span>
          </DataRow>
          <DataRow label="Report">
            {run.incident ? (
              <Link href={`/admin/incidents/${run.incident.referenceCode}`} className="numeric text-brand hover:underline">
                {run.incident.referenceCode}
              </Link>
            ) : (
              <span className="text-faint">Unlinked</span>
            )}
          </DataRow>
          <DataRow label="Provider / model">
            {run.provider} · {run.model}
          </DataRow>
          <DataRow label="Started">{formatDateTime(run.startedAt)}</DataRow>
          <DataRow label="Finished">{formatDateTime(run.finishedAt)}</DataRow>
          <DataRow label="Duration">{run.durationMs === null ? "—" : `${run.durationMs} ms`}</DataRow>
          <DataRow label="Verdicts">{run.verdicts.length} of 6</DataRow>
          <DataRow label="Findings">{run.findings.length}</DataRow>
        </dl>
        {run.error ? (
          <p className="mt-3 rounded-[var(--radius-md)] border border-danger/30 bg-danger-soft px-4 py-3 text-xs text-danger">
            {run.error}
          </p>
        ) : null}
      </Card>

      <section className="mt-6">
        <div className="mb-3 flex items-center gap-2">
          <Scale size={17} className="text-brand" aria-hidden="true" />
          <h2 className="text-base">Judge synthesis</h2>
          <ToneBadge tone="brand">Advisory</ToneBadge>
        </div>
        {judge ? (
          <div className="card border-brand/30 bg-brand-soft/40 px-6 py-5">
            <blockquote className="text-pretty text-base leading-relaxed text-brand">
              “{judge.summary}”
            </blockquote>
            <div className="mt-4 grid gap-3 border-t border-brand/20 pt-4 sm:grid-cols-2">
              <div>
                <p className="text-[0.65rem] font-semibold uppercase tracking-wide text-brand/80">Recommendation</p>
                <p className="mt-1 text-sm text-ink">{judge.recommendation}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ToneBadge tone={judge.riskScore >= 75 ? "danger" : judge.riskScore >= 50 ? "accent" : "warning"}>
                  risk {judge.riskScore}
                </ToneBadge>
                <ToneBadge tone="info">
                  confidence {Math.round(Math.min(Math.max(judge.confidence, 0), 1) * 100)}%
                </ToneBadge>
              </div>
            </div>
          </div>
        ) : (
          <Card>
            <p className="text-sm text-faint">This run did not return a judge verdict.</p>
            {run.summary ? <p className="mt-2 text-sm text-muted">{run.summary}</p> : null}
          </Card>
        )}
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-center gap-2">
          <Bot size={17} className="text-brand" aria-hidden="true" />
          <h2 className="text-base">Role verdicts</h2>
          <span className="text-xs text-faint">Six roles · advisory</span>
        </div>
        <VerdictCards verdicts={verdicts} />
      </section>

      <Card
        title="Findings by severity"
        description="Structured signals returned by the panel"
        className="mt-6"
        action={<ToneBadge tone="neutral">{run.findings.length} total</ToneBadge>}
      >
        {run.findings.length === 0 ? (
          <EmptyState icon={CircleAlert} title="No findings" description="The panel returned no structured findings." />
        ) : (
          <div className="space-y-5">
            {severityOrder.map((severity) => {
              const findings = grouped.get(severity) ?? [];
              if (findings.length === 0) return null;
              return (
                <div key={severity}>
                  <div className="mb-2 flex items-center gap-2">
                    <SeverityBadge severity={severity} />
                    <span className="text-xs text-faint">
                      {findings.length} · weight {findingSeverityConfig[severity].weight}
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {findings.map((finding) => (
                      <li key={finding.id} className="rounded-[var(--radius-md)] border border-line bg-sunken/40 px-4 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <code className="numeric text-xs font-semibold text-ink">{finding.code}</code>
                          <span className="text-[0.65rem] uppercase tracking-wide text-faint">
                            {finding.resolved ? "resolved" : "open"}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-muted">{finding.message}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card
        title="Human decision"
        description="The binding record — agent output is advisory only"
        className="mt-6"
        action={<Gavel size={17} className="text-brand" aria-hidden="true" />}
      >
        <dl className="mb-5">
          <DataRow label="Current state">
            <ToneBadge tone={run.humanReview === "PENDING" ? "neutral" : "brand"}>{run.humanReview}</ToneBadge>
          </DataRow>
          <DataRow label="Reviewed by">{run.reviewedBy?.name ?? "Not yet reviewed"}</DataRow>
          <DataRow label="Reviewed at">{formatDateTime(run.reviewedAt)}</DataRow>
          {run.reviewNotes ? (
            <DataRow label="Existing notes">
              <span className="text-pretty text-sm text-muted">{run.reviewNotes}</span>
            </DataRow>
          ) : null}
        </dl>
        <div className="border-t border-line pt-4">
          <p className="mb-3 text-xs leading-relaxed text-muted">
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
      </Card>
    </>
  );
}
