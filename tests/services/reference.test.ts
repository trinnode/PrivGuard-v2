import { describe, expect, it } from "vitest";
import { generateCaseCode, generateReferenceCode, isValidReferenceCode } from "../../src/lib/services/reference";

describe("report reference codes", () => {
  it("uses PG- followed by exactly 8 uppercase hex characters", () => {
    const code = generateReferenceCode();
    expect(code).toMatch(/^PG-[0-9A-F]{12}$/);
    expect(isValidReferenceCode(code)).toBe(true);
  });

  it("produces distinct codes across many calls", () => {
    const codes = Array.from({ length: 200 }, () => generateReferenceCode());
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("rejects malformed codes", () => {
    expect(isValidReferenceCode("pg-ABCD1234")).toBe(false);
    expect(isValidReferenceCode("PG-abcd1234")).toBe(false);
    expect(isValidReferenceCode("PG-ABC123")).toBe(false);
    expect(isValidReferenceCode("PG-ABCD12345")).toBe(false);
  });

  it("generates case codes with the CASE- prefix", () => {
    expect(generateCaseCode()).toMatch(/^CASE-[0-9A-F]{12}$/);
  });
});
