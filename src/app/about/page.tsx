import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  EyeOff,
  Fingerprint,
  GraduationCap,
  HeartHandshake,
  LockKeyhole,
  Scale,
  ShieldCheck,
  Users,
} from "lucide-react";
import { MarketingHeader, VChip } from "@/components/darktech";
import { Container, SectionHeading, SectionLabel, SiteFooter } from "@/components/report/site-chrome";

export const metadata: Metadata = {
  title: "About",
  description: "Why PrivGuard exists, how privacy is protected, and how review decisions are recorded.",
};

const principles = [
  {
    icon: ShieldCheck,
    title: "Do no further harm",
    body: "A reporting tool must never become another place where someone is exposed. We default to the least identifying version of every record.",
  },
  {
    icon: Users,
    title: "The reporter stays the authority",
    body: "You decide what to share, whether to stay anonymous and whether to ask for concealment. Nothing is published from a report without a human decision.",
  },
  {
    icon: Scale,
    title: "People decide",
    body: "A trained reviewer makes the final judgement. Automated checks only flag possible duplicates or missing detail.",
  },
  {
    icon: HeartHandshake,
    title: "Care is part of the design",
    body: "Distress signals, plain language and support signposting are built into the form, not added as an afterthought.",
  },
] as const;

const privacyPoints = [
  {
    icon: EyeOff,
    title: "Anonymous by default path",
    body: "You can submit without signing in. The report is bound to a private reporter token that only you hold. There is no email address to find you by.",
  },
  {
    icon: LockKeyhole,
    title: "Evidence metadata only",
    body: "The form records a file's name, type and size so reviewers know what exists. It does not transfer the file contents from your device.",
  },
  {
    icon: Fingerprint,
    title: "Pseudonymous identity layer",
    body: "Identifying details are separated from report content behind a cryptographic layer, so analysis can run without carrying your name.",
  },
  {
    icon: Building2,
    title: "Bounded, audited access",
    body: "Access is role based and logged. Every view and change leaves an audit entry that a moderator can examine.",
  },
] as const;

