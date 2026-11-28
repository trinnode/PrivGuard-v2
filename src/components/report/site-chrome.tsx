import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  ClipboardList,
  EyeOff,
  Gavel,
  GraduationCap,
  LockKeyhole,
  Menu,
  Scale,
  ScanSearch,
  Search,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/* Shared primitives — local to the frontend story so pages stay decoupled    */
/* -------------------------------------------------------------------------- */

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-5 sm:px-8 ${className}`}>{children}</div>;
}

/**
 * Brand mark composed entirely from Lucide icons: a verified shield carrying
 * a lock badge — protection, proof and confidentiality in one silhouette.
 */
export function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-grid shrink-0 place-items-center rounded-[0.32em] bg-brand text-brand-ink shadow-[var(--shadow-sm)] transition-transform duration-200 ${className}`}
    >
      <ShieldCheck className="h-[62%] w-[62%]" strokeWidth={2.1} />
      <span className="absolute -bottom-[0.14em] -right-[0.14em] grid h-[40%] w-[40%] place-items-center rounded-full border border-brand bg-surface text-brand">
        <LockKeyhole className="h-[58%] w-[58%]" strokeWidth={2.4} />
      </span>
    </span>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`group inline-flex items-center gap-2.5 ${className}`} aria-label="PrivGuard home">
      <BrandMark className="h-9 w-9 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:rotate-[-3deg]" />
      <span className="flex flex-col leading-none">
        <span className="font-display text-lg font-semibold tracking-tight text-ink-strong">PrivGuard</span>
        <span className="mt-1 font-mono text-[0.58rem] uppercase tracking-[0.18em] text-brand">
          privacy intelligence
        </span>
      </span>
    </Link>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.22em] text-brand">{children}</p>
  );
}

export function SectionHeading({
  label,
  title,
  intro,
  align = "left",
}: {
  label: string;
  title: React.ReactNode;
  intro?: string;
  align?: "left" | "center";
}) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <SectionLabel>{label}</SectionLabel>
      <h2 className="mt-3 text-balance text-3xl font-semibold sm:text-4xl">{title}</h2>
      {intro ? <p className="mt-4 text-pretty text-base leading-relaxed text-muted">{intro}</p> : null}
    </div>
  );
}

