"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Menu, Monitor, Moon, ShieldCheck, Sun, X } from "lucide-react";

/* -------------------------------------------------------------------------- */
/* Brand                                                                      */
/* -------------------------------------------------------------------------- */

export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-grid shrink-0 place-items-center bg-canvas ring-1 ring-[var(--line)] ${className}`}
    >
      <ShieldCheck className="h-[62%] w-[62%] text-ink-strong" strokeWidth={1.7} />
      <span className="absolute bottom-0 right-0 h-[6px] w-[6px] bg-[#52a8ff]" />
    </span>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-3 ${className}`} aria-label="PrivGuard home">
      <BrandMark />
      <span className="whitespace-nowrap font-sans text-[20px] font-medium tracking-[-0.02em] text-ink-strong">PrivGuard</span>
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/* Theme control                                                              */
/* -------------------------------------------------------------------------- */

type ThemePreference = "system" | "light" | "dark";

const THEME_ICONS = { system: Monitor, light: Sun, dark: Moon } as const;
const THEME_LABELS = {
  system: "System theme",
  light: "Light theme",
  dark: "Dark theme",
} as const;

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [preference, setPreference] = useState<ThemePreference>("system");

  useEffect(() => {
    const stored = window.localStorage.getItem("pg-theme");
    if (stored === "light" || stored === "dark") setPreference(stored);
  }, []);

  function cycle() {
    const next: ThemePreference =
      preference === "system" ? "light" : preference === "light" ? "dark" : "system";
    setPreference(next);
    window.localStorage.setItem("pg-theme", next);
    const dark =
      next === "dark" ||
      (next === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.classList.toggle("light", !dark);
  }

  const Icon = THEME_ICONS[preference];

  return (
    <button
      type="button"
      onClick={cycle}
      aria-label={`${THEME_LABELS[preference]}. Click for the next option`}
      title={THEME_LABELS[preference]}
      className={`grid h-10 w-10 cursor-pointer place-items-center text-ink transition-colors hover:bg-sunken ${className}`}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Header — absolute, mobile menu goes full screen                            */
/* -------------------------------------------------------------------------- */

const DEFAULT_NAV = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Event stream", href: "/#event-stream" },
  { label: "Features", href: "/#features" },
  { label: "About", href: "/about" },
];

export function MarketingHeader({
  nav = DEFAULT_NAV,
  ctaLabel = "Book a demo",
  ctaHref = "/report",
}: {
  nav?: { label: string; href: string }[];
  ctaLabel?: string;
  ctaHref?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="hero-dark absolute left-0 right-0 top-[38px] z-50 px-6 md:px-14">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-6">
          <Wordmark />

          <nav aria-label="Main navigation" className="hidden items-center gap-9 md:flex">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-[16px] text-ink-strong/90 transition-colors hover:text-ink-strong"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link href={ctaHref} className="btn-square hidden md:inline-flex">
              {ctaLabel}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open navigation menu"
              className="grid h-10 w-10 cursor-pointer place-items-center bg-canvas text-ink-strong ring-1 ring-[var(--line)] md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {open ? (
        <div className="fixed inset-0 z-100 flex flex-col bg-canvas md:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="flex items-center justify-between px-6 py-8">
            <Wordmark />
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close navigation menu"
              className="grid h-10 w-10 cursor-pointer place-items-center text-ink-strong ring-1 ring-[var(--line)]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label="Mobile navigation" className="flex flex-1 flex-col justify-center gap-2 px-8">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="border-b border-[var(--line)] py-4 font-display text-3xl font-medium tracking-[-0.04em] text-ink-strong"
              >
                {item.label}
              </Link>
            ))}
            <Link href={ctaHref} onClick={() => setOpen(false)} className="btn-square btn-square-lg mt-8 w-full">
              {ctaLabel}
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      ) : null}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Status chip                                                                 */
/* -------------------------------------------------------------------------- */

export type ChipStatus = "pass" | "warn" | "fail" | "active" | "neutral";

