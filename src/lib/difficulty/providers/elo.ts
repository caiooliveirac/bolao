import type { Match } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { ThreeWayProbability } from "@/lib/scoring";

import type { DifficultyProvider } from "../types";

export const DRAW_PROBABILITY = 0.26;

/**
 * Provider 2 — Elo/FIFA (SPEC §5): expectedScore = 1/(1+10^((eloB−eloA)/600)),
 * empate fixo 0.26, vitórias normalizadas no espaço restante.
 * Função pura para os testes; o provider só busca os ratings.
 */
export function eloProbabilities(
  eloHome: number,
  eloAway: number,
): ThreeWayProbability {
  const expectedHome = 1 / (1 + Math.pow(10, (eloAway - eloHome) / 600));
  const winSpace = 1 - DRAW_PROBABILITY;
  return {
    homeWinProbability: expectedHome * winSpace,
    drawProbability: DRAW_PROBABILITY,
    awayWinProbability: (1 - expectedHome) * winSpace,
  };
}

/** Desligado por flag (DIFFICULTY_ELO_ENABLED); sem rating → null. */
export const eloProvider: DifficultyProvider = {
  source: "ELO",
  async getProbabilities(match: Match) {
    const ratings = await db.teamRating.findMany({
      where: { teamName: { in: [match.homeTeam, match.awayTeam] } },
    });
    const home = ratings.find((r) => r.teamName === match.homeTeam)?.elo;
    const away = ratings.find((r) => r.teamName === match.awayTeam)?.elo;
    if (home == null || away == null) return null;
    return eloProbabilities(home, away);
  },
};