export function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "brand" | "warning" }) {
  const tones = {
    neutral: "border-line bg-sunken text-muted",
    brand: "border-brand/25 bg-brand-soft text-brand",
    warning: "border-warning/25 bg-warning-soft text-warning",
  } as const;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[0.68rem] uppercase tracking-wider ${tones[tone]}`}>
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Header / footer                                                            */
/* -------------------------------------------------------------------------- */

const navLinks = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#agent-court", label: "Agent court" },
  { href: "/about", label: "About" },
  { href: "/track", label: "Track a report" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Wordmark />
        <nav aria-label="Main navigation" className="hidden items-center gap-6 lg:flex">
          {navLinks.map((link) => (
            <Link key={link.href} href={link.href} className="text-sm text-muted transition-colors hover:text-ink">
              {link.label}
            </Link>
          ))}
        </nav>
        <details className="relative lg:hidden">
          <summary
            aria-label="Open navigation menu"
            className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-md border border-line bg-surface text-ink transition-colors hover:bg-sunken [&::-webkit-details-marker]:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </summary>
          <nav
            aria-label="Mobile navigation"
            className="absolute right-0 top-12 z-50 w-56 rounded-[var(--radius-md)] border border-line bg-surface p-2 shadow-[var(--shadow-lg)]"
          >
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="block rounded-md px-3 py-2 text-sm text-ink transition-colors hover:bg-sunken"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </details>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/sign-in"
            className="hidden rounded-md px-3 py-2 text-sm text-muted transition-colors hover:bg-sunken hover:text-ink sm:inline-block"
          >
            Sign in
          </Link>
          <Link
            href="/report"
            className="inline-flex items-center gap-2 rounded-md bg-brand px-3.5 py-2 text-sm font-medium text-brand-ink shadow-[var(--shadow-sm)] transition-colors hover:bg-brand-strong"
          >
            Report anonymously
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </Container>
    </header>
  );
}

const footerGroups = [
  {
    title: "Platform",
    links: [
      { href: "/report", label: "Submit a report" },
      { href: "/track", label: "Track a report" },
      { href: "/sign-in", label: "Sign in" },
      { href: "/sign-up", label: "Create an account" },
    ],
  },
  {
    title: "Understand",
    links: [
      { href: "/about", label: "Our mission" },
      { href: "/about#principles", label: "Principles" },
      { href: "/about#privacy", label: "Privacy model" },
      { href: "/#agent-court", label: "Agent court" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: "https://findahelpline.com/", label: "Find a helpline" },
      { href: "/report#support", label: "If you are in distress" },
      { href: "/track", label: "Report codes" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div className="max-w-xs">
          <Wordmark />
          <p className="mt-4 text-sm leading-relaxed text-muted">
            A privacy-preserving place to document digital harm, built around human supervision and the right to stay
            unnamed.
          </p>
          <p className="mt-5 flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-wider text-faint">
            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
            Federal University of Technology, Minna
          </p>
        </div>
        {footerGroups.map((group) => (
          <div key={group.title}>
            <h3 className="font-mono text-[0.68rem] font-medium uppercase tracking-[0.18em] text-faint">{group.title}</h3>
            <ul className="mt-4 space-y-2.5">
              {group.links.map((link) => (
                <li key={link.href + link.label}>
                  <Link href={link.href} className="text-sm text-muted transition-colors hover:text-ink">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Container>
      <div className="border-t border-line">
        <Container className="flex flex-col gap-2 py-5 text-xs text-faint sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} PrivGuard. Built for research and student support.</p>
          <p className="font-mono">Agent verdicts are advisory. People make the final decision.</p>
        </Container>
      </div>
    </footer>
  );
}

/* -------------------------------------------------------------------------- */
/* Agent court roles                                                          */
/* -------------------------------------------------------------------------- */

export type AgentRoleInfo = {
  short: string;
  label: string;
  remit: string;
  icon: LucideIcon;
};

export const AGENT_ROLES: readonly AgentRoleInfo[] = [
  { short: "IN", label: "Intake", remit: "Checks completeness, taxonomy and immediate safety needs.", icon: ClipboardList },
  { short: "IV", label: "Investigator", remit: "Looks for correlations, duplicates and wider pattern risk.", icon: Search },
  { short: "CR", label: "Critic", remit: "Challenges findings, false positives and bias in the record.", icon: Scale },
  { short: "RS", label: "Researcher", remit: "Maps your harms and platforms to relevant support resources.", icon: BookOpen },
  { short: "FX", label: "Fixer", remit: "Suggests concrete remediation and personal safety actions.", icon: Wrench },
  { short: "JU", label: "Judge", remit: "Synthesises a recommendation. Advisory only — never final.", icon: Gavel },
];

export function RoleCard({ role, index }: { role: AgentRoleInfo; index: number }) {
  const Icon = role.icon;
  return (
    <article className="card group flex h-full flex-col gap-4 p-5 transition-shadow duration-200 hover:shadow-[var(--shadow-md)]">
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-md border border-brand/20 bg-brand-soft text-brand">
          <Icon className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
        </span>
        <span className="font-mono text-[0.68rem] tracking-widest text-faint">{String(index + 1).padStart(2, "0")}</span>
      </div>
      <div>
        <h3 className="font-display text-base font-semibold">
          {role.label} <span className="font-mono text-xs font-normal text-faint">/ {role.short}</span>
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-muted">{role.remit}</p>
      </div>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/* Auth split-shell                                                           */
/* -------------------------------------------------------------------------- */

export function AuthShell({
  eyebrow,
  title,
  intro,
  bullets,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  bullets: readonly string[];
  children: React.ReactNode;
}) {
  return (
    <Container className="grid w-full max-w-5xl items-stretch gap-8 lg:grid-cols-[0.95fr_1.05fr]">
      <aside className="relative hidden overflow-hidden rounded-[var(--radius-xl)] border border-brand/20 bg-brand-soft p-9 lg:flex lg:flex-col">
        <div className="dot-grid pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />
        <div className="relative flex-1">
          <SectionLabel>{eyebrow}</SectionLabel>
          <h1 className="mt-5 text-balance font-display text-3xl font-semibold leading-tight">{title}</h1>
          <p className="mt-4 text-pretty text-sm leading-relaxed text-muted">{intro}</p>
          <ul className="mt-9 space-y-4">
            {bullets.map((bullet) => (
              <li key={bullet} className="flex items-start gap-3 text-sm text-ink">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-brand/25 bg-surface">
                  <Check className="h-3 w-3 text-brand" aria-hidden="true" />
                </span>
                <span className="leading-relaxed">{bullet}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative mt-10 space-y-3 border-t border-brand/20 pt-6">
          <p className="flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-wider text-brand">
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            Anonymous reporting is always available
          </p>
          <p className="flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-wider text-faint">
            <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
            Evidence metadata only
          </p>
          <p className="flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-wider text-faint">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Human-reviewed decisions
          </p>
        </div>
      </aside>

      <section className="card-raised w-full p-6 sm:p-9">
        <div className="lg:hidden">
          <SectionLabel>{eyebrow}</SectionLabel>
        </div>
        {children}
      </section>
    </Container>
  );
}

/* -------------------------------------------------------------------------- */
/* Hero artwork — a Lucide icon constellation, no hand-drawn SVG              */
/* -------------------------------------------------------------------------- */

type OrbitChip = {
  label: string;
  icon: typeof ShieldCheck;
  position: string;
};

const ORBIT_CHIPS: OrbitChip[] = [
  { label: "anonymous", icon: LockKeyhole, position: "left-[4%] top-[16%]" },
  { label: "signals", icon: ScanSearch, position: "right-[3%] top-[20%]" },
  { label: "human review", icon: Gavel, position: "left-[2%] bottom-[20%]" },
  { label: "proportionate", icon: Scale, position: "right-[2%] bottom-[16%]" },
];

export function HeroArtwork() {
  return (
    <div aria-hidden="true" className="dot-grid relative h-full w-full overflow-hidden rounded-[var(--radius-lg)] bg-brand-soft/40">
      <div className="absolute inset-[9%] rounded-full border border-dashed border-brand/35" />
      <div className="absolute inset-[22%] rounded-full border border-brand/20" />
      <div className="absolute inset-[34%] rounded-full border border-brand/10" />

      <div className="absolute inset-0 grid place-items-center">
        <div className="relative grid h-40 w-40 place-items-center rounded-[2rem] border border-brand/25 bg-surface shadow-[var(--shadow-lg)]">
          <ShieldCheck className="h-20 w-20 text-brand" strokeWidth={1.25} />
          <span className="absolute -bottom-3 -right-3 grid h-12 w-12 place-items-center rounded-full border border-brand/30 bg-brand text-brand-ink shadow-[var(--shadow-md)]">
            <LockKeyhole className="h-6 w-6" strokeWidth={2.2} />
          </span>
        </div>
      </div>

      {ORBIT_CHIPS.map(({ label, icon: Icon, position }) => (
        <div
          key={label}
          className={`absolute ${position} flex items-center gap-2 rounded-full border border-line bg-surface/95 px-3 py-2 shadow-[var(--shadow-sm)]`}
        >
          <Icon className="h-4 w-4 text-brand" strokeWidth={1.9} />
          <span className="font-mono text-[0.62rem] uppercase tracking-wider text-muted">{label}</span>
        </div>
      ))}

      <span className="absolute left-3 top-3 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-brand/70">
        private
      </span>
      <span className="absolute bottom-3 right-3 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-brand/70">
        reviewed
      </span>
    </div>
  );
}
