import type {
  AuditEventType,
  ConcealmentStatus,
  FlagType,
  IncidentStatus,
  ModerationStatus,
} from "@/generated/prisma/client";

type Tone = "neutral" | "brand" | "accent" | "success" | "warning" | "danger" | "info";
export type SeverityKey = "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export const toneClasses: Record<Tone, string> = {
  neutral: "border-line bg-sunken text-muted",
  brand: "border-brand/25 bg-brand-soft text-brand",
  accent: "border-accent/25 bg-accent-soft text-accent",
  success: "border-success/25 bg-success-soft text-success",
  warning: "border-warning/25 bg-warning-soft text-warning",
  danger: "border-danger/25 bg-danger-soft text-danger",
  info: "border-info/25 bg-info-soft text-info",
};

export const statusConfig: Record<IncidentStatus, { label: string; tone: Tone; step: number }> = {
  DRAFT: { label: "Draft", tone: "neutral", step: 0 },
  SUBMITTED: { label: "Submitted", tone: "info", step: 1 },
  UNDER_REVIEW: { label: "Under review", tone: "accent", step: 2 },
  RESOLVED: { label: "Resolved", tone: "success", step: 3 },
  CLOSED: { label: "Closed", tone: "neutral", step: 4 },
};

export const concealmentConfig: Record<ConcealmentStatus, { label: string; tone: Tone; icon: string }> = {
  NONE: { label: "Identity visible", tone: "neutral", icon: "eye" },
  REQUESTED: { label: "Concealment requested", tone: "warning", icon: "clock" },
  GRANTED: { label: "Identity concealed", tone: "brand", icon: "shield-check" },
  DENIED: { label: "Concealment denied", tone: "danger", icon: "shield-off" },
  REVOKED: { label: "Concealment revoked", tone: "danger", icon: "shield-off" },
};

export const moderationConfig: Record<ModerationStatus, { label: string; tone: Tone }> = {
  UNMODERATED: { label: "Awaiting triage", tone: "neutral" },
  PENDING: { label: "Triage in progress", tone: "info" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
  ESCALATED: { label: "Escalated", tone: "warning" },
};

export const flagConfig: Record<FlagType, { label: string; tone: Tone }> = {
  SPAM: { label: "Spam", tone: "neutral" },
  DUPLICATE: { label: "Duplicate", tone: "info" },
  FALSE_REPORT: { label: "False report", tone: "danger" },
  DISTRESS: { label: "Distress signal", tone: "warning" },
  UNSAFE_DISCLOSURE: { label: "Unsafe disclosure", tone: "danger" },
  NEEDS_REVIEW: { label: "Needs review", tone: "accent" },
  OTHER: { label: "Other", tone: "neutral" },
};

export const findingSeverityConfig: Record<SeverityKey, { label: string; tone: Tone; weight: number }> = {
  INFO: { label: "Info", tone: "info", weight: 0 },
  LOW: { label: "Low", tone: "neutral", weight: 1 },
  MEDIUM: { label: "Medium", tone: "warning", weight: 2 },
  HIGH: { label: "High", tone: "accent", weight: 3 },
  CRITICAL: { label: "Critical", tone: "danger", weight: 4 },
};

export const auditEventLabels: Record<AuditEventType, string> = {
  SIGN_IN: "Signed in",
  SIGN_OUT: "Signed out",
  FAILED_SIGN_IN: "Failed sign in",
  INCIDENT_CREATED: "Report created",
  INCIDENT_VIEWED: "Report viewed",
  INCIDENT_UPDATED: "Report updated",
  INCIDENT_DELETED: "Report deleted",
  INCIDENT_EXPORTED: "Report exported",
  CONSENT_CHANGED: "Consent changed",
  CONCEALMENT_CHANGED: "Concealment changed",
  ADMIN_ACTION: "Administrative action",
  IDENTITY_LINKED: "Identity linked",
  RATE_LIMITED: "Rate limited",
};

export const REFERENCE_PREFIX = "PG-";
export const CASE_PREFIX = "CASE-";
