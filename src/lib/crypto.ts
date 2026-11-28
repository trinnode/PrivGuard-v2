import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";

export function hmac(secret: string, value: string): string {
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function newPublicId(): string {
  return randomUUID();
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function shortAlias(prefix: "ANON" | "USR"): string {
  const bytes = randomBytes(6);
  let out = "";
  for (const byte of bytes) out += ALPHABET[byte % ALPHABET.length] ?? "";
  return `${prefix}-${out}`;
}

/** IPv4/IPv6 addresses are salted before hashing; the salt is server-side only. */
export function hashIp(ip: string | null | undefined, salt: string): string | null {
  if (!ip) return null;
  return hmac(salt, ip.trim());
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * Aggressive normalisation for fingerprinting. Punctuation, casing, whitespace
 * and common boilerplate are removed so trivial edits still match.
 */
export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKC")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(input: string): Set<string> {
  const normalized = normalizeText(input);
  if (!normalized) return new Set();
  return new Set(normalized.split(" ").filter((word) => word.length > 2));
}

/** Symmetric Jaccard over word sets; 0..1. */
export function similarity(a: string, b: string): number {
  const left = tokenize(a);
  const right = tokenize(b);
  if (left.size === 0 || right.size === 0) return 0;
  let intersection = 0;
  for (const word of left) if (right.has(word)) intersection += 1;
  return intersection / (left.size + right.size - intersection);
}
