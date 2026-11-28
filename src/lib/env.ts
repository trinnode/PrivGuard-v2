import { z } from "zod";

const secret = z
  .string()
  .min(32, "Secrets must be at least 32 characters. Generate with: openssl rand -hex 32");

const serverSchema = z.object({
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: secret,
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),
  IDENTITY_SECRET: secret,
  FINGERPRINT_SECRET: secret,
  AUDIT_IP_SALT: secret,
  AGENT_LLM_PROVIDER: z.enum(["none", "openai", "anthropic", "gemini"]).default("none"),
  AGENT_LLM_MODEL: z.string().default(""),
  AGENT_LLM_API_KEY: z.string().default(""),
  AGENT_LLM_BASE_URL: z.string().default(""),
  AGENT_LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(12000),
  AGENT_RULES_FIRST: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  AGENT_MAX_FINDINGS: z.coerce.number().int().min(1).max(20).default(8),
  MAX_EVIDENCE_BYTES: z.coerce.number().int().positive().default(262144),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

type ServerEnv = z.infer<typeof serverSchema>;

let cached: ServerEnv | undefined;

/**
 * Server-only environment. Validation is lazy so `next build` can statically
 * analyse pages without requiring a fully populated production environment.
 */
export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid server configuration:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}

export const isProduction = process.env.NODE_ENV === "production";
