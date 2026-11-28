/**
 * Minimal in-memory sliding-window rate limiter.
 *
 * IMPORTANT: this store is PER-PROCESS. It is sufficient for a single Node
 * instance and for tests, but a multi-instance / serverless deployment MUST
 * replace `windows` with a shared store (e.g. Redis with `INCR` + `PEXPIRE`,
 * or a KeyDB sorted set). Two instances currently have two independent
 * budgets, and a process restart clears every budget.
 *
 * Keys are keyed hashes of (userId | ip | route) — raw identifiers are never
 * used as map keys and never logged.
 */

import { sha256 } from "./crypto";

export type RateLimitOptions = {
  route: string;
  userId?: string | null;
  ip?: string | null;
  /** Maximum number of hits inside the window. Defaults to 20. */
  max?: number;
  /** Window length in milliseconds. Defaults to 60_000. */
  windowMs?: number;
  /** Injectable clock for deterministic tests. */
  now?: number;
};

export type RateLimitResult = {
  allowed: boolean;
  /** Hits still available in the current window (0 when denied). */
  remaining: number;
  /** Seconds until the caller may retry; 0 when allowed. */
  retryAfter: number;
};

const DEFAULT_MAX = Number.parseInt(process.env.RATE_LIMIT_MAX ?? "20", 10) || 20;
const DEFAULT_WINDOW_MS = Number.parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? "60000", 10) || 60_000;
const MAX_TRACKED_KEYS = 2_000;

const windows = new Map<string, number[]>();

function rateLimitKey(userId: string | null, ip: string | null, route: string): string {
  return sha256([userId ?? "-", ip ?? "-", route].join("|"));
}

/** Test helper: clears every budget in this process. */
export function resetRateLimiter(): void {
  windows.clear();
}

/** Number of distinct keys currently tracked (useful for diagnostics). */
export function rateLimiterSize(): number {
  return windows.size;
}

function pruneExpired(now: number, windowMs: number): void {
  if (windows.size <= MAX_TRACKED_KEYS) return;
  const cutoff = now - windowMs;
  for (const [key, hits] of windows) {
    if (hits.length === 0 || (hits[hits.length - 1] ?? 0) <= cutoff) windows.delete(key);
  }
}

export function checkRateLimit(options: RateLimitOptions): RateLimitResult {
  const max = Math.max(1, Math.floor(options.max ?? DEFAULT_MAX));
  const windowMs = Math.max(1, Math.floor(options.windowMs ?? DEFAULT_WINDOW_MS));
  const now = options.now ?? Date.now();
  const key = rateLimitKey(options.userId ?? null, options.ip ?? null, options.route);
  const cutoff = now - windowMs;

  // A sliding window: keep only timestamps strictly newer than the cutoff.
  const hits = (windows.get(key) ?? []).filter((timestamp) => timestamp > cutoff);

  if (hits.length >= max) {
    windows.set(key, hits);
    const oldest = hits[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      retryAfter: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }

  hits.push(now);
  windows.set(key, hits);
  pruneExpired(now, windowMs);

  return { allowed: true, remaining: max - hits.length, retryAfter: 0 };
}
