import { createHash, randomBytes } from "node:crypto";

/** Validade do token de redefinição de senha: 1 hora (SPEC §1). */
export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

/** Só o hash vai para o banco; o token em claro vai apenas no email. */
export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateResetToken(now: Date = new Date()): {
  token: string;
  tokenHash: string;
  expiresAt: Date;
} {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashResetToken(token),
    expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
  };
}

export function isTokenUsable(
  record: { expiresAt: Date; usedAt: Date | null },
  now: Date = new Date(),
): boolean {
  return record.usedAt === null && record.expiresAt.getTime() > now.getTime();
}
