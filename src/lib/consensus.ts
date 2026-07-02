import {
  scorePrediction,
  type ScoreInput,
  type ThreeWayProbability,
} from "@/lib/scoring";
import { scoringResultOf } from "@/lib/match-result";

/**
 * Consenso do grupo (PLANO Fase 7) — jogador virtual que palpita a mediana
 * dos palpites do grupo em cada jogo. Pontuado como um usuário comum, mas
 * NUNCA entra em elos, duelos, prêmios ou bônus — é régua, não competidor.
 * Tudo derivado on-the-fly (DECISIONS.md #21).
 */

/** Mínimo de palpites num jogo para a mediana ser "consenso" de verdade. */
export const CONSENSUS_MIN_PREDICTIONS = 2;

export interface ConsensusMatch {
  id: string;
  round: number | null;
  homeScore: number;
  awayScore: number;
  regulationHomeScore?: number | null;
  regulationAwayScore?: number | null;
  probabilities?: ThreeWayProbability | null;
}

export interface ConsensusPrediction extends ScoreInput {
  userId: string;
  matchId: string;
}

/** Mediana arredondada (par → média dos centrais, meio sobe). */
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/** Palpite do Consenso para um jogo (null se o grupo não opinou o bastante). */
export function consensusPrediction(
  predictions: ScoreInput[],
): ScoreInput | null {
  if (predictions.length < CONSENSUS_MIN_PREDICTIONS) return null;
  return {
    homeGoals: median(predictions.map((p) => p.homeGoals)),
    awayGoals: median(predictions.map((p) => p.awayGoals)),
  };
}

export interface ConsensusRow {
  total: number;
  exacts: number;
  winners: number;
  played: number;
}

/**
 * Linha do Consenso sobre os jogos encerrados (opcionalmente de uma rodada).
 * Sem dobra, sem bônus de rodada — só pontuação crua da mediana.
 * Retorna null se nenhum jogo teve palpites suficientes.
 */
export function computeConsensus(
  finishedMatches: ConsensusMatch[],
  predictions: ConsensusPrediction[],
  round?: number,
): ConsensusRow | null {
  const byMatch = Map.groupBy(predictions, (p) => p.matchId);
  const row: ConsensusRow = { total: 0, exacts: 0, winners: 0, played: 0 };

  for (const match of finishedMatches) {
    if (round !== undefined && match.round !== round) continue;
    const guess = consensusPrediction(byMatch.get(match.id) ?? []);
    if (!guess) continue;
    const result = scoringResultOf(match);
    if (!result) continue;

    const s = scorePrediction(
      guess,
      result,
      match.probabilities,
    );
    row.played += 1;
    row.total += s.total;
    if (s.exact) row.exacts += 1;
    if (s.winnerOk) row.winners += 1;
  }

  return row.played > 0 ? row : null;
}
