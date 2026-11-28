"use client";

import type { ReactNode } from "react";
import {
  AlertTriangle,
  CircleAlert,
  ExternalLink,
  FileText,
  HeartHandshake,
  Info,
  Paperclip,
  Trash2,
  Upload,
} from "lucide-react";
import {
  ACTOR_CHOICES,
  DURATION_CHOICES,
  INCIDENT_CLASSIFICATIONS,
  PLATFORM_CATEGORIES,
  SEVERITY_LEVELS,
  HARM_TYPES,
  harmsByType,
  type HarmType,
} from "@/lib/taxonomy";

export type FieldErrors = Record<string, string>;

export type HarmSetting = { severity: string; duration: string; elaboration: string };

export type EvidenceMeta = {
  id: string;
  name: string;
  type: string;
  size: number;
};

const HARM_GROUP_COPY: Record<HarmType, { title: string; detail: string }> = {
  psychological: {
    title: "How it affected how you felt",
    detail: "There is no wrong answer. Choose anything that felt true at the time.",
  },
  tangible: {
    title: "How it affected your life or circumstances",
    detail: "These are effects other people might be able to see or measure.",
  },
  other: {
    title: "Something else",
    detail: "If none of the above fit, tell us in your own words below.",
  },
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function Field({
  id,
  label,
  help,
  error,
  children,
}: {
  id: string;
  label: string;
  help?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 flex items-start gap-1.5 text-xs text-ink">
          <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : help ? (
        <p className="help">{help}</p>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Step 1. What happened                                                      */
/* -------------------------------------------------------------------------- */

export function StepOne({ errors, today }: { errors: FieldErrors; today: string }) {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl font-medium tracking-[-0.03em] text-ink-strong">What happened?</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Start with the basics. If you are not sure about a detail, leave it general. This is not a test.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field
          id="platform"
          label="Where did it happen?"
          help="Choose the closest match. You can add detail later."
          error={errors.platform}
        >
          <select
            id="platform"
            name="platformCategory"
            defaultValue=""
            className="input"
            aria-invalid={errors.platform ? true : undefined}
            aria-describedby={errors.platform ? "platform-error" : undefined}
          >
            <option value="" disabled>
              Choose a platform
            </option>
            {PLATFORM_CATEGORIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}, {item.detail}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id="incidentDate"
          label="When did it happen?"
          help="An approximate date is fine."
          error={errors.incidentDate}
        >
          <input
            id="incidentDate"
            name="dateOfOccurrence"
            type="date"
            max={today || undefined}
            className="input"
            aria-invalid={errors.incidentDate ? true : undefined}
            aria-describedby={errors.incidentDate ? "incidentDate-error" : undefined}
          />
        </Field>
      </div>

      <div className="-mt-2">
        <Field
          id="platformName"
          label="Name of the platform (optional)"
          help="For example, a specific app, group or page. Leave blank if you would rather not say."
        >
          <input id="platformName" name="platformName" type="text" maxLength={200} className="input" />
        </Field>
      </div>

      <Field
        id="classification"
        label="Which description fits best?"
        help="Pick what happened, not how you should feel about it. Choose “something else” if nothing fits."
        error={errors.classification}
      >
        <select
          id="classification"
          name="classification"
          defaultValue=""
          className="input"
          aria-invalid={errors.classification ? true : undefined}
          aria-describedby={errors.classification ? "classification-error" : undefined}
        >
          <option value="" disabled>
            Choose a description
          </option>
          {INCIDENT_CLASSIFICATIONS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </Field>

      <fieldset aria-describedby={errors.actor ? "actor-error" : "actor-help"}>
        <legend className="label">Who was involved?</legend>
        <p id="actor-help" className="help">
          Choose what you know. If you are not sure or would rather not say, choose “Not sure / I would rather not say”.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {ACTOR_CHOICES.map((actor) => (
            <label
              key={actor.value}
              className="flex cursor-pointer items-center gap-3 border border-line bg-surface px-3.5 py-3 text-sm transition-colors hover:border-line-strong hover:bg-sunken focus-within:border-brand focus-within:ring-2 focus-within:ring-focus"
            >
              <input
                type="radio"
                name="actorInvolvement"
                value={actor.value}
                className="h-4 w-4 shrink-0"
              />
              <span>{actor.label}</span>
            </label>
          ))}
        </div>
        {errors.actor ? (
          <p id="actor-error" role="alert" className="mt-3 flex items-start gap-1.5 text-xs text-ink">
            <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.actor}</span>
          </p>
        ) : null}
      </fieldset>

      <Field
        id="actorDescription"
        label="Anything else about who was involved? (optional)"
        help="A role or relationship is enough. You do not need to give a real name."
      >
        <input id="actorDescription" name="actorDescription" type="text" maxLength={2000} className="input" />
      </Field>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Step 2. Impact                                                             */
/* -------------------------------------------------------------------------- */

export function StepTwo({
  errors,
  narrative,
  onNarrativeChange,
  showDistress,
  selectedHarms,
  onToggleHarm,
  harmSettings,
  onHarmSettingChange,
}: {
  errors: FieldErrors;
  narrative: string;
  onNarrativeChange: (value: string) => void;
  showDistress: boolean;
  selectedHarms: readonly string[];
  onToggleHarm: (value: string) => void;
  harmSettings: Readonly<Record<string, HarmSetting>>;
  onHarmSettingChange: (category: string, field: keyof HarmSetting, value: string) => void;
}) {
  return (
    <div className="space-y-9">
      <div>
        <h2 className="font-display text-2xl font-medium tracking-[-0.03em] text-ink-strong">How did it affect you?</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Write in your own words. A few sentences are enough. Leave out any name or detail you do not want to record.
        </p>
      </div>

      {showDistress ? (
        <div id="support" role="status" aria-live="polite" className="border border-ink/25 bg-warning-soft p-5">
          <div className="flex items-start gap-3">
            <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-ink" aria-hidden="true" />
            <div>
              <h3 className="font-display text-sm font-medium tracking-[-0.02em] text-ink-strong">
                It sounds like this has been very painful. Help is available now.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                You do not have to finish this form before speaking to someone. If you are in immediate danger, call
                your local emergency services.
              </p>
              <a
                href="https://findahelpline.com/"
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-brand transition-colors hover:text-ink-strong"
              >
                Find a confidential helpline
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      ) : null}

      <Field
        id="narrative"
        label="What happened, in your own words?"
        help="What you remember, who was there if you want to say, and what happened afterwards. At least a few sentences (40 characters). Plain language is perfect."
        error={errors.narrative}
      >
        <textarea
          id="narrative"
          name="narrative"
          rows={7}
          value={narrative}
          onChange={(event) => onNarrativeChange(event.target.value)}
          placeholder="I noticed… Then… Afterwards…"
          className="input resize-y leading-relaxed"
          aria-invalid={errors.narrative ? true : undefined}
          aria-describedby={errors.narrative ? "narrative-error" : undefined}
        />
      </Field>

      <fieldset aria-describedby={errors.harms ? "harms-error" : "harms-help"}>
        <legend className="font-display text-base font-medium tracking-[-0.02em] text-ink-strong">
          Choose any effects that apply
        </legend>
        <p id="harms-help" className="help">
          Select every effect that feels relevant. You can say how strong it was and how long it lasted for each one.
        </p>

        <div className="mt-6 space-y-8">
          {HARM_TYPES.map((type) => {
            const group = HARM_GROUP_COPY[type];
            const harms = harmsByType(type);
            return (
              <div key={type}>
                <h3 className="font-display text-sm font-medium tracking-[-0.02em] text-ink-strong">{group.title}</h3>
                <p className="mt-1 text-xs text-muted">{group.detail}</p>
                <div className="mt-4 grid gap-2.5 lg:grid-cols-2">
                  {harms.map((harm) => {
                    const selected = selectedHarms.includes(harm.value);
                    const setting = harmSettings[harm.value] ?? {
                      severity: "2",
                      duration: "",
                      elaboration: "",
                    };
                    return (
                      <div
                        key={harm.value}
                        className={`border transition-colors ${
                          selected ? "border-brand bg-brand-soft" : "border-line bg-surface"
                        }`}
                      >
                        <label className="flex cursor-pointer items-start gap-3 p-3 focus-within:ring-2 focus-within:ring-focus">
                          <input
                            type="checkbox"
                            value={harm.value}
                            checked={selected}
                            onChange={() => onToggleHarm(harm.value)}
                            className="mt-0.5 h-4 w-4 shrink-0"
                          />
                          <span className="text-sm leading-relaxed">{harm.label}</span>
                        </label>
                        {selected ? (
                          <div className="grid gap-3 border-t border-line px-3 py-3 sm:grid-cols-2">
                            <label className="block">
                              <span className="mb-1 block text-xs font-medium text-muted">How strong?</span>
                              <select
                                name={`severity_${harm.value}`}
                                value={setting.severity}
                                onChange={(event) =>
                                  onHarmSettingChange(harm.value, "severity", event.target.value)
                                }
                                className="input py-2 text-xs"
                              >
                                {SEVERITY_LEVELS.map((level) => (
                                  <option key={level.value} value={level.value}>
                                    {level.label}, {level.detail}
                                  </option>
                                ))}
                              </select>
                              <span className="mt-1 block text-[0.68rem] text-muted">
                                Starts at Moderate. Change it if needed.
                              </span>
                            </label>
                            <label className="block">
                              <span className="mb-1 block text-xs font-medium text-muted">How long?</span>
                              <select
                                name={`duration_${harm.value}`}
                                value={setting.duration}
                                onChange={(event) =>
                                  onHarmSettingChange(harm.value, "duration", event.target.value)
                                }
                                className="input py-2 text-xs"
                              >
                                <option value="" disabled>
                                  Choose a duration
                                </option>
                                {DURATION_CHOICES.map((choice) => (
                                  <option key={choice.value} value={choice.value}>
                                    {choice.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            {harm.value === "other_harm" ? (
                              <label className="block sm:col-span-2">
                                <span className="mb-1 block text-xs font-medium text-muted">
                                  Tell us in your own words (optional)
                                </span>
                                <textarea
                                  rows={3}
                                  value={setting.elaboration}
                                  onChange={(event) =>
                                    onHarmSettingChange(harm.value, "elaboration", event.target.value)
                                  }
                                  placeholder="What happened, in your own words…"
                                  className="input py-2 text-xs"
                                />
                              </label>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {errors.harms ? (
          <p id="harms-error" role="alert" className="mt-5 flex items-start gap-1.5 text-xs text-ink">
            <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.harms}</span>
          </p>
        ) : null}
      </fieldset>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Step 3. Safety and evidence                                                */
/* -------------------------------------------------------------------------- */

export function StepThree({
  errors,
  evidence,
  onAddFiles,
  onRemoveFile,
  anonymous,
  onAnonymousChange,
  concealment,
  onConcealmentChange,
}: {
  errors: FieldErrors;
  evidence: readonly EvidenceMeta[];
  onAddFiles: (files: File[]) => void;
  onRemoveFile: (id: string) => void;
  anonymous: boolean;
  onAnonymousChange: (value: boolean) => void;
  concealment: boolean;
  onConcealmentChange: (value: boolean) => void;
}) {
  return (
    <div className="space-y-9">
      <div>
        <h2 className="font-display text-2xl font-medium tracking-[-0.03em] text-ink-strong">Safety and evidence</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Decide how much of you is attached to this report. You can change your mind before you submit.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex cursor-pointer gap-3 border border-line bg-surface p-4 transition-colors hover:border-line-strong focus-within:border-brand focus-within:ring-2 focus-within:ring-focus">
          <input
            type="checkbox"
            name="anonymizeRequested"
            checked={anonymous}
            onChange={(event) => onAnonymousChange(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0"
          />
          <span>
            <span className="block text-sm font-medium text-ink">Submit this report anonymously</span>
            <span className="mt-1 block text-xs leading-relaxed text-muted">
              No account or name is linked to the case. Keep the private reporter token you receive.
            </span>
          </span>
        </label>
        <label className="flex cursor-pointer gap-3 border border-line bg-surface p-4 transition-colors hover:border-line-strong focus-within:border-brand focus-within:ring-2 focus-within:ring-focus">
          <input
            type="checkbox"
            name="requestConcealment"
            checked={concealment}
            onChange={(event) => onConcealmentChange(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0"
          />
          <span>
            <span className="block text-sm font-medium text-ink">Ask for my identity to be concealed</span>
            <span className="mt-1 block text-xs leading-relaxed text-muted">
              A human reviewer decides whether concealment can be granted. Asking does not guarantee it.
            </span>
          </span>
        </label>
      </div>
      <input type="hidden" name="isAnonymous" value={String(anonymous)} />

      <div>
        <div className="flex items-center gap-2">
          <Paperclip className="h-4 w-4 text-ink-strong" aria-hidden="true" />
          <h3 className="font-display text-base font-medium tracking-[-0.02em] text-ink-strong">
            Evidence. Describe it, do not upload it.
          </h3>
        </div>
        <div className="mt-4 flex items-start gap-3 border border-brand/30 bg-brand-soft p-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-ink">
            This form records only a file&apos;s <strong className="font-medium text-ink-strong">name, type and size</strong>. The file
            itself is not sent from your device. Do not put sensitive content in the filename.
          </p>
        </div>

        <label
          htmlFor="evidenceFiles"
          className="mt-5 flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-line-strong bg-sunken px-5 py-9 text-center transition-colors hover:border-brand focus-within:border-brand focus-within:ring-2 focus-within:ring-focus"
        >
          <Upload className="h-5 w-5 text-ink-strong" aria-hidden="true" />
          <span className="text-sm font-medium text-ink">Choose one file to reference</span>
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
            Images and PDFs · metadata only · optional
          </span>
          <input
            id="evidenceFiles"
            name="evidenceFiles"
            type="file"
            accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
            className="sr-only"
            onChange={(event) => {
              const picked = Array.from(event.target.files ?? []).slice(0, 1);
              if (picked.length > 0) onAddFiles(picked);
              event.target.value = "";
            }}
          />
        </label>

        {evidence.length > 0 ? (
          <ul className="mt-4 space-y-2">
            {evidence.map((item) => (
              <li key={item.id} className="flex items-center gap-3 border border-line bg-surface px-3.5 py-3">
                <FileText className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ink">{item.name}</p>
                  <p className="font-mono text-[11px] text-muted">
                    {item.type || "unknown type"} · {formatBytes(item.size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveFile(item.id)}
                  className="inline-grid h-8 w-8 place-items-center text-muted transition-colors hover:bg-sunken hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  aria-label={`Remove ${item.name} from the reference list`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
            No files referenced. That is completely fine.
          </p>
        )}

        {errors.evidenceName || errors.evidenceMime || errors.evidenceSize ? (
          <p role="alert" className="mt-4 flex items-start gap-1.5 text-xs text-ink">
            <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {errors.evidenceSize
                ? "The referenced file is too large. Only files up to 256 KB can be recorded. Remove it to continue."
                : "Check the referenced file details and try again."}
            </span>
          </p>
        ) : null}
      </div>

      <div className="flex items-start gap-3 border border-line bg-sunken p-4">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-muted">
          Before submitting, check that the narrative does not include information that could identify someone else.
          Once submitted, an anonymous report cannot be retrieved without your private reporter token.
        </p>
      </div>
    </div>
  );
}
