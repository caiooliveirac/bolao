import type { DifficultySource, Match } from "@/generated/prisma/client";
import type { ThreeWayProbability } from "@/lib/scoring";

/** Interface única dos providers plugáveis (SPEC §5). */
export interface DifficultyProvider {
  source: DifficultySource;
  getProbabilities(match: Match): Promise<ThreeWayProbability | null>;
}

export interface ResolvedDifficulty extends ThreeWayProbability {
  source: DifficultySource;
  confidence: "LOW" | "MEDIUM" | "HIGH";
  notes: string | null;
}
