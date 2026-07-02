import {
  scorePrediction,
  type ScoreInput,
  type ThreeWayProbability,
} from "@/lib/scoring";
import { scoringResultOf } from "@/lib/match-result";

/**
 * Ranking recalculável (SPEC §4): nada de pontos persistidos — esta função
 * é a única fonte de verdade e roda sobre os dados crus a cada leitura.
 */

export interface RankingMatch {
  id: string;
  round: number | null;
  homeScore: number;
  awayScore: number;
  regulationHomeScore?: number | null;
  regulationAwayScore?: number | null;
  /** Probabilidades do snapshot travado, se existir (Fase 4). */
  probabilities?: ThreeWayProbability | null;
}

export interface RankingPrediction extends ScoreInput {
  userId: string;
  matchId: string;
  /** Dobra (Joker): total do jogo vale ×2. */
  isDouble?: boolean;
}

export interface RankingUser {
  id: string;
  name: string;
}

export interface StandingRow {
  userId: string;
  name: string;
  total: number;
  exacts: number;
  winners: number;
  played: number;
  rarityPoints: number;
  position: number;
}

export function computeStandings(
  users: RankingUser[],
  finishedMatches: RankingMatch[],
  predictions: RankingPrediction[],
  round?: number,
  /** Bônus de rodada (missão/early bird) já filtrados p/ a visão atual. */
  bonusPoints?: Map<string, number>,
): StandingRow[] {
  const matches = new Map(
    finishedMatches
      .filter((m) => round === undefined || m.round === round)
      .map((m) => [m.id, m]),
  );

  const rows = new Map<string, StandingRow>(
    users.map((u) => [
      u.id,
      {
        userId: u.id,
        name: u.name,
        total: bonusPoints?.get(u.id) ?? 0,
        exacts: 0,
        winners: 0,
        played: 0,
        rarityPoints: 0,
        position: 0,
      },
    ]),
  );

  for (const p of predictions) {
    const match = matches.get(p.matchId);
    const row = rows.get(p.userId);
    if (!match || !row) continue;
    const result = scoringResultOf(match);
    if (!result) continue;

    const s = scorePrediction(
      p,
      result,
      match.probabilities,
      { double: p.isDouble },
    );
    row.played += 1;
    row.total += s.total;
    if (s.exact) row.exacts += 1;
    if (s.winnerOk) row.winners += 1;
    row.rarityPoints += s.rarityBonus;
  }

  const sorted = [...rows.values()].sort(
    (a, b) =>
      b.total - a.total ||
      b.exacts - a.exacts ||
      b.winners - a.winners ||
      a.name.localeCompare(b.name, "pt-BR"),
  );

  // Posição com empate compartilhado (1, 1, 3...).
  let lastKey = "";
  let lastPos = 0;
  sorted.forEach((row, i) => {
    const key = `${row.total}|${row.exacts}|${row.winners}`;
    row.position = key === lastKey ? lastPos : i + 1;
    if (key !== lastKey) lastPos = i + 1;
    lastKey = key;
  });

  return sorted;
}

/**
 * Campeões de rodadas COMPLETAS (todos os jogos da rodada encerrados):
 * quem fecha uma rodada em 1º (empate compartilha o título) ganha o
 * "Campeão da Rodada". matchCountByRound vem da tabela inteira — a
 * rodada só conta quando os encerrados igualam o total dela.
 */
export function roundChampions(
  users: RankingUser[],
  finishedMatches: RankingMatch[],
  predictions: RankingPrediction[],
  matchCountByRound: Map<number, number>,
): Set<string> {
  const champions = new Set<string>();
  const finishedByRound = Map.groupBy(finishedMatches, (m) => m.round);

  for (const [round, total] of matchCountByRound) {
    if (total === 0) continue;
    if ((finishedByRound.get(round)?.length ?? 0) < total) continue;
    const standings = computeStandings(users, finishedMatches, predictions, round);
    for (const row of standings) {
      if (row.position === 1 && row.played > 0) champions.add(row.userId);
    }
  }
  return champions;
}

/**
 * Movimentação de posição vs. a classificação anterior (Δ > 0 subiu,
 * Δ < 0 caiu). Sem base de comparação — ninguém tinha pontuado — todo
 * mundo recebe null e a UI não mostra seta.
 */
export function standingsDelta(
  current: StandingRow[],
  previous: StandingRow[],
): Map<string, number | null> {
  const hadGames = previous.some((r) => r.played > 0);
  const previousPosition = new Map(previous.map((r) => [r.userId, r.position]));
  return new Map(
    current.map((row) => {
      const before = hadGames ? previousPosition.get(row.userId) : undefined;
      return [row.userId, before === undefined ? null : before - row.position];
    }),
  );
}
