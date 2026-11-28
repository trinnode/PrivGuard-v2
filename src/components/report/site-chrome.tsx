import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  EyeOff,
  GraduationCap,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { Wordmark } from "@/components/darktech";

/* -------------------------------------------------------------------------- */
/* Shared public primitives. Dark Tech                                        */
/* -------------------------------------------------------------------------- */

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1440px] px-6 md:px-14 ${className}`}>{children}</div>;
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">{children}</p>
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
      <h2 className="mt-4 text-balance font-display text-3xl font-medium tracking-[-0.035em] text-ink-strong sm:text-4xl">
        {title}
      </h2>
      {intro ? <p className="mt-5 text-pretty text-[15px] leading-relaxed text-muted">{intro}</p> : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Footer                                                                     */
/* -------------------------------------------------------------------------- */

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
    <footer className="border-t border-line bg-canvas">
      <Container className="grid gap-12 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div className="max-w-xs">
          <Wordmark />
          <p className="mt-5 text-sm leading-relaxed text-muted">
            A place to document digital harm without giving up privacy, built around review by people and the right to
            stay unnamed.
          </p>
          <p className="mt-6 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
            Federal University of Technology, Minna
          </p>
        </div>
        {footerGroups.map((group) => (
          <div key={group.title}>
            <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">{group.title}</h3>
            <ul className="mt-5 space-y-3">
              {group.links.map((link) => (
                <li key={link.href + link.label}>
                  <Link
                    href={link.href}
                    className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink-strong"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Container>
      <div className="border-t border-line">
        <Container className="flex flex-col gap-3 py-6 font-mono text-[11px] uppercase tracking-[0.08em] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} PrivGuard. Built for research and student support.</p>
          <p>Staff decisions are recorded in the case history.</p>
        </Container>
      </div>
    </footer>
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
    <Container className="grid w-full max-w-[1100px] items-stretch gap-0 lg:grid-cols-2">
      <aside className="card relative hidden overflow-hidden p-10 lg:flex lg:flex-col">
        <div className="dot-grid pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />
        <div className="relative flex-1">
          <SectionLabel>{eyebrow}</SectionLabel>
          <h1 className="mt-6 text-balance font-display text-4xl font-medium leading-[1.08] tracking-[-0.035em] text-ink-strong">
            {title}
          </h1>
          <p className="mt-5 text-pretty text-[15px] leading-relaxed text-muted">{intro}</p>
          <ul className="mt-10 space-y-4">
            {bullets.map((bullet) => (
              <li key={bullet} className="flex items-start gap-3 text-sm text-ink">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center border border-line bg-canvas">
                  <Check className="h-3 w-3 text-brand" aria-hidden="true" />
                </span>
                <span className="leading-relaxed">{bullet}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative mt-10 space-y-3 border-t border-line pt-6">
          <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-brand">
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            Anonymous reporting is always available
          </p>
          <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
            <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
            Evidence metadata only
          </p>
          <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Decisions reviewed by people
          </p>
        </div>
      </aside>

      <section className="card-raised w-full p-8 sm:p-10">
        <div className="lg:hidden">
          <SectionLabel>{eyebrow}</SectionLabel>
        </div>
        {children}
      </section>
    </Container>
  );
}

/* Keep a typed helper for external links that need the exact arrow icon. */
export function TextLink({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-1.5 text-sm font-medium text-brand transition-colors hover:text-ink-strong ${className}`}>
      {children}
      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}
