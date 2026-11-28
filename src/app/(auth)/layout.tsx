import Link from "next/link";
import { ArrowLeft, ArrowRight, LockKeyhole } from "lucide-react";
import { Container, Wordmark } from "@/components/report/site-chrome";

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="border-b border-line">
        <Container className="flex h-16 items-center justify-between gap-4">
          <Wordmark />
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-ink">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
        </Container>
      </header>

      <main id="main-content" className="flex flex-1 items-center py-12 sm:py-16">{children}</main>

      <footer className="border-t border-line">
        <Container className="flex flex-col gap-2 py-5 text-xs text-faint sm:flex-row sm:items-center sm:justify-between">
          <p className="inline-flex items-center gap-2">
            <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
            Accounts are optional. You can always report anonymously.
          </p>
          <Link href="/report" className="inline-flex items-center gap-1.5 text-brand transition-colors hover:text-brand-strong">
            Report without an account
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </Container>
      </footer>
    </div>
  );
}