export function VChip({ status = "neutral", children }: { status?: ChipStatus; children: React.ReactNode }) {
  return (
    <span className={`v-chip v-chip--${status}`}>
      <span className="chip-dot" aria-hidden="true" />
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Timeline bar                                                                */
/* -------------------------------------------------------------------------- */

export function TimelineBar({
  start,
  duration,
  active = false,
}: {
  start: number;
  duration: number;
  active?: boolean;
}) {
  return (
    <div className="timeline-track" role="img" aria-label={`starts at ${start} percent, lasts ${duration} percent`}>
      <div
        className={`timeline-fill${active ? " timeline-fill--active" : ""}`}
        style={{ left: `${start}%`, width: `${Math.max(duration, 1)}%` }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Event stream table                                                          */
/* -------------------------------------------------------------------------- */

const EVENTS = [
  { id: "EVT-8842", span: "intake.validate", start: 2, duration: 8, status: "pass" as const },
  { id: "EVT-8843", span: "identity.resolve", start: 11, duration: 14, status: "pass" as const },
  { id: "EVT-8844", span: "fingerprint.keyed_hmac", start: 26, duration: 11, status: "active" as const },
  { id: "EVT-8845", span: "duplicates.similarity", start: 38, duration: 22, status: "pass" as const },
  { id: "EVT-8846", span: "concealment.evaluate", start: 61, duration: 9, status: "warn" as const },
  { id: "EVT-8847", span: "review.triage", start: 71, duration: 12, status: "pass" as const },
  { id: "EVT-8848", span: "review.decision", start: 84, duration: 13, status: "fail" as const },
];

export function EventStreamCard() {
  const [focused, setFocused] = useState(2);
  const active = EVENTS[focused] ?? EVENTS[0];

  return (
    <div id="event-stream" className="card w-full">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] px-5 py-4 sm:px-7">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[12px] uppercase tracking-[0.12em] text-muted">trace</span>
          <span className="font-mono text-[13px] text-ink-strong">TRC-7F2A90C1</span>
        </div>
        <div className="flex items-center gap-2">
          <VChip status="active">live</VChip>
          <VChip status="pass">1.5h</VChip>
        </div>
      </div>

      <div className="grid md:grid-cols-[240px_1fr]">
        <div className="max-h-[420px] overflow-y-auto border-b border-[var(--line)] md:border-b-0 md:border-r">
          <p className="border-b border-[var(--line)] px-5 py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
            events · {EVENTS.length}
          </p>
          {EVENTS.map((event, index) => (
            <button
              key={event.id}
              type="button"
              onClick={() => setFocused(index)}
              className={`flex w-full cursor-pointer items-center gap-3 border-b border-[var(--line)] px-5 py-3 text-left transition-colors ${
                index === focused ? "bg-[#52a8ff]/10" : "hover:bg-ink/[0.04]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  event.status === "pass"
                    ? "bg-[#62c073]"
                    : event.status === "warn"
                      ? "bg-[#999999]"
                      : event.status === "fail"
                        ? "bg-white"
                        : "bg-[#52a8ff]"
                }`}
                aria-hidden="true"
              />
              <span className="font-mono text-[12px] text-muted">{event.id}</span>
            </button>
          ))}
        </div>

        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse">
            <caption className="sr-only">Event spans with relative start and duration</caption>
            <thead>
              <tr className="border-b border-[var(--line)]">
                {["Span", "Start", "Duration"].map((column) => (
                  <th
                    key={column}
                    scope="col"
                    className="px-5 py-3 text-left font-mono text-[11px] font-normal uppercase tracking-[0.12em] text-muted"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {EVENTS.map((event, index) => (
                <tr
                  key={event.id}
                  className={`border-b border-[var(--line)] last:border-0 ${index === focused ? "bg-[#52a8ff]/[0.06]" : ""}`}
                >
                  <td className="px-5 py-4 font-mono text-[12px] text-ink-strong">{event.span}</td>
                  <td className="w-[46%] px-5 py-4">
                    <TimelineBar start={event.start} duration={event.duration} active={index === focused} />
                  </td>
                  <td className="px-5 py-4 text-right font-mono text-[12px] text-muted">
                    {(event.duration * 0.9).toFixed(1)}m
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] px-5 py-4">
            <span className="font-mono text-[12px] uppercase tracking-[0.1em] text-muted">
              focused · {active?.span}
            </span>
            <VChip status={active?.status ?? "neutral"}>{active?.status ?? "idle"}</VChip>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Metrics grid — four border-connected cells                                 */
/* -------------------------------------------------------------------------- */

export type Metric = { value: string; unit: string; sub: string };

export function MetricGrid({ items }: { items: readonly Metric[] }) {
  return (
    <div className="grid grid-cols-2 border-t border-l border-[var(--line)] lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.sub} className="border-b border-r border-[var(--line)] bg-surface p-6 sm:p-8">
          <div className="flex items-baseline gap-2">
            <span className="metric-value">{item.value}</span>
            <span className="metric-unit">{item.unit}</span>
          </div>
          <p className="metric-sub mt-5">{item.sub}</p>
        </div>
      ))}
    </div>
  );
}