export default function AboutPage() {
  return (
    <>
      <MarketingHeader />

      <main id="main-content">
        {/* Mission */}
        <section className="relative overflow-hidden border-b border-line">
          <div className="dot-grid pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
          <Container className="relative pb-20 pt-40 sm:pb-24 sm:pt-44">
            <div className="max-w-[900px]">
              <SectionLabel>About PrivGuard</SectionLabel>
              <h1 className="headline-fluid mt-7">
                A research project about making digital harm visible — safely.
              </h1>
              <p className="mt-7 max-w-[760px] text-[16px] leading-relaxed text-muted">
                PrivGuard is a privacy-preserving incident intelligence platform. It helps people document violations of
                their digital privacy and helps institutions understand patterns they would otherwise never see.
              </p>
              <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link href="/report" className="btn-square btn-square-lg">
                  Make a report
                  <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                </Link>
                <Link href="#governance" className="btn-square btn-square-ghost">
                  See how decisions are made
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </Container>
        </section>

        {/* Context */}
        <section className="py-20 sm:py-24">
          <Container>
            <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
              <div className="card-raised p-8 sm:p-10">
                <GraduationCap className="h-7 w-7 text-ink-strong" strokeWidth={1.6} aria-hidden="true" />
                <p className="mt-10 font-display text-2xl font-medium leading-snug tracking-[-0.03em] text-ink-strong">
                  Built in the context of a Nigerian university community.
                </p>
                <p className="mt-5 text-sm leading-relaxed text-muted">
                  PrivGuard is being developed at the Federal University of Technology, Minna. The problems it addresses
                  are everyday ones for students and staff: accounts taken over, private messages circulated, identities
                  exposed, and harassment that follows someone from one platform to another.
                </p>
                <p className="mt-4 text-sm leading-relaxed text-muted">
                  It is a research prototype. It is designed to be honest about what it can and cannot do, and to be
                  evaluated by the people whose experiences it records.
                </p>
                <p className="mt-8 border-t border-line pt-6 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                  status · research prototype
                </p>
              </div>
              <div>
                <SectionHeading
                  label="Why this exists"
                  title={<>An incident is not just one person&apos;s problem.</>}
                  intro="A single report can be dismissed as an isolated event. Many reports, described consistently and handled carefully, can reveal a pattern that institutions and support services can act on."
                />
                <div className="mt-10 grid gap-4 sm:grid-cols-2">
                  <div className="card p-6">
                    <p className="font-mono text-3xl text-ink-strong">01</p>
                    <h3 className="mt-6 font-display text-base font-medium tracking-[-0.02em] text-ink-strong">Record it</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      Give someone a safe, structured place to write down what happened.
                    </p>
                  </div>
                  <div className="card p-6">
                    <p className="font-mono text-3xl text-ink-strong">02</p>
                    <h3 className="mt-6 font-display text-base font-medium tracking-[-0.02em] text-ink-strong">Connect it</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      Compare incidents without exposing the people behind them.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </Container>
        </section>

        {/* Principles */}
        <section id="principles" className="scroll-mt-24 border-y border-line bg-surface py-20 sm:py-24">
          <Container>
            <SectionHeading
              label="Principles"
              title={<>Four commitments we design against.</>}
              intro="These are constraints on the system, not aspirations. When a feature conflicts with one of them, the feature changes."
            />
            <div className="mt-12 grid gap-4 sm:grid-cols-2">
              {principles.map((principle) => {
                const Icon = principle.icon;
                return (
                  <article key={principle.title} className="card flex gap-6 p-7">
                    <span className="grid h-10 w-10 shrink-0 place-items-center border border-line bg-canvas">
                      <Icon className="h-5 w-5 text-ink-strong" strokeWidth={1.7} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-display text-base font-medium tracking-[-0.02em] text-ink-strong">
                        {principle.title}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-muted">{principle.body}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </Container>
        </section>

        {/* Privacy model */}
        <section id="privacy" className="scroll-mt-24 py-20 sm:py-24">
          <Container>
            <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr]">
              <div>
                <SectionHeading
                  label="Privacy model"
                  title={<>Separated by design.</>}
                  intro="Privacy is not a setting you have to remember to turn on. It comes from how the data is structured before anyone looks at it."
                />
                <div className="card mt-10 p-6">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">A useful distinction</p>
                  <p className="mt-4 text-sm leading-relaxed text-muted">
                    A <strong className="font-medium text-ink-strong">reference code</strong> helps a reviewer find a case. A{" "}
                    <strong className="font-medium text-ink-strong">private reporter token</strong> proves that the case is
                    yours. They are not the same thing, and neither is an email address.
                  </p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {privacyPoints.map((point) => {
                  const Icon = point.icon;
                  return (
                    <article key={point.title} className="card p-7">
                      <Icon className="h-5 w-5 text-ink-strong" strokeWidth={1.7} aria-hidden="true" />
                      <h3 className="mt-8 font-display text-base font-medium tracking-[-0.02em] text-ink-strong">
                        {point.title}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-muted">{point.body}</p>
                    </article>
                  );
                })}
              </div>
            </div>
          </Container>
        </section>

        {/* Governance */}
        <section id="governance" className="scroll-mt-24 border-t border-line bg-surface py-20 sm:py-24">
          <Container>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <SectionHeading
                label="Review governance"
                title={<>Clear rules, recorded decisions.</>}
                intro="Every report follows the same review path. A moderator checks the record, records a decision and leaves a note. Nothing changes without that recorded decision."
              />
              <VChip status="pass">people decide</VChip>
            </div>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              <div className="card p-6">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Rule 01</p>
                <p className="mt-4 text-sm leading-relaxed text-ink">
                  A duplicate flag raises a question. It never rejects a report by itself.
                </p>
              </div>
              <div className="card p-6">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Rule 02</p>
                <p className="mt-4 text-sm leading-relaxed text-ink">
                  Every status change, concealment decision and note is recorded in the case history.
                </p>
              </div>
              <div className="card p-6">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Rule 03</p>
                <p className="mt-4 text-sm leading-relaxed text-ink">
                  A person can ask for concealment. A person decides whether it is granted.
                </p>
              </div>
            </div>
          </Container>
        </section>

        {/* Closing */}
        <section className="py-16">
          <Container>
            <div className="card flex flex-col gap-7 p-8 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-xl font-medium tracking-[-0.03em] text-ink-strong">
                    Need support rather than a form?
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    Confidential help is available. You can also report later — nothing here expires.
                  </p>
                </div>
              </div>
              <a href="https://findahelpline.com/" className="btn-square shrink-0">
                Find a helpline
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </Container>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
