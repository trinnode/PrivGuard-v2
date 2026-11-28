import { labelFor, SEVERITY_LEVELS } from "@/lib/taxonomy";

/** Consumer-safe formatting helpers shared by server and client components. */

export function trimNumber(value: number): string {
  return (Math.round(value * 10) / 10).toString().replace(/\.0$/, "");
}

/** 1_240 -> "1.2k", 2_400_000 -> "2.4m" */
export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs < 1000) return String(value);
  if (abs < 1_000_000) return `${trimNumber(value / 1000)}k`;
  if (abs < 1_000_000_000) return `${trimNumber(value / 1_000_000)}m`;
  return `${trimNumber(value / 1_000_000_000)}b`;
}

const shortDate = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const longDate = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const monthDay = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" });

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "Not recorded";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "Not recorded" : shortDate.format(date);
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "Not recorded";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "Not recorded" : longDate.format(date);
}

export function formatMonthDay(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : monthDay.format(date);
}

export function relativeDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  const delta = Date.now() - date.getTime();
  if (Number.isNaN(delta)) return "—";
  const minutes = Math.round(delta / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(date);
}

export function severityLabel(value: number | null | undefined): string {
  return labelFor(SEVERITY_LEVELS, value ?? undefined);
}

export function riskTone(score: number): "neutral" | "warning" | "accent" | "danger" {
  if (score >= 75) return "danger";
  if (score >= 50) return "accent";
  if (score >= 25) return "warning";
  return "neutral";
}

export function paramValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export function pageValue(value: string | string[] | undefined): number {
  const parsed = Number.parseInt(paramValue(value), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export type TrendPoint = { label: string; reports: number; concealed: number };

/** Continuous daily buckets so quiet days still appear on the x-axis. */
export function buildTrend(
  rows: readonly { createdAt: Date; concealmentStatus: string }[],
  days = 30,
): TrendPoint[] {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));

  const buckets = new Map<string, { reports: number; concealed: number }>();
  for (let offset = 0; offset < days; offset += 1) {
    const day = new Date(since);
    day.setDate(since.getDate() + offset);
    buckets.set(day.toISOString().slice(0, 10), { reports: 0, concealed: 0 });
  }
  for (const row of rows) {
    const bucket = buckets.get(row.createdAt.toISOString().slice(0, 10));
    if (!bucket) continue;
    bucket.reports += 1;
    if (row.concealmentStatus === "GRANTED") bucket.concealed += 1;
  }
  return Array.from(buckets.entries()).map(([day, values]) => ({
    label: formatMonthDay(day),
    reports: values.reports,
    concealed: values.concealed,
  }));
}
