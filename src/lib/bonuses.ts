import {
  scorePrediction,
  type ScoreBreakdown,
  type ScoreInput,
  type ThreeWayProbability,
} from "@/lib/scoring";
import { hasScoringResult, scoringResultOf } from "@/lib/match-result";

/**
 * Bônus de rodada — Missão e Early bird (PLANO-GAMIFICACAO Fases 6/7).
 * Tudo derivado on-the-fly (DECISIONS.md #21): nada persistido, os bônus
 * são recalculados a cada leitura e só CREDITAM quando a rodada está
 * 100% encerrada (evita ranking oscilando no meio da rodada).
 */

export const MISSION_POINTS = 3;
export const EARLY_BIRD_POINTS = 1;
/** Antecedência mínima do palpite para o Early bird. */
export const EARLY_BIRD_HOURS = 24;

export interface Mission {
  id: string;
  icon: string;
  title: string;
  description: string;
  /** Cumprida sobre os breakdowns da rodada do usuário. */
  achieved(breakdowns: ScoreBreakdown[], matchesInRound: number): boolean;
}

/** Pool rotativo: missão da rodada R = MISSIONS[(R−1) % len], igual para todos. */
export const MISSIONS: Mission[] = [
  {
    id: "caca-zebra",
    icon: "🦓",
    title: "Caça à zebra",
    description: "Ganhe bônus de zebra em pelo menos 1 jogo da rodada",
    achieved: (bs) => bs.some((b) => b.rarityBonus > 0),
  },
  {
    id: "presenca-total",
    icon: "✅",
    title: "Presença total",
    description: "Pontue em todos os jogos da rodada",
    achieved: (bs, n) => n > 0 && bs.length === n && bs.every((b) => b.total > 0),
  },
  {
    id: "na-mosca",
    icon: "🎯",
    title: "Na mosca",
    description: "Acerte 2 ou mais placares exatos na rodada",
    achieved: (bs) => bs.filter((b) => b.exact).length >= 2,
  },
  {
    id: "vidente",
    icon: "🔮",
    title: "Vidente",
    description: "Acerte o vencedor em 4 ou mais jogos da rodada",
    achieved: (bs) => bs.filter((b) => b.winnerOk).length >= 4,
  },
];

export function missionForRound(round: number): Mission {
  return MISSIONS[(round - 1) % MISSIONS.length];
}

export interface BonusMatch {
  id: string;
  round: number | null;
  kickoffAt: Date;
  finished: boolean;
  homeScore: number | null;
  awayScore: number | null;
  regulationHomeScore?: number | null;
  regulationAwayScore?: number | null;
  probabilities?: ThreeWayProbability | null;
}

export interface BonusPrediction extends ScoreInput {
  userId: string;
  matchId: string;
  /** Último toque no palpite — define o Early bird. */
  updatedAt: Date;
  isDouble?: boolean;
}

export interface RoundBonus {
  round: number;
  mission: Mission;
  missionDone: boolean;
  earlyBird: boolean;
  /** Pontos creditados (missão + early bird). */
  points: number;
}

const HOUR_MS = 60 * 60 * 1000;

/**
 * Bônus por usuário, só de rodadas COMPLETAS (todos os jogos encerrados).
 * Early bird exige palpite em TODOS os jogos da rodada, cada um salvo pela
 * última vez com EARLY_BIRD_HOURS+ de antecedência do próprio kickoff.
 */
export function computeRoundBonuses(
  userIds: string[],
  matches: BonusMatch[],
  predictions: BonusPrediction[],
): Map<string, RoundBonus[]> {
  const byRound = Map.groupBy(
    matches.filter((m) => m.round !== null),
    (m) => m.round as number,
  );
  const predsByUser = Map.groupBy(predictions, (p) => p.userId);

  const result = new Map<string, RoundBonus[]>(userIds.map((id) => [id, []]));

  for (const [round, roundMatches] of [...byRound].sort(([a], [b]) => a - b)) {
    const complete = roundMatches.every(
      (m) => m.finished && hasScoringResult(m),
    );
    if (!complete) continue;

    const mission = missionForRound(round);
    const matchById = new Map(roundMatches.map((m) => [m.id, m]));

    for (const userId of userIds) {
      const mine = (predsByUser.get(userId) ?? []).filter((p) =>
        matchById.has(p.matchId),
      );

      const breakdowns = mine.map((p) => {
        const m = matchById.get(p.matchId)!;
        const result = scoringResultOf(m);
        if (!result) throw new Error(`Rodada ${round} sem placar pontuável em ${m.id}`);
        return scorePrediction(
          p,
          result,
          m.probabilities,
          { double: p.isDouble },
        );
      });

      const missionDone = mission.achieved(breakdowns, roundMatches.length);
      const earlyBird =
        mine.length === roundMatches.length &&
        mine.every((p) => {
          const m = matchById.get(p.matchId)!;
          return (
            m.kickoffAt.getTime() - p.updatedAt.getTime() >=
            EARLY_BIRD_HOURS * HOUR_MS
          );
        });

      const points =
        (missionDone ? MISSION_POINTS : 0) +
        (earlyBird ? EARLY_BIRD_POINTS : 0);
      if (points > 0 || missionDone || earlyBird) {
        result.get(userId)!.push({ round, mission, missionDone, earlyBird, points });
      }
    }
  }

  return result;
}

/** Soma dos bônus por usuário (opcionalmente de uma rodada só). */
export function bonusPointsByUser(
  bonuses: Map<string, RoundBonus[]>,
  round?: number,
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const [userId, rows] of bonuses) {
    totals.set(
      userId,
      rows
        .filter((b) => round === undefined || b.round === round)
        .reduce((sum, b) => sum + b.points, 0),
    );
  }
  return totals;
}
