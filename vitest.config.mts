import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globals: true,
    env: {
      DATABASE_URL: "postgresql://test:test@localhost:5432/test",
      BETTER_AUTH_SECRET: "test-secret-at-least-thirty-two-characters-long",
      BETTER_AUTH_URL: "http://localhost:3000",
      IDENTITY_SECRET: "identity-secret-at-least-thirty-two-characters",
      FINGERPRINT_SECRET: "fingerprint-secret-at-least-thirty-two-chars",
      AUDIT_IP_SALT: "audit-salt-at-least-thirty-two-characters-long",
      AGENT_LLM_PROVIDER: "none",
    },
  },
});
