import { describe, expect, it } from "vitest";

import {
  generateResetToken,
  hashResetToken,
  isTokenUsable,
  RESET_TOKEN_TTL_MS,
} from "./reset-tokens";

describe("tokens de redefinição de senha", () => {
  it("gera token com hash sha256 correspondente", () => {
    const { token, tokenHash } = generateResetToken();
    expect(token.length).toBeGreaterThanOrEqual(32);
    expect(hashResetToken(token)).toBe(tokenHash);
  });

  it("nunca repete tokens", () => {
    const tokens = Array.from(
      { length: 50 },
      () => generateResetToken().token,
    );
    expect(new Set(tokens).size).toBe(50);
  });

  it("expira em exatamente 1 hora", () => {
    const now = new Date("2026-06-11T12:00:00Z");
    const { expiresAt } = generateResetToken(now);
    expect(expiresAt.getTime() - now.getTime()).toBe(RESET_TOKEN_TTL_MS);
    expect(RESET_TOKEN_TTL_MS).toBe(3_600_000);
  });

  it("token dentro da validade e não usado é utilizável", () => {
    const now = new Date("2026-06-11T12:00:00Z");
    const record = { expiresAt: new Date("2026-06-11T12:59:00Z"), usedAt: null };
    expect(isTokenUsable(record, now)).toBe(true);
  });

  it("token expirado não é utilizável", () => {
    const now = new Date("2026-06-11T13:01:00Z");
    const record = { expiresAt: new Date("2026-06-11T13:00:00Z"), usedAt: null };
    expect(isTokenUsable(record, now)).toBe(false);
  });

  it("token já usado não é utilizável (uso único)", () => {
    const now = new Date("2026-06-11T12:30:00Z");
    const record = {
      expiresAt: new Date("2026-06-11T13:00:00Z"),
      usedAt: new Date("2026-06-11T12:10:00Z"),
    };
    expect(isTokenUsable(record, now)).toBe(false);
  });

  it("hash é determinístico e não vaza o token", () => {
    const h1 = hashResetToken("abc");
    const h2 = hashResetToken("abc");
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(h1).not.toContain("abc");
  });
});
