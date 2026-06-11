import argon2 from "argon2";

// argon2id com os defaults atuais da lib (OWASP-ok). Centralizado para a
// política poder evoluir sem espalhar imports de argon2 pelo código.
export function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, { type: argon2.argon2id });
}

export async function verifyPassword(
  hash: string,
  plain: string,
): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

/**
 * Hash descartável para igualar o tempo de resposta do login quando o
 * email não existe (evita enumeração de usuários por timing).
 */
export const DUMMY_HASH =
  "$argon2id$v=19$m=65536,t=3,p=4$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
