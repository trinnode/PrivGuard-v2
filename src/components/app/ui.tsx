import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, ArrowRight, Inbox } from "lucide-react";
import {
  concealmentConfig,
  flagConfig,
  findingSeverityConfig,
  moderationConfig,
  statusConfig,
  toneClasses,
} from "@/lib/constants";
import type {
  ConcealmentStatus,
  FindingSeverity,
  FlagType,
  IncidentStatus,
  ModerationStatus,
} from "@/generated/prisma/client";

type Tone = keyof typeof toneClasses;

export function ToneBadge({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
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
    <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-brand">{eyebrow}</p>
        ) : null}
        <h1 className="text-2xl tracking-tight sm:text-[1.75rem]">{title}</h1>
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
    <section className={`card overflow-hidden ${className}`}>
      {title ? (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base">{title}</h2>
            {description ? <p className="mt-1 text-xs text-muted">{description}</p> : null}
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
  return (
    <article className="card flex items-start justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
        <p className="numeric mt-2 text-2xl font-semibold leading-none text-ink-strong">{value}</p>
        {hint ? <p className="mt-2 text-xs text-faint">{hint}</p> : null}
      </div>
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-[var(--radius-md)] border ${toneClasses[tone]}`}
        aria-hidden="true"
      >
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
      <span className="grid size-12 place-items-center rounded-full border border-line bg-sunken text-muted">
        <Icon size={20} strokeWidth={1.7} />
      </span>
      <div>
        <p className="font-medium text-ink">{title}</p>
        {description ? <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{description}</p> : null}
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
      <dt className="w-44 shrink-0 text-xs font-medium text-muted">{label}</dt>
      <dd className="min-w-0 text-sm text-ink">{children}</dd>
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-brand"
    >
      <ArrowLeft size={15} />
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
      <span className="text-xs text-muted">
        Page <span className="numeric text-ink">{page}</span> of <span className="numeric text-ink">{totalPages}</span>
      </span>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link
            href={hrefFor(page - 1)}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-brand hover:text-brand"
          >
            <ArrowLeft size={14} /> Previous
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-line px-3 py-1.5 text-xs text-faint opacity-60">
            <ArrowLeft size={14} /> Previous
          </span>
        )}
        {page < totalPages ? (
          <Link
            href={hrefFor(page + 1)}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-brand hover:text-brand"
          >
            Next <ArrowRight size={14} />
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-line px-3 py-1.5 text-xs text-faint opacity-60">
            Next <ArrowRight size={14} />
          </span>
        )}
      </div>
    </nav>
  );
}

export function TableHead({ children }: { children: React.ReactNode }) {
  return (
    <th scope="col" className="border-b border-line px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted">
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
    <td title={title} className={`border-b border-line px-4 py-3 align-middle text-sm ${className}`}>
      {children}
    </td>
  );
}
