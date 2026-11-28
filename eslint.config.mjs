import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "node_modules/**",
    "src/generated/**",
    "next-env.d.ts",
  ]),
  {
    // These state-sync effects are intentional: they read browser-only APIs
    // (theme, clipboard, matchMedia) and reset drawer state after navigation.
    // The alternatives (derived state during SSR) would cause hydration drift.
    rules: {
      "react-hooks/set-state-in-effect": "off",
    },
  },
]);
