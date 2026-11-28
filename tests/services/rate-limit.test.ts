import { beforeEach, describe, expect, it } from "vitest";
import { checkRateLimit, rateLimiterSize, resetRateLimiter } from "../../src/lib/rate-limit";

describe("checkRateLimit", () => {
  beforeEach(() => resetRateLimiter());

  it("allows hits inside the budget and reports the remainder", () => {
    const first = checkRateLimit({ route: "report:submit", userId: "u1", ip: "1.2.3.4", max: 3, windowMs: 1000, now: 0 });
    expect(first).toEqual({ allowed: true, remaining: 2, retryAfter: 0 });
    const second = checkRateLimit({ route: "report:submit", userId: "u1", ip: "1.2.3.4", max: 3, windowMs: 1000, now: 10 });
    expect(second.remaining).toBe(1);
    const third = checkRateLimit({ route: "report:submit", userId: "u1", ip: "1.2.3.4", max: 3, windowMs: 1000, now: 20 });
    expect(third.remaining).toBe(0);
  });

  it("denies once the budget is exhausted and returns a retry estimate", () => {
    const key = { route: "login", ip: "9.9.9.9", max: 2, windowMs: 1000 };
    checkRateLimit({ ...key, now: 0 });
    checkRateLimit({ ...key, now: 100 });
    const denied = checkRateLimit({ ...key, now: 200 });
    expect(denied.allowed).toBe(false);
    expect(denied.remaining).toBe(0);
    expect(denied.retryAfter).toBeGreaterThan(0);
    expect(denied.retryAfter).toBeLessThanOrEqual(1);
  });

  it("slides the window so old hits stop counting", () => {
    const key = { route: "report:submit", userId: "u2", max: 1, windowMs: 1000 };
    expect(checkRateLimit({ ...key, now: 0 }).allowed).toBe(true);
    expect(checkRateLimit({ ...key, now: 999 }).allowed).toBe(false);
    expect(checkRateLimit({ ...key, now: 1001 }).allowed).toBe(true);
  });

  it("keys by user, IP and route independently", () => {
    const a = { route: "a", userId: "u1", ip: "1.1.1.1", max: 1, windowMs: 1000, now: 0 };
    expect(checkRateLimit(a).allowed).toBe(true);
    expect(checkRateLimit(a).allowed).toBe(false);
    expect(checkRateLimit({ ...a, route: "b" }).allowed).toBe(true);
    expect(checkRateLimit({ ...a, userId: "u2" }).allowed).toBe(true);
    expect(checkRateLimit({ ...a, ip: "2.2.2.2" }).allowed).toBe(true);
    expect(rateLimiterSize()).toBe(4);
  });

  it("uses sensible defaults when no limits are supplied", () => {
    const result = checkRateLimit({ route: "default", ip: "3.3.3.3", now: 0 });
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(19);
  });
});
