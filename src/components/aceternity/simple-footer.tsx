import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Wordmark } from "@/components/darktech";

const GROUPS = [
  {
    title: "Pages",
    links: [
      { label: "Submit a report", href: "/report" },
      { label: "Track a report", href: "/track" },
      { label: "Event stream", href: "/#event-stream" },
      { label: "About", href: "/about" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Find help", href: "/#support" },
      { label: "Resources", href: "/resources" },
      { label: "Privacy settings", href: "/settings/privacy" },
      { label: "Contact", href: "/about" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy model", href: "/about#privacy" },
      { label: "Your choices", href: "/settings/privacy" },
      { label: "Principles", href: "/about#principles" },
      { label: "Source", href: "https://github.com/trinnode/PrivGuard-v2" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Sign up", href: "/sign-up" },
      { label: "Sign in", href: "/sign-in" },
      { label: "Dashboard", href: "/dashboard" },
      { label: "Review queue", href: "/admin/queue" },
    ],
  },
] as const;

/** Four grid footer pattern from Aceternity, in PrivGuard tokens. */
export function SimpleFooterFourGrids() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto w-full max-w-7xl px-6 py-14 md:px-14">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div>
            <Wordmark />
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-muted">
              A private place to record digital harm. Reports stay pseudonymous and people make the final
              decision.
            </p>
            <p className="mt-5 flex items-center gap-2 font-mono text-[12px] text-muted">
              <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
              Federal University of Technology, Minna
            </p>
          </div>

          {GROUPS.map((group) => (
            <div key={group.title}>
              <h2 className="mb-4 font-mono text-[12px] uppercase tracking-[0.12em] text-ink">
                {group.title}
              </h2>
              <ul className="space-y-3">
                {group.links.map((link) => (
                  <li key={link.href + link.label}>
                    <Link href={link.href} className="text-sm text-muted transition-colors hover:text-ink">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 font-mono text-[12px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>2026 PrivGuard. Built for research and student support.</p>
          <p>Every decision is recorded and made by a person.</p>
        </div>
      </div>
    </footer>
  );
}
