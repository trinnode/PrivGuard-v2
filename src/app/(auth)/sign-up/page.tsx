import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { AuthForm } from "@/components/report/auth-form";
import { AuthShell } from "@/components/report/site-chrome";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a PrivGuard account to keep track of reports linked to your identity.",
};

const signUpBullets = [
  "Keep a private space for reports you choose to link.",
  "Ask for concealment when your safety depends on it.",
  "Your account is never required to submit a report.",
] as const;

export default function SignUpPage() {
  return (
    <AuthShell
      eyebrow="Create an account"
      title="A private place to return to."
      intro="An account gives you a way back to reports you choose to link to your identity. It is optional, and it is never attached to an anonymous submission."
      bullets={signUpBullets}
    >
      <h2 className="font-display text-2xl font-medium tracking-[-0.03em] text-ink-strong">Create your account</h2>
      <p className="mt-3 text-sm text-muted">A longer passphrase is better than a short complicated password.</p>

      <AuthForm mode="sign-up" />

      <div className="mt-9 border-t border-line pt-7">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Prefer to stay unnamed?</p>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          You can submit a report with no account and no name. Save the reference code and reporter token you are given.
        </p>
        <Link href="/report" className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-brand transition-colors hover:text-ink-strong">
          Report anonymously
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </AuthShell>
  );
}
