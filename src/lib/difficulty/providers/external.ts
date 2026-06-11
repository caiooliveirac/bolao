import { z } from "zod";

import type { Match } from "@/generated/prisma/client";
import { env } from "@/env";
import type { ThreeWayProbability } from "@/lib/scoring";

import type { DifficultyProvider } from "../types";

/** Contrato do serviço externo (SPEC §5, Provider 3). */
export const externalPredictionResponseSchema = z.object({
  homeWinProbability: z.number().min(0).max(1),
  drawProbability: z.number().min(0).max(1),
  awayWinProbability: z.number().min(0).max(1),
});

export type ExternalPredictionResponse = z.infer<
  typeof externalPredictionResponseSchema
>;

/** Aceita pequenas folgas de arredondamento e normaliza para somar 1. */
export function parseExternalPrediction(
  payload: unknown,
): ThreeWayProbability | null {
  const parsed = externalPredictionResponseSchema.safeParse(payload);
  if (!parsed.success) return null;
  const { homeWinProbability, drawProbability, awayWinProbability } =
    parsed.data;
  const sum = homeWinProbability + drawProbability + awayWinProbability;
  if (sum < 0.95 || sum > 1.05) return null;
  return {
    homeWinProbability: homeWinProbability / sum,
    drawProbability: drawProbability / sum,
    awayWinProbability: awayWinProbability / sum,
  };
}

/**
 * Adapter stub: lê EXTERNAL_PREDICTION_URL do env (chave só existe no
 * servidor — SPEC §5). QUALQUER falha → null; a cadeia segue o fallback.
 */
export const externalProvider: DifficultyProvider = {
  source: "EXTERNAL_PREDICTION",
  async getProbabilities(match: Match) {
    const base = env.EXTERNAL_PREDICTION_URL;
    if (!base) return null;
    try {
      const url = new URL(base);
      url.searchParams.set("matchId", match.id);
      url.searchParams.set("homeTeam", match.homeTeam);
      url.searchParams.set("awayTeam", match.awayTeam);
      const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (!res.ok) return null;
      return parseExternalPrediction(await res.json());
    } catch {
      return null;
    }
  },
};
