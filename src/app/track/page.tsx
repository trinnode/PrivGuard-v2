import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, KeyRound, MailX, ShieldCheck } from "lucide-react";
import { MarketingHeader, VChip } from "@/components/darktech";
import { TrackLookup } from "@/components/report/track-lookup";
import { Container, SectionLabel, SiteFooter } from "@/components/report/site-chrome";

export const metadata: Metadata = {
  title: "Track a report",
  description: "Understand how reference codes and private reporter tokens work in PrivGuard.",
};

const notes = [
  {
    icon: MailX,
    title: "We never email codes",
    body: "An anonymous report has no email address attached. Sending a code anywhere would create a new way to identify you, so we do not do it.",
  },
  {
    icon: KeyRound,
    title: "The code is not the key",
    body: "A reference code identifies a case. Your private reporter token proves you own it. Keep both, separately if you prefer.",
  },
  {
    icon: ShieldCheck,
    title: "Account-linked cases",
    body: "If you chose to link a report to your account, signing in is the correct way to find it again.",
  },
] as const;

export default function TrackPage() {
  return (
    <>
      <MarketingHeader />

      <main id="main-content" className="pb-20 pt-36 sm:pt-40">
        <Container>
          <div className="max-w-[752px]">
            <SectionLabel>Track a report</SectionLabel>
            <h1 className="headline-fluid mt-6">
              Your code stays with you.
            </h1>
            <p className="mt-6 max-w-[640px] text-[16px] leading-relaxed text-muted">
              PrivGuard does not send reference codes by email, SMS or push notification. This page explains what you
              saved when you submitted and how to find an account-linked report.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <VChip status="warn">no email codes</VChip>
              <VChip status="active">private</VChip>
            </div>
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_19rem]">
            <div>
              <TrackLookup />
              <div className="card mt-5 p-6">
                <h2 className="font-display text-base font-medium tracking-[-0.02em] text-ink-strong">
                  If you reported anonymously
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Anonymous cases are intentionally difficult to look up. That is a privacy feature: someone who learns
                  your reference code should not automatically gain access to what you wrote. Your private reporter
                  token, held only by you, is what makes the difference.
                </p>
                <Link href="/report" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-brand transition-colors hover:text-ink-strong">
                  Start a new report instead
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <aside className="space-y-5">
              {notes.map((note) => {
                const Icon = note.icon;
                return (
                  <section key={note.title} className="card p-6">
                    <Icon className="h-4 w-4 text-ink-strong" strokeWidth={1.7} aria-hidden="true" />
                    <h2 className="mt-6 font-display text-sm font-medium tracking-[-0.02em] text-ink-strong">
                      {note.title}
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-muted">{note.body}</p>
                  </section>
                );
              })}
              <Link
                href="/sign-in"
                className="btn-square btn-square-ghost w-full justify-between"
              >
                Sign in to your account
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </aside>
          </div>
        </Container>
      </main>

      <SiteFooter />
    </>
  );
}
