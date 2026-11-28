import { Check } from "lucide-react";

import { cn } from "./cn";

export interface WizardStep {
  label: string;
  description?: string;
}

export interface WizardStepperProps {
  steps: ReadonlyArray<WizardStep>;
  /** Index of the current step, starting at zero. */
  current: number;
  className?: string;
}

type StepState = "complete" | "current" | "upcoming";

/* Square markers only. A completed step is a solid white square, the current
 * step uses the permitted blue, and upcoming steps have a hairline outline. */
const stateClasses: Record<StepState, string> = {
  complete: "border-ink-strong bg-ink-strong text-[var(--button-fg)]",
  current: "border-brand bg-brand-soft text-brand",
  upcoming: "border-line bg-surface text-faint",
};

const labelClasses: Record<StepState, string> = {
  complete: "text-muted",
  current: "text-ink-strong",
  upcoming: "text-faint",
};

/** Progress indicator whose `aria-valuenow` tracks the active step. */
export function WizardStepper({
  steps,
  current,
  className,
}: WizardStepperProps) {
  const total = steps.length;
  const clamped = Math.max(0, Math.min(current, Math.max(total - 1, 0)));
  const progress = total === 0 ? 0 : Math.round(((clamped + 1) / total) * 100);
  const activeStep = steps[clamped];

  return (
    <nav aria-label="Progress" className={cn("w-full", className)}>
      <div
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={
          activeStep
            ? `Step ${clamped + 1} of ${total}: ${activeStep.label}`
            : "No steps"
        }
        className="mb-4 flex items-center justify-between gap-3 font-mono text-xs uppercase text-muted"
      >
        <span>
          {total === 0
            ? "No steps"
            : `Step ${clamped + 1} of ${total}`}
        </span>
        <span className="tabular">{progress}%</span>
      </div>
      <ol className="flex flex-col gap-4 sm:flex-row sm:gap-3">
        {steps.map((step, index) => {
          const state: StepState =
            index < clamped
              ? "complete"
              : index === clamped
                ? "current"
                : "upcoming";

          return (
            <li
              key={`${step.label}-${index}`}
              className="flex min-w-0 flex-1 items-start gap-3 sm:flex-col sm:gap-2"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center border font-mono text-xs font-semibold tabular transition-colors duration-200",
                  stateClasses[state],
                )}
              >
                {state === "complete" ? (
                  <Check className="size-4" />
                ) : (
                  index + 1
                )}
              </span>
              <div className="min-w-0 pt-0.5 sm:pt-0">
                <p
                  className={cn(
                    "text-sm font-medium leading-tight",
                    labelClasses[state],
                  )}
                >
                  {step.label}
                  <span className="sr-only">
                    {state === "complete"
                      ? ", completed"
                      : state === "current"
                        ? ", current step"
                        : ", upcoming"}
                  </span>
                </p>
                {step.description ? (
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {step.description}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
