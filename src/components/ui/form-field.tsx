import { cloneElement, type ReactElement } from "react";
import { AlertCircle } from "lucide-react";

import { cn } from "./cn";

type ControlProps = {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
};

export interface FormFieldProps {
  label: string;
  htmlFor: string;
  /** A single native control; `id`, `aria-describedby` and `aria-invalid` are injected. */
  children: ReactElement<ControlProps>;
  help?: string;
  error?: string;
  required?: boolean;
  className?: string;
}

/** Label + control + help/error wiring with correct ARIA relationships. */
export function FormField({
  label,
  htmlFor,
  children,
  help,
  error,
  required = false,
  className,
}: FormFieldProps) {
  const helpId = `${htmlFor}-help`;
  const errorId = `${htmlFor}-error`;
  const describedBy =
    [help ? helpId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;

  const control = cloneElement(children, {
    id: children.props.id ?? htmlFor,
    "aria-describedby":
      [children.props["aria-describedby"], describedBy]
        .filter(Boolean)
        .join(" ") || undefined,
    "aria-invalid": error ? true : children.props["aria-invalid"],
  });

  return (
    <div className={cn("w-full", className)}>
      <label htmlFor={htmlFor} className="label">
        {label}
        {required ? (
          <>
            <span className="ml-0.5 text-ink-strong" aria-hidden="true">
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        ) : null}
      </label>
      {control}
      {help ? (
        <p id={helpId} className="help">
          {help}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="mt-1.5 flex items-start gap-1.5 font-mono text-xs leading-relaxed text-ink-strong"
        >
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
