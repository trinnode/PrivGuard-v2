import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, ArrowRight, Inbox } from "lucide-react";
import { VChip, type ChipStatus } from "@/components/darktech";
import {
  concealmentConfig,
  flagConfig,
  findingSeverityConfig,
  moderationConfig,
  statusConfig,
} from "@/lib/constants";
import type {
  ConcealmentStatus,
  FindingSeverity,
  FlagType,
  IncidentStatus,
  ModerationStatus,
} from "@/generated/prisma/client";

type Tone = "neutral" | "brand" | "accent" | "success" | "warning" | "danger" | "info";

/* Closed tone map — the only accents are #52a8ff (active) and #62c073 (success). */
const toneToChip: Record<Tone, ChipStatus> = {
  neutral: "neutral",
  brand: "active",
  accent: "pass",
  success: "pass",
  warning: "warn",
  danger: "fail",
  info: "active",
};

export function ToneBadge({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  const chip = <VChip status={toneToChip[tone] ?? "neutral"}>{children}</VChip>;
  return className ? <span className={className}>{chip}</span> : chip;
}

export function StatusBadge({ status }: { status: IncidentStatus }) {
  const config = statusConfig[status];
  return <ToneBadge tone={config.tone}>{config.label}</ToneBadge>;
}

export function ConcealmentBadge({ status }: { status: ConcealmentStatus }) {
  const config = concealmentConfig[status];
  return <ToneBadge tone={config.tone}>{config.label}</ToneBadge>;
}

export function ModerationBadge({ status }: { status: ModerationStatus }) {
  const config = moderationConfig[status];
  return <ToneBadge tone={config.tone}>{config.label}</ToneBadge>;
}

export function FlagBadge({ type }: { type: FlagType }) {
  const config = flagConfig[type];
  return <ToneBadge tone={config.tone}>{config.label}</ToneBadge>;
}

export function SeverityBadge({ severity }: { severity: FindingSeverity }) {
  const config = findingSeverityConfig[severity];
  return <ToneBadge tone={config.tone}>{config.label}</ToneBadge>;
}

export function RiskBadge({ score }: { score: number }) {
  const tone: Tone = score >= 75 ? "danger" : score >= 50 ? "accent" : score >= 25 ? "warning" : "neutral";
  return <ToneBadge tone={tone}>{score}</ToneBadge>;
}

export function PageHeader({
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
    <header className="mb-7 flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-2 font-mono text-[12px] uppercase tracking-[0.12em] text-brand">{eyebrow}</p>
        ) : null}
        <h1 className="font-display text-2xl font-medium tracking-[-0.035em] text-ink-strong sm:text-[28px]">
          {title}
        </h1>
        {description ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Card({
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
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-base font-medium tracking-[-0.02em] text-ink-strong">{title}</h2>
            {description ? <p className="mt-1 font-mono text-[12px] text-muted">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      <div className={`px-5 py-4 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: Tone;
}) {
  const iconColor =
    tone === "accent" || tone === "success"
      ? "text-success"
      : tone === "brand" || tone === "info"
        ? "text-brand"
        : "text-muted";

  return (
    <article className="card flex items-start justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <p className="label mb-2">{label}</p>
        <p className="font-mono text-[30px] font-medium leading-none tracking-[-0.04em] text-ink-strong">{value}</p>
        {hint ? <p className="data-row mt-3">{hint}</p> : null}
      </div>
      <span className={`grid size-10 shrink-0 place-items-center border border-line bg-sunken ${iconColor}`} aria-hidden="true">
        <Icon size={18} strokeWidth={1.8} />
      </span>
    </article>
  );
}

export function EmptyState({
  title = "Nothing here yet",
  description,
  icon: Icon = Inbox,
  action,
}: {
  title?: string;
  description?: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <span className="grid size-12 place-items-center border border-line bg-sunken text-muted">
        <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
      </span>
      <div>
        <p className="font-display text-base font-medium text-ink-strong">{title}</p>
        {description ? (
          <p className="mx-auto mt-1 max-w-sm font-mono text-[12px] leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function DataRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 border-b border-line py-2.5 last:border-0 sm:flex-row sm:gap-4">
      <dt className="label mb-0 w-44 shrink-0">{label}</dt>
      <dd className="data-row data-strong min-w-0">{children}</dd>
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 font-mono text-[12px] uppercase tracking-[0.08em] text-muted transition-colors hover:text-brand"
    >
      <ArrowLeft size={15} aria-hidden="true" />
      {children}
    </Link>
  );
}

export function Pagination({
  page,
  totalPages,
  pathname,
  params = {},
}: {
  page: number;
  totalPages: number;
  pathname: string;
  params?: Record<string, string>;
}) {
  if (totalPages <= 1) return null;
  const hrefFor = (target: number) => {
    const query = new URLSearchParams(params);
    query.set("page", String(target));
    return `${pathname}?${query.toString()}`;
  };

  return (
    <nav className="flex items-center justify-between gap-3 border-t border-line px-5 py-3" aria-label="Pagination">
      <span className="data-row">
        Page <span className="data-strong">{page}</span> of <span className="data-strong">{totalPages}</span>
      </span>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={hrefFor(page - 1)} className="btn-square-ghost px-3 py-1.5 font-mono text-[11px]">
            <ArrowLeft size={14} aria-hidden="true" /> Previous
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1.5 border border-line px-3 py-1.5 font-mono text-[11px] text-muted opacity-60">
            <ArrowLeft size={14} aria-hidden="true" /> Previous
          </span>
        )}
        {page < totalPages ? (
          <Link href={hrefFor(page + 1)} className="btn-square-ghost px-3 py-1.5 font-mono text-[11px]">
            Next <ArrowRight size={14} aria-hidden="true" />
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1.5 border border-line px-3 py-1.5 font-mono text-[11px] text-muted opacity-60">
            Next <ArrowRight size={14} aria-hidden="true" />
          </span>
        )}
      </div>
    </nav>
  );
}

export function TableHead({ children }: { children: React.ReactNode }) {
  return (
    <th scope="col" className="label mb-0 border-b border-line px-4 py-3 text-left whitespace-nowrap">
      {children}
    </th>
  );
}

export function TableCell({
  children,
  className = "",
  title,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <td title={title} className={`data-row border-b border-line px-4 py-3 align-middle ${className}`}>
      {children}
    </td>
  );
}
