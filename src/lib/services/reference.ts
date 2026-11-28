/** Pure reference-code helpers. Safe to import from tests (no DB / no env). */

import { randomBytes } from "node:crypto";
import { REFERENCE_PREFIX } from "../constants";

/** `PG-` followed by 12 uppercase hexadecimal characters (48 bits). */
export function generateReferenceCode(): string {
  return `${REFERENCE_PREFIX}${randomBytes(6).toString("hex").toUpperCase()}`;
}

export function isValidReferenceCode(value: string): boolean {
  return new RegExp(`^${REFERENCE_PREFIX}[0-9A-F]{12}$`).test(value);
}

export function generateCaseCode(): string {
  return `CASE-${randomBytes(6).toString("hex").toUpperCase()}`;
}
