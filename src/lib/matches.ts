import type { MatchStatus } from "@/generated/prisma/client";

/**
 * Travamento server-side: palpite fecha no kickoff OU quando o jogo sai
 * de SCHEDULED (resultado lançado / ao vivo) — o que vier primeiro.
 * Nunca confiar no relógio do client.
 */
export function isMatchLocked(
  match: { kickoffAt: Date; status: MatchStatus },
  now: Date = new Date(),
): boolean {
  return match.status !== "SCHEDULED" || match.kickoffAt.getTime() <= now.getTime();
}
