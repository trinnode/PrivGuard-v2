import { z } from "zod";
import { getServerEnv } from "../env";
import {
  FINDING_CODES,
  type AgentPayload,
  type DegradedReason,
  type LlmAssessment,
  type LlmProvider,
  type NarrativeRisk,
} from "./types";

/**
 * Provider-agnostic LLM adapter. Uses global fetch only — no SDK dependency.
 * Never throws: every failure becomes a degraded, structured assessment so the
 * deterministic court can proceed. Returns null immediately when no provider
 * or key is configured.
 */

const SYSTEM_PROMPT = [
  "You are an advisory triage assistant for a privacy-preserving incident platform.",
  "Respond with a single JSON object and nothing else. Do not include prose, markdown or code fences.",
  "The input contains only pseudonymous aliases, taxonomy values, counts, scores and booleans.",
  "Fields: suggestedRiskScore (integer 0-100 or null), confidence (number 0-1 or null),",
  "narrativeRisk (low|medium|high|critical or null), falsePositiveCodes (array of known finding codes),",
  "resourceCategories (array of lowercase snake_case category tokens).",
  "Never invent personal data or free-form narrative.",
].join(" ");

const assessmentSchema = z.object({
  suggestedRiskScore: z.number().int().min(0).max(100).nullable().optional(),
  confidence: z.number().min(0).max(1).nullable().optional(),
  narrativeRisk: z.enum(["low", "medium", "high", "critical"]).nullable().optional(),
  falsePositiveCodes: z.array(z.string()).optional(),
  resourceCategories: z.array(z.string()).optional(),
});

const SAFE_CATEGORY = /^[a-z][a-z0-9_]{0,39}$/;
const KNOWN_CODES = new Set<string>(FINDING_CODES);

function degraded(
  provider: LlmProvider,
  model: string,
  reason: DegradedReason,
): LlmAssessment {
  return {
    provider,
    model,
    degraded: true,
    degradedReason: reason,
    suggestedRiskScore: null,
    confidence: null,
    narrativeRisk: null,
    falsePositiveCodes: [],
    resourceCategories: [],
  };
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs: number,
): Promise<unknown> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`provider responded ${response.status}`);
  return (await response.json()) as unknown;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function extractText(payload: unknown, provider: LlmProvider): string | null {
  const root = asRecord(payload);
  if (!root) return null;

  if (provider === "openai") {
    const choices = root.choices;
    if (!Array.isArray(choices)) return null;
    const first = asRecord(choices[0]);
    const message = first ? asRecord(first.message) : null;
    return typeof message?.content === "string" ? message.content : null;
  }

  if (provider === "anthropic") {
    const content = root.content;
    if (!Array.isArray(content)) return null;
    for (const block of content) {
      const part = asRecord(block);
      if (part?.type === "text" && typeof part.text === "string") return part.text;
    }
    return null;
  }

  const candidates = root.candidates;
  if (!Array.isArray(candidates)) return null;
  const first = asRecord(candidates[0]);
  const content = first ? asRecord(first.content) : null;
  const parts = content?.parts;
  if (!Array.isArray(parts)) return null;
  for (const part of parts) {
    const candidate = asRecord(part);
    if (typeof candidate?.text === "string") return candidate.text;
  }
  return null;
}

function requestFor(
  provider: LlmProvider,
  model: string,
  apiKey: string,
  baseUrl: string,
  payload: AgentPayload,
  timeoutMs: number,
): Promise<unknown> {
  const serialized = JSON.stringify(payload);

  if (provider === "openai") {
    const base = baseUrl || "https://api.openai.com/v1";
    return postJson(
      `${base.replace(/\/$/, "")}/chat/completions`,
      { authorization: `Bearer ${apiKey}` },
      {
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: serialized },
        ],
      },
      timeoutMs,
    );
  }

  if (provider === "anthropic") {
    const base = baseUrl || "https://api.anthropic.com/v1";
    return postJson(
      `${base.replace(/\/$/, "")}/messages`,
      { "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      {
        model,
        max_tokens: 512,
        temperature: 0,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: serialized }],
      },
      timeoutMs,
    );
  }

  const base = baseUrl || "https://generativelanguage.googleapis.com/v1beta";
  return postJson(
    `${base.replace(/\/$/, "")}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {},
    {
      contents: [{ parts: [{ text: `${SYSTEM_PROMPT}\n\nINPUT:\n${serialized}` }] }],
      generationConfig: { temperature: 0, responseMimeType: "application/json" },
    },
    timeoutMs,
  );
}

export async function assessWithLlm(payload: AgentPayload): Promise<LlmAssessment | null> {
  const configured = process.env.AGENT_LLM_PROVIDER ?? "none";
  if (configured === "none") return null;
  if (configured !== "openai" && configured !== "anthropic" && configured !== "gemini") {
    return null;
  }
  const provider: LlmProvider = configured;

  let env: ReturnType<typeof getServerEnv>;
  try {
    env = getServerEnv();
  } catch {
    return null;
  }
  if (!env.AGENT_LLM_API_KEY) return null;

  const model = env.AGENT_LLM_MODEL || "deterministic-v1";
  try {
    const response = await requestFor(
      provider,
      model,
      env.AGENT_LLM_API_KEY,
      env.AGENT_LLM_BASE_URL,
      payload,
      env.AGENT_LLM_TIMEOUT_MS,
    );
    const text = extractText(response, provider);
    if (text === null) return degraded(provider, model, "invalid_shape");

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(text);
    } catch {
      return degraded(provider, model, "invalid_json");
    }

    const parsed = assessmentSchema.safeParse(parsedJson);
    if (!parsed.success) return degraded(provider, model, "invalid_shape");

    const data = parsed.data;
    const narrativeRisk: NarrativeRisk | null = data.narrativeRisk ?? null;
    return {
      provider,
      model,
      degraded: false,
      degradedReason: null,
      suggestedRiskScore: data.suggestedRiskScore ?? null,
      confidence: data.confidence ?? null,
      narrativeRisk,
      falsePositiveCodes: (data.falsePositiveCodes ?? []).filter((code) => KNOWN_CODES.has(code)),
      resourceCategories: (data.resourceCategories ?? []).filter((category) =>
        SAFE_CATEGORY.test(category),
      ),
    };
  } catch (error) {
    const reason: DegradedReason =
      error instanceof Error && error.name === "TimeoutError" ? "timeout" : "request_failed";
    return degraded(provider, model, reason);
  }
}
