import {
  scorePrediction,
  type ScoreInput,
  type ThreeWayProbability,
} from "@/lib/scoring";
import { scoringResultOf } from "@/lib/match-result";

/**
 * Prêmios da rodada ("Oscars") — PLANO Fase 2. Gerados automaticamente
 * quando a rodada fecha, 100% derivados (DECISIONS.md #21). Zoeira com
 * propósito: dão holofote até pra quem foi mal.
 */

export interface AwardMatch {
  id: string;
  homeScore: number;
  awayScore: number;
  regulationHomeScore?: number | null;
  regulationAwayScore?: number | null;
  probabilities?: ThreeWayProbability | null;
}

export interface AwardPrediction extends ScoreInput {
  userId: string;
  matchId: string;
  isDouble?: boolean;
}

export interface AwardWinner {
  userId: string;
  name: string;
  value: number;
}

export interface RoundAward {
  id: string;
  icon: string;
  name: string;
  blurb: string;
  /** Sufixo do valor, ex.: "pts", "gols". */
  unit: string;
  winners: AwardWinner[];
}

/** Mediana simples (par → média arredondada, meio sobe). */
const med = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
};

interface UserRoundData {
  userId: string;
  name: string;
  total: number;
  exacts: number;
  zebraPoints: number;
  goalsPredicted: number;
  /** Distância somada até a mediana do grupo (palpite "de manada"). */
  herdDistance: number;
  predicted: number;
  predictedAll: boolean;
}

/** Maiores (ou menores) valores empatam e compartilham o prêmio. */
function podiumOf(
  candidates: UserRoundData[],
  value: (u: UserRoundData) => number,
  direction: "max" | "min",
): AwardWinner[] {
  if (candidates.length === 0) return [];
  const best =
    direction === "max"
      ? Math.max(...candidates.map(value))
      : Math.min(...candidates.map(value));
  return candidates
    .filter((u) => value(u) === best)
    .map((u) => ({ userId: u.userId, name: u.name, value: value(u) }));
}

/**
 * Prêmios de uma rodada COMPLETA. `matches` deve conter TODOS os jogos da
 * rodada, já encerrados — rodada incompleta é responsabilidade do chamador
 * (retorne antes). Devolve só os prêmios com vencedor qualificado.
 */
export function computeRoundAwards(
  users: Array<{ id: string; name: string }>,
  matches: AwardMatch[],
  predictions: AwardPrediction[],
): RoundAward[] {
  if (matches.length === 0) return [];
  const matchById = new Map(matches.map((m) => [m.id, m]));
  const byMatch = Map.groupBy(
    predictions.filter((p) => matchById.has(p.matchId)),
    (p) => p.matchId,
  );

  // Mediana do grupo por jogo (régua do prêmio de manada).
  const medianByMatch = new Map<string, ScoreInput>();
  for (const [matchId, preds] of byMatch) {
    if (preds.length < 2) continue;
    medianByMatch.set(matchId, {
      homeGoals: med(preds.map((p) => p.homeGoals)),
      awayGoals: med(preds.map((p) => p.awayGoals)),
    });
  }

  const rows: UserRoundData[] = users.map((u) => {
    const mine = predictions.filter(
      (p) => p.userId === u.id && matchById.has(p.matchId),
    );
    const row: UserRoundData = {
      userId: u.id,
      name: u.name,
      total: 0,
      exacts: 0,
      zebraPoints: 0,
      goalsPredicted: 0,
      herdDistance: 0,
      predicted: mine.length,
      predictedAll: mine.length === matches.length,
    };
    for (const p of mine) {
      const m = matchById.get(p.matchId)!;
      const result = scoringResultOf(m);
      if (!result) continue;
      const s = scorePrediction(
        p,
        result,
        m.probabilities,
        { double: p.isDouble },
      );
      row.total += s.total;
      if (s.exact) row.exacts += 1;
      row.zebraPoints += s.rarityBonus;
      row.goalsPredicted += p.homeGoals + p.awayGoals;
      const median = medianByMatch.get(p.matchId);
      if (median) {
        row.herdDistance +=
          Math.abs(p.homeGoals - median.homeGoals) +
          Math.abs(p.awayGoals - median.awayGoals);
      }
    }
    return row;
  });

  const participants = rows.filter((r) => r.predicted > 0);
  const fullCard = rows.filter((r) => r.predictedAll);
  const awards: RoundAward[] = [];

  const push = (
    award: Omit<RoundAward, "winners">,
    winners: AwardWinner[],
  ) => {
    if (winners.length > 0) awards.push({ ...award, winners });
  };

  push(
    {
      id: "craque",
      icon: "🏆",
      name: "Craque da rodada",
      blurb: "Mais pontos na rodada",
      unit: "pts",
    },
    podiumOf(
      participants.filter((r) => r.total > 0),
      (r) => r.total,
      "max",
    ),
  );

  // Lanterna só entre quem palpitou tudo (ausência não é mérito) e só
  // quando há disputa de verdade (2+ candidatos).
  push(
    {
      id: "lanterna",
      icon: "🥄",
      name: "Lanterna",
      blurb: "Menos pontos entre quem palpitou tudo",
      unit: "pts",
    },
    fullCard.length >= 2 ? podiumOf(fullCard, (r) => r.total, "min") : [],
  );

  push(
    {
      id: "cirurgiao",
      icon: "🎯",
      name: "Cirurgião",
      blurb: "Mais placares exatos",
      unit: "exatos",
    },
    podiumOf(
      participants.filter((r) => r.exacts > 0),
      (r) => r.exacts,
      "max",
    ),
  );

  push(
    {
      id: "zebrologo",
      icon: "🦓",
      name: "Zebrólogo",
      blurb: "Mais pontos de bônus de zebra",
      unit: "pts de zebra",
    },
    podiumOf(
      participants.filter((r) => r.zebraPoints > 0),
      (r) => r.zebraPoints,
      "max",
    ),
  );

  push(
    {
      id: "otimista",
      icon: "🌈",
      name: "Otimista",
      blurb: "Mais gols palpitados",
      unit: "gols",
    },
    fullCard.length >= 2
      ? podiumOf(fullCard, (r) => r.goalsPredicted, "max")
      : [],
  );

  // Manada precisa de 3+ cartelas completas — com 2, todo mundo É a mediana.
  push(
    {
      id: "manada",
      icon: "🐑",
      name: "Maria-vai-com-as-outras",
      blurb: "Palpites mais colados na mediana do grupo",
      unit: "de distância",
    },
    fullCard.length >= 3 ? podiumOf(fullCard, (r) => r.herdDistance, "min") : [],
  );

  return awards;
}
