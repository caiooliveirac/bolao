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

/**
 * Nota de exibição para mata-mata decidido depois dos 90': o bolão pontua o
 * tempo regulamentar (#14/§4), mas as telas mostram o placar final (com gols
 * da prorrogação). Quando divergem, esta nota explica de onde saem os pontos
 * — sem ela, quem cravou o placar FINAL de um jogo de prorrogação acha que a
 * pontuação está quebrada. Devolve null quando final == regulamentar (fase de
 * grupos, ou mata-mata resolvido nos 90') ou quando não há regulamentar.
 */
export function regulationNote(match: ScoringResultLike): string | null {
  const rh = match.regulationHomeScore;
  const ra = match.regulationAwayScore;
  if (rh == null || ra == null) return null;
  if (rh === match.homeScore && ra === match.awayScore) return null;
  return `pontua pelo tempo normal: ${rh}–${ra}`;
}