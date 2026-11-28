"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, Info, KeyRound } from "lucide-react";

export function TrackLookup() {
  const [code, setCode] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.trim().length === 0) return;
    setSubmitted(true);
  }

  return (
    <form onSubmit={handleSubmit} className="card-raised p-6 sm:p-8" noValidate>
      <label htmlFor="referenceCode" className="label">
        Reference code
      </label>
      <p className="help">It looks like PG- followed by letters and numbers. Enter exactly what you saved.</p>
      <input
        id="referenceCode"
        name="referenceCode"
        type="text"
        autoComplete="off"
        spellCheck={false}
        value={code}
        onChange={(event) => {
          setCode(event.target.value);
          setSubmitted(false);
        }}
        placeholder="PG-XXXXXX"
        className="input mt-3 font-mono tracking-wider"
      />

      <button
        type="submit"
        disabled={code.trim().length === 0}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
      >
        Check code
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>

      {submitted ? (
        <div role="status" className="mt-6 space-y-3 rounded-[var(--radius-md)] border border-line bg-sunken p-5">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-ink">
              This page cannot look up a case. A reference code alone does not prove ownership of a report.
            </p>
          </div>
          <p className="text-sm leading-relaxed text-muted">
            If you reported while signed in,{" "}
            <Link href="/sign-in" className="font-medium text-brand hover:underline">
              sign in
            </Link>{" "}
            to see reports linked to your account. If you reported anonymously, keep the private reporter token you
            received — it is the only way to recover the case.
          </p>
          <p className="flex items-start gap-2 font-mono text-[0.68rem] uppercase leading-relaxed tracking-wider text-faint">
            <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Saved the code? You can view the receipt you were given at any time.
          </p>
        </div>
      ) : null}

      <div className="mt-6 flex items-start gap-3 border-t border-line pt-5">
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-muted">
          Never share your reference code or reporter token in a public place. PrivGuard will not email them to you.
        </p>
      </div>
    </form>
  );
}
