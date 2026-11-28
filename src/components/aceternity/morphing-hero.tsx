"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "motion/react";
import { ArrowUpRight, Gavel, MessageSquare, Radio, ShieldCheck } from "lucide-react";
import { MarketingHeader, ThemeToggle, VChip, Wordmark } from "@/components/darktech";
import { Sparkles } from "./sparkles";

const PLATFORMS = ["doxxing", "stalking", "impersonation"] as const;
const LAYOUTS = ["Timeline", "Pattern view", "Case board", "Resources"] as const;
const NAV_LINKS = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Event stream", href: "/#event-stream" },
  { label: "Features", href: "/#features" },
  { label: "About", href: "/about" },
];

/** A studio mockup that reacts to layout clicks. All motion can be disabled. */
function CaseStudio({ reduced }: { reduced: boolean }) {
  const [layout, setLayout] = useState(0);
  const motionProps = reduced
    ? {}
    : { transition: { type: "spring" as const, stiffness: 180, damping: 22 } };

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      {...motionProps}
      className="card mt-12 w-full max-w-5xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
        <div className="flex items-center gap-3">
          <Radio className="h-4 w-4 text-brand" aria-hidden="true" />
          <span className="font-mono text-[12px] uppercase tracking-[0.12em] text-muted">
            Case studio
          </span>
        </div>
        <div className="flex items-center gap-2">
          <VChip status="active">Open</VChip>
          <VChip status="pass">Reviewed by people</VChip>
        </div>
      </div>

      <div className="grid divide-y divide-line lg:grid-cols-[180px_1fr_240px] lg:divide-x lg:divide-y-0">
        <div className="p-4">
          <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
            Layouts
          </p>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            {LAYOUTS.map((item, index) => (
              <button
                key={item}
                type="button"
                onClick={() => setLayout(index)}
                className={`cursor-pointer px-3 py-2 text-left font-mono text-[12px] transition-colors ${
                  index === layout ? "bg-brand text-brand-ink" : "bg-sunken text-ink hover:bg-ink/10"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5">
          <div className="mb-5 flex items-center justify-between gap-3">
            <span className="font-mono text-[12px] text-ink">TRC-7F2A90C1</span>
            <span className="font-mono text-[12px] text-muted">1.5h window</span>
          </div>
          <div className="space-y-4">
            {[
              { label: "intake.validate", start: 4, width: 16 },
              { label: "identity.resolve", start: 20, width: 24 },
              { label: "fingerprint.keyed", start: 45, width: 18 },
              { label: "review.queue", start: 66, width: 28 },
            ].map((row, index) => (
              <div key={row.label} className="grid grid-cols-[130px_1fr] items-center gap-4">
                <span className="truncate font-mono text-[11px] text-muted">{row.label}</span>
                <div className="timeline-track">
                  <motion.div
                    className={`timeline-fill${index === layout % 4 ? " timeline-fill--active" : ""}`}
                    initial={reduced ? false : { width: 0 }}
                    animate={{ left: `${row.start}%`, width: `${row.width + (index === layout % 4 ? 6 : 0)}%` }}
                    {...motionProps}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-center gap-2 border-t border-line pt-4">
            <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
            <span className="font-mono text-[12px] text-muted">No reporter name stored with this view</span>
          </div>
        </div>

        <div className="p-5">
          <p className="mb-4 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            Review notes
          </p>
          <div className="space-y-3">
            {[
              "Pattern matched to three earlier reports",
              "Concealment request awaiting decision",
              "Support resources suggested",
            ].map((note, index) => (
              <motion.div
                key={note}
                initial={reduced ? false : { opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: reduced ? 0 : index * 0.12 }}
                className="border border-line bg-surface p-3 font-mono text-[11px] leading-relaxed text-muted"
              >
                {note}
              </motion.div>
            ))}
          </div>
          <div className="mt-5 flex items-center gap-2">
            <Gavel className="h-4 w-4 text-brand" aria-hidden="true" />
            <span className="font-mono text-[12px] text-ink">People decide</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

/**
 * Aceternity inspired morphing hero. Platform words pop into the headline,
 * the navigation springs into a floating bar on scroll, and sparkles sit
 * behind the content. Reduced motion is respected throughout.
 */
export function MorphingHero() {
  const reduced = useReducedMotion();
  const { scrollY } = useScroll();
  const [floating, setFloating] = useState(false);
  const lastY = useRef(0);

  useMotionValueEvent(scrollY, "change", (value) => {
    const previous = lastY.current;
    if (value <= 100) {
      setFloating(false);
    } else if (value < previous - 2) {
      setFloating(true);
    } else if (value > previous + 2) {
      setFloating(false);
    }
    lastY.current = value;
  });

  return (
    <>
      <MarketingHeader />

      <AnimatePresence>
        {floating ? (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: -24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: -16, scale: 0.98 }}
            transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 24 }}
            className="fixed left-1/2 top-4 z-60 w-[min(92vw,860px)] -translate-x-1/2 rounded-full border border-line bg-surface/95 px-4 py-2 shadow-lg backdrop-blur no-print"
          >
            <div className="flex items-center justify-between gap-4">
              <Wordmark />
              <nav aria-label="Floating navigation" className="hidden items-center gap-5 md:flex">
                {NAV_LINKS.map((item) => (
                  <Link key={item.href} href={item.href} className="font-mono text-[12px] text-muted hover:text-ink">
                    {item.label}
                  </Link>
                ))}
              </nav>
              <ThemeToggle />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <section className="hero-dark relative min-h-[100svh] overflow-hidden bg-canvas">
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
        <div className="hero-blend pointer-events-none absolute bottom-0 left-0 right-0 h-56" aria-hidden="true" />

        <div className="absolute inset-0 z-10" aria-hidden="true">
          <Sparkles particleColor="#52a8ff" particleDensity={26} speed={0.5} />
        </div>

        <div className="relative z-20 mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col justify-center px-6 pb-16 pt-36 md:px-14">
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <VChip status="active">Private reporting</VChip>
            <span className="font-mono text-[12px] uppercase tracking-[0.12em] text-muted">
              FUT Minna. Research project
            </span>
          </div>

          <h1 className="headline-fluid max-w-[752px]">
            Record{" "}
            {PLATFORMS.map((word, index) => (
              <motion.span
                key={word}
                initial={reduced ? false : { opacity: 0, scale: 0.82 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { delay: 0.15 + index * 0.16, type: "spring", stiffness: 280, damping: 18 }
                }
                className="mr-2 inline-block rounded-full bg-[#1f1f1f] px-3 py-1 align-middle font-mono text-[0.42em] tracking-normal text-[#ededed]"
              >
                {word}
              </motion.span>
            ))}
            <br />
            and keep your name out of it.
          </h1>

          <p className="mt-6 max-w-[620px] text-[16px] leading-relaxed text-muted">
            PrivGuard gives students a private place to document digital privacy violations. Write in
            plain words. A person reviews every report before anything happens.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link href="/report" className="btn-square btn-square-lg">
              Report anonymously
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </Link>
            <Link href="/sign-in" className="btn-square btn-square-ghost">
              Sign in
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-14 grid max-w-[620px] grid-cols-3 gap-4 border-t border-line pt-5">
            {[
              { label: "Account needed", value: "None" },
              { label: "File contents sent", value: "None" },
              { label: "Final call", value: "People" },
            ].map((item) => (
              <div key={item.label}>
                <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">{item.label}</p>
                <p className="mt-1 font-display text-xl font-medium text-ink-strong">{item.value}</p>
              </div>
            ))}
          </div>

          <CaseStudio reduced={Boolean(reduced)} />
        </div>
      </section>
    </>
  );
}
