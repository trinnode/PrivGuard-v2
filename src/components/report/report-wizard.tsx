"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  CircleAlert,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { submitReport } from "@/app/actions/incidents";
import type { SubmitReportState } from "@/lib/services/types";
import { CopyButton } from "@/components/report/copy-button";
import {
  StepOne,
  StepThree,
  StepTwo,
  type EvidenceMeta,
  type FieldErrors,
  type HarmSetting,
} from "@/components/report/report-steps";

const STEPS = [
  { title: "What happened", short: "Incident" },
  { title: "Impact", short: "Impact" },
  { title: "Safety & evidence", short: "Safety" },
] as const;

const DISTRESS_PATTERN =
  /\b(suicid\w*|kill myself|end my life|hurt myself|harm myself|self[-\s]?harm|no longer want to live|want to die|take my own life|overdose)\b/i;

const initialState: SubmitReportState = { ok: false };

/** Map server field names back to the friendly names used by the step UI. */
const FIELD_ALIASES: Record<string, string> = {
  platformCategory: "platform",
  dateOfOccurrence: "incidentDate",
  actorInvolvement: "actor",
  severityRating: "severity",
  anonymizeRequested: "anonymity",
  isAnonymous: "anonymity",
  requestConcealment: "concealment",
};

function normalizeServerErrors(raw: SubmitReportState["errors"]): FieldErrors {
  const normalized: FieldErrors = {};
  if (!raw) return normalized;
  for (const [key, value] of Object.entries(raw)) {
    // Actions currently return one message per field, but accepting a list
    // keeps the wizard compatible with future multi-error responses.
    const first = Array.isArray(value) ? value[0] : value;
    if (typeof first !== "string" || first.length === 0) continue;
    normalized[FIELD_ALIASES[key] ?? key] = first;
  }
  return normalized;
}

function stepForField(key: string): number {
  if (["platform", "incidentDate", "classification", "actor"].includes(key)) return 0;
  if (
    ["narrative", "harms", "severity"].includes(key) ||
    key.startsWith("severity_") ||
    key.startsWith("duration_")
  ) {
    return 1;
  }
  return 2;
}

