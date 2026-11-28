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
            className={`card flex flex-col gap-3 px-5 py-4 ${
              isJudge ? "border-brand/40 bg-brand-soft/40" : ""
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`numeric grid size-8 place-items-center rounded-[var(--radius-sm)] border text-[0.65rem] font-bold ${
                    isJudge ? "border-brand/30 bg-brand text-brand-ink" : "border-line bg-sunken text-muted"
                  }`}
                  aria-hidden="true"
                >
                  {config.short}
                </span>
                <div>
                  <h3 className="text-sm leading-tight text-ink-strong">{config.label}</h3>
                  <p className="mt-0.5 text-[0.7rem] text-faint">{config.remit}</p>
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
                  <p className="text-[0.65rem] font-semibold uppercase tracking-wide text-faint">Recommendation</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{verdict.recommendation}</p>
                </div>
              </>
            ) : (
              <p className="mt-auto text-xs italic text-faint">No verdict returned by this role for this run.</p>
            )}
          </article>
        );
      })}
    </div>
  );
}
