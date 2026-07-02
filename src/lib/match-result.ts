import type { ScoreInput } from "@/lib/scoring";

export interface ScoringResultLike {
  homeScore: number | null;
  awayScore: number | null;
  regulationHomeScore?: number | null;
  regulationAwayScore?: number | null;
}

export function scoringResultOf(match: ScoringResultLike): ScoreInput | null {
  const homeGoals = match.regulationHomeScore ?? match.homeScore;
  const awayGoals = match.regulationAwayScore ?? match.awayScore;
  if (homeGoals == null || awayGoals == null) return null;
  return { homeGoals, awayGoals };
}

export function hasScoringResult(match: ScoringResultLike): boolean {
  return scoringResultOf(match) !== null;
}