import { agentRoleConfig } from "@/lib/constants";
import type { AgentRole, AgentVerdict } from "@/generated/prisma/client";
import { ToneBadge } from "@/components/app/ui";
import { riskTone } from "@/components/app/format";

const ROLES: AgentRole[] = ["INTAKE", "INVESTIGATOR", "CRITIC", "RESEARCHER", "FIXER", "JUDGE"];

export type VerdictView = Pick<
  AgentVerdict,
  "role" | "summary" | "recommendation" | "confidence" | "riskScore"
>;

function confidenceLabel(value: number): string {
  return `${Math.round(Math.min(Math.max(value, 0), 1) * 100)}%`;
}

export function VerdictCards({ verdicts }: { verdicts: VerdictView[] }) {
  const byRole = new Map<AgentRole, VerdictView>();
  for (const verdict of verdicts) byRole.set(verdict.role, verdict);

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {ROLES.map((role) => {
        const config = agentRoleConfig[role];
        const verdict = byRole.get(role);
        const isJudge = role === "JUDGE";
        return (
          <article
            key={role}
            className={`card flex flex-col gap-3 px-5 py-4 ${isJudge ? "ring-1 ring-[var(--brand)]" : ""}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`tabular grid size-8 shrink-0 place-items-center border font-mono text-[12px] font-medium ${
                    isJudge ? "border-brand bg-brand text-brand-ink" : "border-line bg-sunken text-muted"
                  }`}
                  aria-hidden="true"
                >
                  {config.short}
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-medium text-ink-strong">{config.label}</h3>
                  <p className="mt-0.5 font-mono text-[11px] leading-snug text-muted">{config.remit}</p>
                </div>
              </div>
              {isJudge ? <ToneBadge tone="brand">Synthesis</ToneBadge> : null}
            </div>

            {verdict ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <ToneBadge tone={riskTone(verdict.riskScore)}>risk {verdict.riskScore}</ToneBadge>
                  <ToneBadge tone="info">confidence {confidenceLabel(verdict.confidence)}</ToneBadge>
                </div>
                <p className="text-sm leading-relaxed text-ink">{verdict.summary}</p>
                <div className="mt-auto border-t border-line pt-3">
                  <p className="label mb-1">Recommendation</p>
                  <p className="font-mono text-[12px] leading-relaxed text-muted">{verdict.recommendation}</p>
                </div>
              </>
            ) : (
              <p className="mt-auto font-mono text-[11px] italic text-muted">
                No verdict returned by this role for this run.
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}
