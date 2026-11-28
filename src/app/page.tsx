import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleHelp,
  ClipboardList,
  EyeOff,
  Fingerprint,
  HeartHandshake,
  LockKeyhole,
  Scale,
  Search,
  ShieldCheck,
} from "lucide-react";
import { INCIDENT_CLASSIFICATIONS, PLATFORM_CATEGORIES } from "@/lib/taxonomy";
import {
  AGENT_ROLES,
  Container,
  HeroArtwork,
  RoleCard,
  SectionHeading,
  SectionLabel,
  SiteFooter,
  SiteHeader,
} from "@/components/report/site-chrome";

const promises = [
  {
    icon: EyeOff,
    title: "No name required",
    body: "You can report without an account. Nothing in the form asks for your full identity.",
  },
  {
    icon: LockKeyhole,
    title: "Metadata, not files",
    body: "We record the name, type and size of evidence — not the contents of your device.",
  },
  {
    icon: Fingerprint,
    title: "Pseudonymous by design",
    body: "A private reporter token, held only by you, is the key to any anonymous case.",
  },
  {
    icon: ShieldCheck,
    title: "Humans decide",
    body: "Agents prepare analysis. A trained reviewer makes every decision that affects a person.",
  },
] as const;

const steps = [
  {
    number: "01",
    icon: ClipboardList,
    title: "Tell us what happened",
    body: "Pick the platform, date and kind of incident. Plain words are enough — no legal language needed.",
  },
  {
    number: "02",
    icon: HeartHandshake,
    title: "Describe the impact",
    body: "Say how it affected you. Choose from familiar harms and tell us how long they lasted.",
  },
  {
    number: "03",
    icon: LockKeyhole,
    title: "Choose your visibility",
    body: "Decide whether to stay anonymous and whether to ask for your identity to be concealed.",
  },
  {
    number: "04",
    icon: Scale,
    title: "A court reviews it",
    body: "Six supervised agents examine the record, then a human reviewer turns it into action.",
  },
] as const;