export function ReportWizard() {
  const [state, formAction, isPending] = useActionState<SubmitReportState, FormData>(submitReport, initialState);

  const [step, setStep] = useState(0);
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [narrative, setNarrative] = useState("");
  const [selectedHarms, setSelectedHarms] = useState<string[]>([]);
  const [harmSettings, setHarmSettings] = useState<Record<string, HarmSetting>>({});
  const [evidence, setEvidence] = useState<EvidenceMeta[]>([]);
  const [anonymous, setAnonymous] = useState(true);
  const [concealment, setConcealment] = useState(true);
  const [today, setToday] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  const errors: FieldErrors = { ...serverErrors, ...clientErrors };
  const showDistress = DISTRESS_PATTERN.test(narrative);

  useEffect(() => {
    setToday(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    const normalized = normalizeServerErrors(state.errors);
    if (Object.keys(normalized).length === 0) return;
    setServerErrors(normalized);
    const firstKey = Object.keys(normalized)[0];
    if (firstKey) setStep(stepForField(firstKey));
  }, [state.errors]);

  function clearErrors() {
    setClientErrors({});
    setServerErrors({});
  }

  function focusFirstInvalid() {
    window.requestAnimationFrame(() => {
      const invalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      invalid?.focus();
    });
  }

  function validate(index: number): FieldErrors {
    const form = formRef.current;
    if (!form) return {};
    const data = new FormData(form);
    const found: FieldErrors = {};

    if (index === 0) {
      if (!String(data.get("platformCategory") ?? "")) found.platform = "Choose where this happened.";
      if (!String(data.get("dateOfOccurrence") ?? "")) found.incidentDate = "Choose a date, or an approximate date.";
      if (!String(data.get("classification") ?? "")) found.classification = "Choose the closest description.";
      if (!String(data.get("actorInvolvement") ?? "")) found.actor = "Choose who was involved, as far as you know.";
    }

    if (index === 1) {
      if (narrative.trim().length < 40) {
        found.narrative = "Write a little more — at least a few sentences (40 characters).";
      }
      if (selectedHarms.length === 0) {
        found.harms = "Choose at least one effect, even if it is ‘another kind of harm’.";
      } else if (selectedHarms.some((harm) => !String(data.get(`duration_${harm}`) ?? ""))) {
        found.harms = "For each effect you chose, say how long it lasted.";
      }
    }

    return found;
  }

  function goNext() {
    const found = validate(step);
    clearErrors();
    setClientErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid();
      return;
    }
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  }

  function goBack() {
    clearErrors();
    setStep((current) => Math.max(current - 1, 0));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = formRef.current;
    if (!form) return;

    const found = { ...validate(0), ...validate(1) };
    clearErrors();
    setClientErrors(found);
    const firstKey = Object.keys(found)[0];
    if (firstKey) {
      setStep(stepForField(firstKey));
      focusFirstInvalid();
      return;
    }

    const data = new FormData(form);
    const harmEntries = selectedHarms.map((category) => {
      const setting = settingFor(category);
      return {
        category,
        severity: Number(setting.severity || "2"),
        duration: setting.duration || "unknown",
        ...(setting.elaboration.trim() ? { elaboration: setting.elaboration.trim() } : {}),
      };
    });
    const highestSeverity = Math.max(2, ...harmEntries.map((entry) => entry.severity));

    data.set("harms", JSON.stringify(harmEntries));
    data.set("severityRating", String(highestSeverity));
    data.set("isAnonymous", String(anonymous));

    const firstEvidence = evidence[0];
    if (firstEvidence) {
      data.set("evidenceName", firstEvidence.name);
      data.set("evidenceMime", firstEvidence.type);
      data.set("evidenceSize", String(firstEvidence.size));
    }

    startTransition(() => formAction(data));
  }

  function toggleHarm(value: string) {
    clearErrors();
    setSelectedHarms((current) =>
      current.includes(value) ? current.filter((item) => item !== value) : [...current, value],
    );
  }

  function settingFor(category: string): HarmSetting {
    return harmSettings[category] ?? { severity: "2", duration: "unknown", elaboration: "" };
  }

  function changeHarmSetting(category: string, field: keyof HarmSetting, value: string) {
    setHarmSettings((current) => ({
      ...current,
      [category]: { ...settingFor(category), [field]: value },
    }));
  }

  function addFiles(files: File[]) {
    const additions = files.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      name: file.name,
      type: file.type,
      size: file.size,
    }));
    setEvidence(additions.slice(0, 1));
  }

  if (state.ok) {
    return (
      <div className="card-raised p-8 sm:p-10" role="status" aria-live="polite">
        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-brand/25 bg-brand-soft">
          <CheckCircle2 className="h-5 w-5 text-brand" aria-hidden="true" />
        </div>
        <h2 className="mt-6 font-display text-2xl font-semibold">Your report was recorded.</h2>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
          Copy both values below and keep them somewhere private. The reference names the case; the private reporter
          token proves it is yours. Neither can be sent to you by email.
        </p>

        {state.reference ? (
          <div className="mt-7 rounded-[var(--radius-md)] border border-line bg-sunken p-5">
            <p className="font-mono text-[0.68rem] uppercase tracking-wider text-faint">Reference code</p>
            <p className="mt-2 break-all font-mono text-2xl font-medium text-ink-strong sm:text-3xl">{state.reference}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <CopyButton value={state.reference} />
              <Link
                href={`/receipt/${encodeURIComponent(state.reference)}`}
                className="inline-flex items-center gap-2 rounded-md bg-brand px-3.5 py-2 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-strong"
              >
                View receipt
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : null}

        {state.reporterToken ? (
          <div className="mt-4 rounded-[var(--radius-md)] border border-warning/30 bg-warning-soft p-5">
            <p className="font-mono text-[0.68rem] uppercase tracking-wider text-warning">Private reporter token</p>
            <p className="mt-2 break-all font-mono text-sm text-ink-strong">{state.reporterToken}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Save this now. Anyone holding it can see your reports, so do not share it or paste it into a public place.
            </p>
            <div className="mt-4">
              <CopyButton value={state.reporterToken} label="Copy reporter token" />
            </div>
          </div>
        ) : null}

        <div className="mt-7 flex flex-wrap gap-4 text-sm">
          <Link href="/" className="text-muted transition-colors hover:text-ink">
            Return home
          </Link>
          <Link href="/report" className="text-brand transition-colors hover:text-brand-strong">
            Start another report
          </Link>
        </div>
      </div>
    );
  }

  const currentStep = STEPS[step];

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="card-raised overflow-hidden">
      {/* Progress */}
      <div className="border-b border-line bg-surface px-5 py-5 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <p className="font-mono text-[0.68rem] uppercase tracking-wider text-faint">
            Step {step + 1} of {STEPS.length}
          </p>
          <p className="sr-only" aria-live="polite">
            Step {step + 1} of {STEPS.length}: {currentStep?.title ?? ""}
          </p>
          <p className="flex items-center gap-1.5 font-mono text-[0.68rem] uppercase tracking-wider text-brand">
            <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
            Private by default
          </p>
        </div>

        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step + 1}
          aria-valuetext={`Step ${step + 1} of ${STEPS.length}: ${currentStep?.title ?? ""}`}
          className="mt-4 flex gap-2"
        >
          {STEPS.map((item, index) => (
            <div key={item.title} className="flex-1">
              <div className={`h-1 rounded-full ${index <= step ? "bg-brand" : "bg-line"}`} />
              <p className={`mt-2 font-mono text-[0.65rem] uppercase tracking-wider ${index === step ? "text-ink" : "text-faint"}`}>
                {item.short}
              </p>
            </div>
          ))}
        </div>

        <ol className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
          {STEPS.map((item, index) => (
            <li key={item.title}>
              <button
                type="button"
                disabled={index >= step || isPending}
                onClick={() => setStep(index)}
                aria-current={index === step ? "step" : undefined}
                className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors enabled:hover:text-ink disabled:cursor-default"
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border font-mono text-[0.65rem] ${index < step ? "border-brand bg-brand text-brand-ink" : index === step ? "border-brand text-brand" : "border-line text-faint"}`}
                >
                  {index < step ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
                </span>
                {item.title}
              </button>
            </li>
          ))}
        </ol>
      </div>

      {/* Step panels stay mounted so all answers reach the server action. */}
      <div className="px-5 py-8 sm:px-8 sm:py-9">
        {state.error || errors.form ? (
          <div role="alert" className="mb-7 flex gap-3 rounded-md border border-danger/25 bg-danger-soft p-4">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-ink">{state.error ?? errors.form}</p>
          </div>
        ) : null}
        <div hidden={step !== 0}>
          <StepOne errors={errors} today={today} />
        </div>
        <div hidden={step !== 1}>
          <StepTwo
            errors={errors}
            narrative={narrative}
            onNarrativeChange={(value) => {
              clearErrors();
              setNarrative(value);
            }}
            showDistress={showDistress}
            selectedHarms={selectedHarms}
            onToggleHarm={toggleHarm}
            harmSettings={harmSettings}
            onHarmSettingChange={changeHarmSetting}
          />
        </div>
        <div hidden={step !== 2}>
          <StepThree
            errors={errors}
            evidence={evidence}
            onAddFiles={addFiles}
            onRemoveFile={(id) => setEvidence((current) => current.filter((item) => item.id !== id))}
            anonymous={anonymous}
            onAnonymousChange={(value) => {
              clearErrors();
              setAnonymous(value);
            }}
            concealment={concealment}
            onConcealmentChange={(value) => {
              clearErrors();
              setConcealment(value);
            }}
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-3 border-t border-line bg-surface px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <button
          type="button"
          onClick={goBack}
          disabled={step === 0 || isPending}
          className="inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm text-muted transition-colors hover:bg-sunken hover:text-ink disabled:cursor-default disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </button>

        {step < STEPS.length - 1 ? (
          <button
            type="button"
            onClick={goNext}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-strong"
          >
            Continue
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-strong disabled:cursor-wait disabled:opacity-70"
          >
            {isPending ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                Submitting…
              </>
            ) : (
              <>
                Submit report
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        )}
      </div>

      <div className="flex items-start gap-2.5 border-t border-line bg-canvas px-5 py-4 text-xs leading-relaxed text-muted sm:px-8">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
        <p>
          Nothing is published from this form. A human reviewer sees the record before any action is taken. If you are
          in immediate danger, contact emergency services first.
        </p>
      </div>
    </form>
  );
}
