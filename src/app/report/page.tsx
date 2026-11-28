import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, CircleHelp, Clock3, EyeOff, HeartHandshake, LockKeyhole, ShieldCheck } from "lucide-react";
import { MarketingHeader, VChip } from "@/components/darktech";
import { ReportWizard } from "@/components/report/report-wizard";
import { Container, SectionLabel, SiteFooter } from "@/components/report/site-chrome";

export const metadata: Metadata = {
  title: "Submit a report",
  description: "Document a digital privacy incident privately, with anonymous reporting and no file uploads.",
};

const expectations = [
  {
    icon: Clock3,
    title: "Around ten minutes",
    body: "Three short sections. You can write as much or as little as you need.",
  },
  {
    icon: EyeOff,
    title: "No account needed",
    body: "Choose anonymity and no name or email is attached to the case.",
  },
  {
    icon: LockKeyhole,
    title: "No file contents",
    body: "Only the name, type and size of evidence is recorded from your device.",
  },
  {
    icon: ShieldCheck,
    title: "A private reference",
    body: "Save the code you receive. It is the key to your report.",
  },
] as const;

export default function ReportPage() {
  return (
    <>
      <MarketingHeader />

      <main id="main-content" className="pb-20 pt-36 sm:pt-40">
        <Container>
          <div className="max-w-[752px]">
            <SectionLabel>Confidential intake</SectionLabel>
            <h1 className="headline-fluid mt-6">
              Record what happened, in your own words.
            </h1>
            <p className="mt-6 max-w-[640px] text-[16px] leading-relaxed text-muted">
              This form is designed for people who may be worried about being identified. Take your time. There is no
              requirement to be complete, and nothing here is published automatically.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <VChip status="active">
                <LockKeyhole className="h-3 w-3" aria-hidden="true" />
                private by default
              </VChip>
              <VChip status="warn">advisory only</VChip>
            </div>
          </div>

          <div className="mt-12 grid items-start gap-8 lg:grid-cols-[1fr_19rem]">
            <ReportWizard />

            <aside className="space-y-5 lg:sticky lg:top-24">
              <section className="card p-6">
                <h2 className="font-display text-base font-medium tracking-[-0.02em] text-ink-strong">What to expect</h2>
                <ul className="mt-6 space-y-5">
                  {expectations.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.title} className="flex gap-3">
                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ink-strong" strokeWidth={1.7} aria-hidden="true" />
                        <div>
                          <p className="text-sm font-medium text-ink">{item.title}</p>
                          <p className="mt-1 text-xs leading-relaxed text-muted">{item.body}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section className="card p-6">
                <div className="flex items-start gap-3">
                  <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  <div>
                    <h2 className="font-display text-sm font-medium tracking-[-0.02em] text-ink-strong">
                      Already have an account?
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-muted">
                      Accounts are optional. Sign in only if you want a private place for reports you choose to link to
                      your identity.
                    </p>
                    <Link href="/sign-in" className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-brand transition-colors hover:text-ink-strong">
                      Sign in instead
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </section>

              <section className="card p-6">
                <div className="flex items-start gap-3">
                  <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  <div>
                    <h2 className="font-display text-sm font-medium tracking-[-0.02em] text-ink-strong">
                      Need someone to talk to?
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-muted">
                      If this is urgent, contact emergency services. Confidential helplines are available in many
                      languages.
                    </p>
                    <Link href="/#support" className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-brand transition-colors hover:text-ink-strong">
                      See support options
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </section>

              <p className="px-1 font-mono text-[11px] uppercase leading-relaxed tracking-[0.08em] text-muted">
                You can close this page at any time. Nothing is saved until you submit.
              </p>
            </aside>
          </div>
        </Container>
      </main>

      <SiteFooter />
    </>
  );
}
