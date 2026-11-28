/**
 * Shared, framework-light types for the service layer.
 *
 * Nothing in here reads cookies, headers or the network. Services import these
 * types so that server actions and API routes can pass a single, explicit
 * actor context into every mutation instead of re-deriving identity ad hoc.
 */

import type { Role } from "@/generated/prisma/client";

/** The minimum number of records a grouped analytics cell may contain. */
export const MIN_CELL_SIZE = 5;

export type ActorContext = {
  /** ReporterIdentity.id of the caller, when the caller reports pseudonymously. */
  identityId?: string | null;
  /** Better Auth User.id of the caller, when signed in. */
  userId?: string | null;
  /** Privileged role of the caller. Never inferred from a client-supplied value. */
  role?: Role | null;
  /** Raw IP is never stored; see hashIp() / the audit helpers. */
  ip?: string | null;
};

export type ServiceErrorCode =
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "VALIDATION"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "BAD_REQUEST";

export class ServiceError extends Error {
  readonly code: ServiceErrorCode;

  constructor(code: ServiceErrorCode, message: string) {
    super(message);
    this.name = "ServiceError";
    this.code = code;
  }
}

export function isServiceError(error: unknown): error is ServiceError {
  return error instanceof ServiceError;
}

/** Discriminated result used by all server actions. */
export type ActionResult<T extends Record<string, unknown> = Record<string, unknown>> =
  | ({ ok: true } & T)
  | { ok: false; error: string; errors?: Record<string, string> };

/** Shape consumed by React's `useActionState` for the report form. */
export type SubmitReportState = {
  ok: boolean;
  reference?: string;
  /** Shown once, only to the browser that owns the private reporter token. */
  reporterToken?: string;
  error?: string;
  errors?: Record<string, string>;
};

export type ActionErrors = Record<string, string>;

/** Convert a Zod issue list into a field-keyed error map suitable for a form. */
export function issuesToErrors(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): ActionErrors {
  const errors: ActionErrors = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    // Forms render one message per field; keep the first (most specific) one.
    if (errors[key] === undefined) errors[key] = issue.message;
  }
  return errors;
}

/** Map any thrown value to a safe, client-facing message (no stack, no tokens). */
export function errorMessage(error: unknown): string {
  if (isServiceError(error)) return error.message;
  if (error instanceof Error) return "Something went wrong. Please try again.";
  return "Something went wrong. Please try again.";
}