export default function HomePage() {
  return (
    <>
      <SiteHeader />

      <main id="main-content">
        {/* ------------------------------------------------------------------ */}
        {/* Hero                                                               */}
        {/* ------------------------------------------------------------------ */}
        <section className="relative overflow-hidden border-b border-line">
          <div className="dot-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
          <div
            className="pointer-events-none absolute -top-40 right-[-10%] h-[32rem] w-[32rem] rounded-full bg-brand-soft opacity-70 blur-3xl"
            aria-hidden="true"
          />
          <Container className="relative grid items-center gap-12 py-20 lg:grid-cols-[1.05fr_0.95fr] lg:py-28">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand-soft px-3 py-1.5 font-mono text-[0.68rem] uppercase tracking-wider text-brand">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
                  Privacy incident intelligence
                </span>
                <span className="font-mono text-[0.68rem] uppercase tracking-wider text-faint">
                  FUT Minna · research prototype
                </span>
              </div>

              <h1 className="mt-7 text-balance font-display text-5xl font-semibold leading-[1.05] sm:text-6xl lg:text-[4.25rem]">
                Document the harm.
                <br />
                <span className="text-brand">Keep yourself unnamed.</span>
              </h1>

              <p className="mt-6 max-w-xl text-pretty text-lg leading-relaxed text-muted">
                PrivGuard gives you a careful, private way to record digital privacy violations — from account takeovers
                to public exposure — and turns many individual reports into intelligence that can actually be acted on.
              </p>

              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/report"
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-brand px-6 py-3 text-sm font-semibold text-brand-ink shadow-[var(--shadow-md)] transition-colors hover:bg-brand-strong"
                >
                  Report anonymously
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/sign-in"
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-line bg-surface px-6 py-3 text-sm font-medium text-ink transition-colors hover:border-line-strong hover:bg-sunken"
                >
                  Sign in to an existing account
                </Link>
              </div>

              <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-6">
                <div>
                  <dt className="font-mono text-[0.65rem] uppercase tracking-wider text-faint">Accounts needed</dt>
                  <dd className="mt-1 font-display text-xl font-semibold text-ink-strong">None</dd>
                </div>
                <div>
                  <dt className="font-mono text-[0.65rem] uppercase tracking-wider text-faint">File contents sent</dt>
                  <dd className="mt-1 font-display text-xl font-semibold text-ink-strong">None</dd>
                </div>
                <div>
                  <dt className="font-mono text-[0.65rem] uppercase tracking-wider text-faint">Final call</dt>
                  <dd className="mt-1 font-display text-xl font-semibold text-ink-strong">Human</dd>
                </div>
              </dl>
            </div>

            <div className="relative mx-auto hidden w-full max-w-lg lg:block">
              <div className="card-raised relative aspect-square overflow-hidden p-4">
                <HeroArtwork />
                <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between gap-3 rounded-md border border-line bg-surface/90 px-4 py-3 backdrop-blur-sm">
                  <div className="flex items-center gap-2.5">
                    <EyeOff className="h-4 w-4 text-brand" aria-hidden="true" />
                    <span className="font-mono text-xs text-muted">identity: withheld</span>
                  </div>
                  <span className="font-mono text-xs text-faint">case · private</span>
                </div>
              </div>
              <div className="absolute -left-10 top-32 hidden rounded-md border border-line bg-surface px-3 py-2 shadow-[var(--shadow-md)] xl:block">
                <p className="font-mono text-[0.65rem] uppercase tracking-wider text-faint">report</p>
                <p className="font-mono text-xs text-ink">PG-A1B2C3D4E5F6</p>
              </div>
            </div>
          </Container>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* Privacy promise strip                                               */}
        {/* ------------------------------------------------------------------ */}
        <section className="border-b border-line bg-surface" aria-label="Privacy promises">
          <Container className="grid gap-0 sm:grid-cols-2 lg:grid-cols-4">
            {promises.map((promise, index) => {
              const Icon = promise.icon;
              return (
                <div
                  key={promise.title}
                  className={`flex gap-4 py-8 lg:px-6 ${index > 0 ? "border-t border-line sm:border-t-0 sm:border-l sm:pl-8 lg:pl-6" : ""}`}
                >
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-sunken text-brand">
                    <Icon className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-semibold">{promise.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">{promise.body}</p>
                  </div>
                </div>
              );
            })}
          </Container>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* How it works                                                        */}
        {/* ------------------------------------------------------------------ */}
        <section id="how-it-works" className="scroll-mt-20 py-20 sm:py-24">
          <Container>
            <SectionHeading
              label="How it works"
              title={<>Four steps, no formal language required.</>}
              intro="Write what you remember in your own words. The structure is there to help a reviewer understand it, not to test how well you can describe it."
            />
            <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step) => {
                const Icon = step.icon;
                return (
                  <li key={step.number} className="card relative flex h-full flex-col p-6">
                    <div className="flex items-center justify-between">
                      <Icon className="h-5 w-5 text-brand" strokeWidth={1.7} aria-hidden="true" />
                      <span className="font-mono text-xs tracking-widest text-faint">{step.number}</span>
                    </div>
                    <h3 className="mt-8 font-display text-lg font-semibold">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
                    <span className="mt-auto pt-6 font-mono text-[0.65rem] uppercase tracking-wider text-faint">
                      step {step.number} / 04
                    </span>
                  </li>
                );
              })}
            </ol>
          </Container>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* Taxonomy preview                                                    */}
        {/* ------------------------------------------------------------------ */}
        <section className="border-y border-line bg-surface py-20 sm:py-24">
          <Container className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr]">
            <div>
              <SectionHeading
                label="Shared vocabulary"
                title={<>A common language for harm.</>}
                intro="Reports use a shared taxonomy so patterns can be recognised across institutions — while the words you personally choose are always kept in your narrative."
              />
              <Link
                href="/report"
                className="mt-7 inline-flex items-center gap-2 text-sm font-medium text-brand transition-colors hover:text-brand-strong"
              >
                See the full reporting form
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <div className="mt-9 flex items-start gap-3 rounded-md border border-brand/20 bg-brand-soft p-4">
                <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                <p className="text-sm leading-relaxed text-ink">
                  Nothing here is a diagnosis or a legal judgement. It is a way to make your experience legible to the
                  people who may be able to help.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="card p-6">
                <div className="flex items-center gap-2">
                  <Search className="h-4 w-4 text-brand" aria-hidden="true" />
                  <h3 className="font-display text-sm font-semibold">Where it happened</h3>
                </div>
                <ul className="mt-5 space-y-2.5">
                  {PLATFORM_CATEGORIES.slice(0, 6).map((item) => (
                    <li key={item.value} className="flex items-start gap-2.5 text-sm">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                      <span>
                        <span className="text-ink">{item.label}</span>
                        <span className="text-faint"> · {item.detail}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-5 font-mono text-[0.68rem] uppercase tracking-wider text-faint">
                  + more platforms in the form
                </p>
              </div>
              <div className="card p-6">
                <div className="flex items-center gap-2">
                  <Scale className="h-4 w-4 text-brand" aria-hidden="true" />
                  <h3 className="font-display text-sm font-semibold">What happened</h3>
                </div>
                <ul className="mt-5 space-y-2.5">
                  {INCIDENT_CLASSIFICATIONS.slice(0, 6).map((item) => (
                    <li key={item.value} className="flex items-start gap-2.5 text-sm text-ink">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                      <span className="text-pretty">{item.label}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-5 font-mono text-[0.68rem] uppercase tracking-wider text-faint">
                  + every report can choose “something else”
                </p>
              </div>
            </div>
          </Container>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* Agent court                                                         */}
        {/* ------------------------------------------------------------------ */}
        <section id="agent-court" className="scroll-mt-20 py-20 sm:py-24">
          <Container>
            <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <SectionHeading
                label="Agent court"
                title={<>Six perspectives. One supervised record.</>}
                intro="Every submitted report is read by a small court of specialised agents. Their outputs are provisional: they surface questions, patterns and resources — never a verdict about you."
              />
              <Link
                href="/about#governance"
                className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-brand transition-colors hover:text-brand-strong"
              >
                How governance works
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {AGENT_ROLES.map((role, index) => (
                <RoleCard key={role.short} role={role} index={index} />
              ))}
            </div>

            <div className="mt-6 flex flex-col gap-4 rounded-[var(--radius-lg)] border border-brand/20 bg-brand-soft p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                <p className="text-sm leading-relaxed text-ink">
                  <strong className="font-semibold">Human supervision is the final gate.</strong> No agent can reject a
                  report, reveal an identity or change a case outcome on its own.
                </p>
              </div>
              <Link
                href="/about#governance"
                className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-brand"
              >
                Read the principles
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </Container>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* Support banner                                                      */}
        {/* ------------------------------------------------------------------ */}
        <section id="support" className="border-t border-line bg-surface py-14">
          <Container>
            <div className="grid gap-8 rounded-[var(--radius-xl)] border border-line bg-canvas p-8 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="max-w-2xl">
                <SectionLabel>Support first</SectionLabel>
                <h2 className="mt-3 font-display text-2xl font-semibold sm:text-3xl">
                  You do not have to finish a report to ask for help.
                </h2>
                <p className="mt-3 text-pretty text-sm leading-relaxed text-muted">
                  If you are in immediate danger, contact your local emergency services. If you want someone to talk to,
                  a confidential helpline is available in many countries and languages.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href="https://findahelpline.com/"
                    className="inline-flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-strong"
                  >
                    Find a helpline
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <Link
                    href="/report"
                    className="inline-flex items-center gap-2 rounded-md border border-line px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-sunken"
                  >
                    Go to the reporting form
                  </Link>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-md border border-line bg-surface px-4 py-3 lg:flex-col lg:items-start">
                <HeartHandshake className="h-5 w-5 text-brand" aria-hidden="true" />
                <p className="font-mono text-[0.7rem] uppercase leading-relaxed tracking-wider text-faint">
                  confidential ·
                  <br />
                  free · available now
                </p>
              </div>
            </div>
          </Container>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
