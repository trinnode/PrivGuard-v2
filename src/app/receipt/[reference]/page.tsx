import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, CircleAlert, ExternalLink, HeartHandshake, KeyRound, ShieldCheck } from "lucide-react";
import { MarketingHeader, VChip } from "@/components/darktech";
import { CopyButton } from "@/components/report/copy-button";
import { Container, SectionLabel, SiteFooter } from "@/components/report/site-chrome";
import { getReporterToken, resolveReporter } from "@/lib/identity";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Report receipt",
  description: "Save your PrivGuard reference code and private reporter token.",
};

const nextSteps = [
  {
    title: "Save this code somewhere safe",
    body: "Keep it offline if possible. It is how you will refer to this report later.",
  },
  {
    title: "Keep your private reporter token",
    body: "Copy it from this page if it is shown. For anonymous reports it is the only proof that the case is yours; there is no email recovery.",
  },
  {
    title: "Expect human review",
    body: "A trained reviewer reads the report and records a decision. Nothing is published automatically.",
  },
  {
    title: "Get support if you need it",
    body: "You do not have to wait for a case outcome to speak to someone confidentially.",
  },
] as const;

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default async function ReceiptPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const code = safeDecode(reference);

  // The token is shown only to the browser or account that actually owns the
  // report. Knowing a reference code alone never reveals a recovery token.
  const { identity, user } = await resolveReporter();
  const rawToken = await getReporterToken();
  const incident = await prisma.incident.findUnique({
    where: { referenceCode: code },
    select: { reporterId: true, accountOwnerId: true },
  });
  const owns =
    !!incident &&
    ((!!identity && incident.reporterId === identity.id) ||
      (!!user && incident.accountOwnerId === user.id));
  const reporterToken = owns ? rawToken : null;

  return (
    <>
      <MarketingHeader />

      <main id="main-content" className="pb-20 pt-36 sm:pt-40">
        <Container className="max-w-3xl">
          <div className="card-raised p-7 sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <span className="grid h-11 w-11 place-items-center border border-line bg-canvas">
                <ShieldCheck className="h-5 w-5 text-ink-strong" aria-hidden="true" />
              </span>
              <VChip status="pass">receipt</VChip>
            </div>

            <div className="mt-9">
              <SectionLabel>Receipt</SectionLabel>
              <h1 className="headline-fluid mt-5">
                Keep this code somewhere safe.
              </h1>
              <p className="mt-6 max-w-[640px] text-[16px] leading-relaxed text-muted">
                This page repeats the reference you were given when the report was submitted. It is not a lookup service
                and does not by itself verify a case.
              </p>
            </div>

            <div className="card mt-9 p-6 text-center sm:p-8">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">Reference code</p>
              <p className="mt-4 break-all font-mono text-3xl font-medium tracking-tight text-ink-strong sm:text-4xl">
                {code}
              </p>
              <div className="mt-7 flex justify-center">
                <CopyButton value={code} label="Copy reference code" />
              </div>
            </div>

            <div className="mt-7 flex items-start gap-3 border border-ink/25 bg-warning-soft p-5">
              <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-ink" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-medium tracking-[-0.02em] text-ink-strong">
                  Anonymous reports cannot be retrieved without your private reporter token.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  The reference code identifies the case. The private reporter token proves it is yours. We cannot send
                  either to you: there is no email address on an anonymous report. If you lose both, the report cannot
                  be recovered.
                </p>
              </div>
            </div>

            {reporterToken ? (
              <div className="card mt-6 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-brand">
                    Your private reporter token
                  </p>
                  <VChip status="warn">private</VChip>
                </div>
                <p className="mt-4 break-all font-mono text-sm text-ink-strong">{reporterToken}</p>
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  Shown only because this browser owns the report. Keep it private; anyone holding it can access your
                  reports.
                </p>
                <div className="mt-5">
                  <CopyButton value={reporterToken} label="Copy reporter token" />
                </div>
              </div>
            ) : null}

            <div className="mt-10 border-t border-line pt-8">
              <h2 className="font-display text-base font-medium tracking-[-0.02em] text-ink-strong">What to do next</h2>
              <ol className="mt-6 space-y-5">
                {nextSteps.map((step, index) => (
                  <li key={step.title} className="flex gap-4">
                    <span className="grid h-7 w-7 shrink-0 place-items-center border border-line bg-canvas font-mono text-[11px] text-brand">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-ink">{step.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-10 grid gap-3 sm:grid-cols-2">
              <Link href="/track" className="btn-square btn-square-ghost">
                Track a report
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/sign-in" className="btn-square btn-square-ghost">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Sign in for account-linked reports
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <section className="card mt-6 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-medium tracking-[-0.02em] text-ink-strong">
                  If you need support now
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Confidential help exists. You can reach out before, during or after this process.
                </p>
              </div>
            </div>
            <a href="https://findahelpline.com/" className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-brand transition-colors hover:text-ink-strong">
              Find a helpline
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </section>
        </Container>
      </main>

      <SiteFooter />
    </>
  );
}
