import { afterEach, describe, expect, it, vi } from "vitest";
import { assessWithLlm } from "../../src/lib/agent-court/llm";
import { buildAgentPayload } from "../../src/lib/agent-court/privacy";
import { makeContext } from "./fixtures";

const SECRET = "0123456789abcdef0123456789abcdef";

function stubValidEnv() {
  vi.stubEnv("DATABASE_URL", "postgresql://user:pass@localhost:5432/db");
  vi.stubEnv("BETTER_AUTH_SECRET", SECRET);
  vi.stubEnv("IDENTITY_SECRET", SECRET);
  vi.stubEnv("FINGERPRINT_SECRET", SECRET);
  vi.stubEnv("AUDIT_IP_SALT", SECRET);
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("LLM adapter fallback", () => {
  it("returns null immediately when the provider is none", async () => {
    vi.stubEnv("AGENT_LLM_PROVIDER", "none");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const result = await assessWithLlm(buildAgentPayload(makeContext()));
    expect(result).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns null when no API key is configured and never throws", async () => {
    vi.stubEnv("AGENT_LLM_PROVIDER", "openai");
    vi.stubEnv("AGENT_LLM_API_KEY", "");
    // Force env validation to fail so this exercises the config-failure path.
    vi.stubEnv("BETTER_AUTH_SECRET", "");
    await expect(assessWithLlm(buildAgentPayload(makeContext()))).resolves.toBeNull();
  });

  it("degrades gracefully when the provider request fails", async () => {
    stubValidEnv();
    vi.stubEnv("AGENT_LLM_PROVIDER", "openai");
    vi.stubEnv("AGENT_LLM_MODEL", "test-model");
    vi.stubEnv("AGENT_LLM_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );
    const result = await assessWithLlm(buildAgentPayload(makeContext()));
    expect(result).not.toBeNull();
    expect(result?.degraded).toBe(true);
    expect(result?.degradedReason).toBe("request_failed");
    expect(result?.suggestedRiskScore).toBeNull();
    expect(result?.falsePositiveCodes).toEqual([]);
  });

  it("degrades when the provider returns non-JSON output", async () => {
    vi.stubEnv("AGENT_LLM_PROVIDER", "anthropic");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ content: [{ type: "text", text: "not json" }] }),
      })),
    );
    const result = await assessWithLlm(buildAgentPayload(makeContext()));
    expect(result?.degraded).toBe(true);
    expect(result?.degradedReason).toBe("invalid_json");
  });
});
