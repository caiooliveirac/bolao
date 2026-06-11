import {
  scorePrediction,
  type ScoreInput,
  type ThreeWayProbability,
} from "@/lib/scoring";

/**
 * Ranking recalculável (SPEC §4): nada de pontos persistidos — esta função
 * é a única fonte de verdade e roda sobre os dados crus a cada leitura.
 */

export interface RankingMatch {
  id: string;
  round: number | null;
  homeScore: number;
  awayScore: number;
  /** Probabilidades do snapshot travado, se existir (Fase 4). */
  probabilities?: ThreeWayProbability | null;
}

export interface RankingPrediction extends ScoreInput {
  userId: string;
  matchId: string;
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
        total: 0,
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

    const s = scorePrediction(
      p,
      { homeGoals: match.homeScore, awayGoals: match.awayScore },
      match.probabilities,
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
