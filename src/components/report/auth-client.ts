"use client";

import { createAuthClient } from "better-auth/react";

/**
 * Browser-side Better Auth client. The public app URL is injected at build
 * time when available; during local development we fall back to the origin
 * that served the page so the app works behind any host or port.
 */
function resolveBaseURL(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured && configured.length > 0) return configured;
  if (typeof window !== "undefined") return window.location.origin;
  return "http://localhost:3000";
}

export const authClient = createAuthClient({ baseURL: resolveBaseURL() });
