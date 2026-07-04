import {
  scorePrediction,
  type ScoreInput,
  type ThreeWayProbability,
} from "@/lib/scoring";
import { BRACKET, type KnockoutRound, ROUND_LABELS } from "@/lib/bracket";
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

export type RankingRoundKey = "1" | "2" | "3" | "r32" | "r16" | "qf" | "sf" | "final";

export interface RankingRoundSnapshot {
  key: RankingRoundKey;
  kind: "group" | "knockout";
  groupRound: number | null;
  knockoutRound: KnockoutRound | null;
  tabLabel: string;
  title: string;
  matchIds: string[];
  matchCount: number;
  complete: boolean;
}

const RANKING_ROUND_SEQUENCE: RankingRoundKey[] = [
  "1",
  "2",
  "3",
  "r32",
  "r16",
  "qf",
  "sf",
  "final",
];

const RANKING_ROUND_DEFS: Record<
  RankingRoundKey,
  Omit<RankingRoundSnapshot, "matchIds" | "matchCount" | "complete">
> = {
  1: {
    key: "1",
    kind: "group",
    groupRound: 1,
    knockoutRound: null,
    tabLabel: "1ª",
    title: "1ª rodada",
  },
  2: {
    key: "2",
    kind: "group",
    groupRound: 2,
    knockoutRound: null,
    tabLabel: "2ª",
    title: "2ª rodada",
  },
  3: {
    key: "3",
    kind: "group",
    groupRound: 3,
    knockoutRound: null,
    tabLabel: "3ª",
    title: "3ª rodada",
  },
  r32: {
    key: "r32",
    kind: "knockout",
    groupRound: null,
    knockoutRound: "R32",
    tabLabel: "16-avos",
    title: ROUND_LABELS.R32,
  },
  r16: {
    key: "r16",
    kind: "knockout",
    groupRound: null,
    knockoutRound: "R16",
    tabLabel: "Oitavas",
    title: ROUND_LABELS.R16,
  },
  qf: {
    key: "qf",
    kind: "knockout",
    groupRound: null,
    knockoutRound: "QF",
    tabLabel: "Quartas",
    title: ROUND_LABELS.QF,
  },
  sf: {
    key: "sf",
    kind: "knockout",
    groupRound: null,
    knockoutRound: "SF",
    tabLabel: "Semi",
    title: "Semifinal",
  },
  final: {
    key: "final",
    kind: "knockout",
    groupRound: null,
    knockoutRound: "FINAL",
    tabLabel: "Final",
    title: ROUND_LABELS.FINAL,
  },
};

export function parseRankingRoundKey(
  raw: string | undefined,
): RankingRoundKey | undefined {
  if (!raw) return undefined;
  return RANKING_ROUND_SEQUENCE.includes(raw as RankingRoundKey)
    ? (raw as RankingRoundKey)
    : undefined;
}

export function buildRankingRoundSnapshots(
  matches: Array<{
    id: string;
    round: number | null;
    status: "SCHEDULED" | "LIVE" | "FINISHED";
  }>,
): RankingRoundSnapshot[] {
  const knockoutMatchIdsByRound = new Map(
    ["R32", "R16", "QF", "SF", "FINAL"].map((round) => [
      round,
      BRACKET.filter((node) => node.round === round).map((node) => node.id),
    ]),
  ) as Map<KnockoutRound, string[]>;

  const groupMatchIdsByRound = new Map<number, string[]>();
  for (const match of matches) {
    if (match.round === null) continue;
    const ids = groupMatchIdsByRound.get(match.round) ?? [];
    ids.push(match.id);
    groupMatchIdsByRound.set(match.round, ids);
  }

  return RANKING_ROUND_SEQUENCE.map((key) => {
    const def = RANKING_ROUND_DEFS[key];
    const matchIds =
      def.kind === "group"
        ? groupMatchIdsByRound.get(def.groupRound!) ?? []
        : knockoutMatchIdsByRound.get(def.knockoutRound!) ?? [];
    const matchIdSet = new Set(matchIds);
    const stageMatches = matches.filter((match) => matchIdSet.has(match.id));
    return {
      ...def,
      matchIds,
      matchCount: stageMatches.length,
      complete:
        matchIds.length > 0 &&
        stageMatches.length === matchIds.length &&
        stageMatches.every((match) => match.status === "FINISHED"),
    };
  });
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
