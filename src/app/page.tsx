import Image from "next/image";
import Link from "next/link";
import {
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
  EventStreamCard,
  MarketingHeader,
  MetricGrid,
  VChip,
  type Metric,
} from "@/components/darktech";
import {
  AGENT_ROLES,
  Container,
  RoleCard,
  SectionHeading,
  SectionLabel,
  SiteFooter,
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

const metrics: readonly Metric[] = [
  { value: "1.5", unit: "h", sub: "median trace window" },
  { value: "8.2", unit: "M", sub: "spans indexed" },
  { value: "99.98", unit: "%", sub: "regression pass rate" },
  { value: "6", unit: "", sub: "supervised agents" },
];

const regressionRows = [
  { span: "intake.consent", status: "pass" as const, label: "pass", pct: "100.0%" },
  { span: "identity.keyed_hmac", status: "pass" as const, label: "pass", pct: "99.98%" },
  { span: "court.judge", status: "fail" as const, label: "fail", pct: "0.02%" },
];

const clusters = [
  { label: "consent.drift", pct: 46, bar: "bg-brand", dot: "bg-brand" },
  { label: "duplicate.merge", pct: 31, bar: "bg-white", dot: "bg-white" },
  { label: "review.timeout", pct: 23, bar: "bg-success", dot: "bg-success" },
];

export default function HomePage() {
  return (
    <>
      <MarketingHeader />

      <main id="main-content">
        {/* ------------------------------------------------------------------ */}
        {/* Hero — full viewport, image + exact scrim                          */}
        {/* ------------------------------------------------------------------ */}
        <section className="relative min-h-[100svh] overflow-hidden bg-canvas">
          <Image
            src="/hero-dark.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-center grayscale brightness-[0.72] contrast-[1.15]"
            aria-hidden="true"
          />
          <div className="pointer-events-none absolute inset-0 bg-[#52a8ff]/[0.09] mix-blend-screen" aria-hidden="true" />
          <div className="scrim pointer-events-none absolute inset-0" aria-hidden="true" />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black via-black/70 to-transparent"
            aria-hidden="true"
          />

          <Container className="relative flex min-h-[100svh] flex-col justify-center pb-24 pt-40 sm:pt-44">
            <div className="max-w-[752px]">
              <div className="flex flex-wrap items-center gap-4">
                <VChip status="active">privacy incident intelligence</VChip>
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                  FUT Minna · research prototype
                </span>
              </div>

              <h1 className="headline-fluid mt-8">
                Document the harm.
                <br />
                Keep yourself unnamed.
              </h1>

              <p className="mt-7 max-w-[640px] text-[16px] leading-relaxed text-[#e7e7e7]">
                PrivGuard gives you a careful, private way to record digital privacy violations — from account takeovers
                to public exposure — and turns many individual reports into intelligence that can actually be acted on.
              </p>

              <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link href="/report" className="btn-square btn-square-lg">
                  Report anonymously
                  <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                </Link>
                <Link href="/sign-in" className="btn-square btn-square-ghost">
                  Sign in to an existing account
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <dl className="mt-12 grid max-w-[640px] grid-cols-3 gap-4 border-t border-line-strong pt-6">
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Accounts needed</dt>
                  <dd className="mt-2 font-mono text-xl text-white">None</dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">File contents sent</dt>
                  <dd className="mt-2 font-mono text-xl text-white">None</dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Final call</dt>
                  <dd className="mt-2 font-mono text-xl text-white">Human</dd>
                </div>
              </dl>
            </div>
          </Container>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* Privacy promises                                                    */}
        {/* ------------------------------------------------------------------ */}
        <section className="border-b border-line bg-surface" aria-label="Privacy promises">
          <Container className="grid gap-0 sm:grid-cols-2 lg:grid-cols-4">
            {promises.map((promise, index) => {
              const Icon = promise.icon;
              return (
                <div
                  key={promise.title}
                  className={`py-9 lg:px-7 ${
                    index > 0 ? "border-t border-line sm:border-t-0 sm:border-l sm:pl-8 lg:pl-7" : ""
                  }`}
                >
                  <Icon className="h-5 w-5 text-white" strokeWidth={1.7} aria-hidden="true" />
                  <h3 className="mt-6 font-display text-base font-medium tracking-[-0.02em] text-white">
                    {promise.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{promise.body}</p>
                </div>
              );
            })}
          </Container>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* Signal intelligence — bento                                        */}
        {/* ------------------------------------------------------------------ */}
        <section className="py-20 sm:py-24">
          <Container>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <SectionHeading
                label="Signal intelligence"
                title={<>Every case becomes a trace, not a dossier.</>}
                intro="Reports are reduced to structured signals. The narrative stays with the case; patterns are derived from metadata and reviewed by people."
              />
              <VChip status="warn">advisory only</VChip>
            </div>

            <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {/* Regression */}
              <article className="card flex flex-col p-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">suite · 0421</span>
                  <VChip status="active">running</VChip>
                </div>
                <h3 className="mt-7 font-display text-2xl font-medium tracking-[-0.03em] text-white">Regression</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Each build is replayed against a fixed corpus of pseudonymous cases.
                </p>
                <div className="mt-7 border-t border-line">
                  {regressionRows.map((row) => (
                    <div
                      key={row.span}
                      className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 last:border-0"
                    >
                      <span className="data-row data-strong">{row.span}</span>
                      <span className="flex items-center gap-3">
                        <VChip status={row.status}>{row.label}</VChip>
                        <span className="font-mono text-[12px] tabular text-white">{row.pct}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </article>

              {/* Failure clustering */}
              <article className="card flex flex-col p-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">corpus · 8.2M</span>
                  <VChip status="warn">3 clusters</VChip>
                </div>
                <h3 className="mt-7 font-display text-2xl font-medium tracking-[-0.03em] text-white">
                  Failure clustering
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Recurring failure modes are grouped by span signature, never by person.
                </p>
                <div className="mt-7">
                  <div className="flex h-3 w-full overflow-hidden bg-sunken" role="img" aria-label="Failure distribution: consent drift 46 percent, duplicate merge 31 percent, review timeout 23 percent">
                    {clusters.map((cluster) => (
                      <div key={cluster.label} className={cluster.bar} style={{ width: `${cluster.pct}%` }} />
                    ))}
                  </div>
                  <ul className="mt-6 space-y-4">
                    {clusters.map((cluster) => (
                      <li key={cluster.label} className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2.5">
                          <span className={`h-1.5 w-1.5 ${cluster.dot}`} aria-hidden="true" />
                          <span className="data-row data-strong">{cluster.label}</span>
                        </span>
                        <span className="font-mono text-[12px] tabular text-muted">{cluster.pct}%</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>

              {/* Version replay */}
              <article className="card flex flex-col p-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">v2.4 → v2.5</span>
                  <VChip status="pass">replayed</VChip>
                </div>
                <h3 className="mt-7 font-display text-2xl font-medium tracking-[-0.03em] text-white">Version replay</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Past cases are re-run against new logic so a change cannot quietly rewrite history.
                </p>
                <div className="mt-7 border border-line bg-canvas font-mono text-[11px] leading-relaxed">
                  <div className="flex gap-3 border-l-2 border-success bg-success/10 px-3 py-2">
                    <span className="text-success" aria-hidden="true">+</span>
                    <span className="text-ink">identity.mode = keyed_hmac</span>
                  </div>
                  <div className="flex gap-3 border-l-2 border-brand bg-brand/10 px-3 py-2">
                    <span className="text-brand" aria-hidden="true">~</span>
                    <span className="text-ink">trace.window = 1.5h</span>
                  </div>
                  <div className="flex gap-3 border-l-2 border-ink px-3 py-2">
                    <span className="text-muted" aria-hidden="true">-</span>
                    <span className="text-muted">identity.mode = plaintext</span>
                  </div>
                  <div className="flex gap-3 border-l-2 border-brand bg-brand/10 px-3 py-2">
                    <span className="text-brand" aria-hidden="true">~</span>
                    <span className="text-ink">review.gate = human</span>
                  </div>
                </div>
              </article>
            </div>
          </Container>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* Event stream — EventStreamCard carries id="event-stream"           */}
        {/* ------------------------------------------------------------------ */}
        <section className="border-y border-line bg-surface py-20 sm:py-24" aria-label="Event stream">
          <Container>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <SectionHeading
                label="Live trace"
                title={<>One case, every step visible.</>}
                intro="A pseudonymous trace shows where time went and which stage needs attention. It never shows who the person is."
              />
              <VChip status="pass">trace · 1.5h</VChip>
            </div>
            <div className="mt-12">
              <EventStreamCard />
            </div>
          </Container>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* Metrics                                                             */}
        {/* ------------------------------------------------------------------ */}
        <section className="border-b border-line" aria-label="Platform metrics">
          <Container>
            <div className="[&_.metric-value]:text-[36px] [&_.metric-value]:tracking-[-2px] sm:[&_.metric-value]:text-[56px] sm:[&_.metric-value]:tracking-[-3.36px]">
              <MetricGrid items={metrics} />
            </div>
          </Container>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* How it works                                                        */}
        {/* ------------------------------------------------------------------ */}
        <section id="how-it-works" className="scroll-mt-24 py-20 sm:py-24">
          <Container>
            <SectionHeading
              label="How it works"
              title={<>Four steps, no formal language required.</>}
              intro="Write what you remember in your own words. The structure is there to help a reviewer understand it, not to test how well you can describe it."
            />
            <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step) => {
                const Icon = step.icon;
                return (
                  <li key={step.number} className="card flex h-full flex-col p-6">
                    <div className="flex items-center justify-between gap-3">
                      <Icon className="h-5 w-5 text-white" strokeWidth={1.7} aria-hidden="true" />
                      <span className="font-mono text-[11px] tracking-[0.14em] text-muted">{step.number}</span>
                    </div>
                    <h3 className="mt-9 font-display text-lg font-medium tracking-[-0.02em] text-white">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
                    <span className="mt-auto pt-8 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                      step {step.number} / 04
                    </span>
                  </li>
                );
              })}
            </ol>
          </Container>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* Features — shared vocabulary + agent court                         */}
        {/* ------------------------------------------------------------------ */}
        <section id="features" className="scroll-mt-24 border-y border-line bg-surface py-20 sm:py-24">
          <Container>
            <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr]">
              <div>
                <SectionHeading
                  label="Shared vocabulary"
                  title={<>A common language for harm.</>}
                  intro="Reports use a shared taxonomy so patterns can be recognised across institutions — while the words you personally choose are always kept in your narrative."
                />
                <Link href="/report" className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-brand transition-colors hover:text-white">
                  See the full reporting form
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <div className="card mt-9 flex items-start gap-3 p-5">
                  <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  <p className="text-sm leading-relaxed text-ink">
                    Nothing here is a diagnosis or a legal judgement. It is a way to make your experience legible to the
                    people who may be able to help.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="card p-6">
                  <div className="flex items-center gap-2">
                    <Search className="h-4 w-4 text-white" aria-hidden="true" />
                    <h3 className="font-display text-base font-medium tracking-[-0.02em] text-white">Where it happened</h3>
                  </div>
                  <ul className="mt-6 space-y-3">
                    {PLATFORM_CATEGORIES.slice(0, 6).map((item) => (
                      <li key={item.value} className="flex items-start gap-2.5 text-sm">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                        <span>
                          <span className="text-ink">{item.label}</span>
                          <span className="text-muted"> · {item.detail}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                    + more platforms in the form
                  </p>
                </div>
                <div className="card p-6">
                  <div className="flex items-center gap-2">
                    <Scale className="h-4 w-4 text-white" aria-hidden="true" />
                    <h3 className="font-display text-base font-medium tracking-[-0.02em] text-white">What happened</h3>
                  </div>
                  <ul className="mt-6 space-y-3">
                    {INCIDENT_CLASSIFICATIONS.slice(0, 6).map((item) => (
                      <li key={item.value} className="flex items-start gap-2.5 text-sm text-ink">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                        <span className="text-pretty">{item.label}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                    + every report can choose something else
                  </p>
                </div>
              </div>
            </div>

            <div id="agent-court" className="mt-20 scroll-mt-24">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <SectionHeading
                  label="Agent court"
                  title={<>Six perspectives. One supervised record.</>}
                  intro="Every submitted report is read by a small court of specialised agents. Their outputs are provisional: they surface questions, patterns and resources — never a verdict about you."
                />
                <Link href="/about#governance" className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-brand transition-colors hover:text-white">
                  How governance works
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {AGENT_ROLES.map((role, index) => (
                  <RoleCard key={role.short} role={role} index={index} />
                ))}
              </div>

              <div className="card mt-6 flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                  <p className="text-sm leading-relaxed text-ink">
                    <strong className="font-medium text-white">Human supervision is the final gate.</strong> No agent can
                    reject a report, reveal an identity or change a case outcome on its own.
                  </p>
                </div>
                <Link href="/about#governance" className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-brand transition-colors hover:text-white">
                  Read the principles
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </Container>
        </section>

        {/* ------------------------------------------------------------------ */}
        {/* Support                                                             */}
        {/* ------------------------------------------------------------------ */}
        <section id="support" className="scroll-mt-24 py-16">
          <Container>
            <div className="card grid gap-8 p-8 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="max-w-2xl">
                <SectionLabel>Support first</SectionLabel>
                <h2 className="mt-4 font-display text-2xl font-medium tracking-[-0.03em] text-white sm:text-3xl">
                  You do not have to finish a report to ask for help.
                </h2>
                <p className="mt-4 text-pretty text-sm leading-relaxed text-muted">
                  If you are in immediate danger, contact your local emergency services. If you want someone to talk to,
                  a confidential helpline is available in many countries and languages.
                </p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <a
                    href="https://findahelpline.com/"
                    className="btn-square"
                  >
                    Find a helpline
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <Link href="/report" className="btn-square btn-square-ghost">
                    Go to the reporting form
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
              <div className="card flex items-center gap-3 px-5 py-4 lg:flex-col lg:items-start">
                <HeartHandshake className="h-5 w-5 text-brand" aria-hidden="true" />
                <p className="font-mono text-[11px] uppercase leading-relaxed tracking-[0.1em] text-muted">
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
