import { z } from "zod";

export const goalsSchema = z.coerce
  .number()
  .int("Placar precisa ser um número inteiro")
  .min(0, "Placar não pode ser negativo")
  .max(15, "Placar máximo é 15");

export const savePredictionSchema = z.object({
  matchId: z.string().min(1),
  homeGoals: goalsSchema,
  awayGoals: goalsSchema,
});

export const setResultSchema = z.object({
  matchId: z.string().min(1),
  homeScore: goalsSchema,
  awayScore: goalsSchema,
});
