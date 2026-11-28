import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { AuthForm } from "@/components/report/auth-form";
import { AuthShell } from "@/components/report/site-chrome";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your PrivGuard account to review account-linked reports.",
};

const signInBullets = [
  "Review reports you linked to this account.",
  "Keep your private reporter token for anonymous cases.",
  "Nothing you submit is published automatically.",
] as const;

export default function SignInPage() {
  return (
    <AuthShell
      eyebrow="Account access"
      title="Welcome back."
      intro="Sign in to see reports linked to your account. Anonymous reports stay separate — they are recovered with the private token you saved, not with a password."
      bullets={signInBullets}
    >
      <h2 className="font-display text-2xl font-semibold">Sign in</h2>
      <p className="mt-2 text-sm text-muted">Use the email address you registered with.</p>

      <AuthForm mode="sign-in" />

      <div className="mt-8 border-t border-line pt-6">
        <p className="font-mono text-[0.68rem] uppercase tracking-wider text-faint">Reporting without an account</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          You never need an account to document an incident.
        </p>
        <Link href="/report" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand">
          Go straight to the form
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </AuthShell>
  );
}
