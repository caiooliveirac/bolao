import {
  scorePrediction,
  type ScoreBreakdown,
  type ScoreInput,
  type ThreeWayProbability,
} from "@/lib/scoring";

/** Níveis em faixas de 25 pts (SPEC §6): Estreante → Lenda. */
export const LEVELS = [
  "Estreante",
  "Reserva",
  "Titular",
  "Capitão",
  "Craque",
  "Lenda",
] as const;

export interface LevelInfo {
  index: number;
  name: (typeof LEVELS)[number];
  floor: number;
  next: number;
  /** progresso 0–100 dentro da faixa atual (Lenda fica em 100). */
  percent: number;
}

export function levelInfo(points: number): LevelInfo {
  const index = Math.min(LEVELS.length - 1, Math.floor(points / 25));
  const floor = index * 25;
  const next = (index + 1) * 25;
  const percent =
    index === LEVELS.length - 1
      ? 100
      : Math.round(((points - floor) / 25) * 100);
  return { index, name: LEVELS[index], floor, next, percent };
}

export interface FinishedMatchInput {
  id: string;
  /** Ordenação cronológica é responsabilidade do chamador. */
  kickoffAt: Date;
  homeScore: number;
  awayScore: number;
  probabilities?: ThreeWayProbability | null;
}

export interface HistoryRow {
  matchId: string;
  prediction: ScoreInput;
  breakdown: ScoreBreakdown;
}

export interface UserStats {
  total: number;
  exacts: number;
  winners: number;
  played: number;
  currentStreak: number;
  bestStreak: number;
  /** Acertos de zebra fortes: bônus de raridade ≥ 3. */
  bigZebraHits: number;
  history: HistoryRow[];
  level: LevelInfo;
}

/**
 * Estatísticas do usuário sobre os jogos encerrados, em ordem de kickoff.
 * Streak segue o protótipo: jogo encerrado pontuado (>0) estende; jogo
 * zerado OU encerrado sem palpite zera a sequência.
 */
export function computeUserStats(
  finishedInKickoffOrder: FinishedMatchInput[],
  myPredictions: Map<string, ScoreInput>,
): UserStats {
  let total = 0;
  let exacts = 0;
  let winners = 0;
  let played = 0;
  let currentStreak = 0;
  let bestStreak = 0;
  let bigZebraHits = 0;
  const history: HistoryRow[] = [];

  for (const match of finishedInKickoffOrder) {
    const prediction = myPredictions.get(match.id);
    if (!prediction) {
      currentStreak = 0;
      continue;
    }
    const breakdown = scorePrediction(
      prediction,
      { homeGoals: match.homeScore, awayGoals: match.awayScore },
      match.probabilities,
    );
    played += 1;
    total += breakdown.total;
    if (breakdown.exact) exacts += 1;
    if (breakdown.winnerOk) winners += 1;
    if (breakdown.rarityBonus >= 3) bigZebraHits += 1;
    if (breakdown.total > 0) {
      currentStreak += 1;
      bestStreak = Math.max(bestStreak, currentStreak);
    } else {
      currentStreak = 0;
    }
    history.push({ matchId: match.id, prediction, breakdown });
  }

  return {
    total,
    exacts,
    winners,
    played,
    currentStreak,
    bestStreak,
    bigZebraHits,
    history,
    level: levelInfo(total),
  };
}

/**
 * Regras de desbloqueio das badges (ids = slugs do seed).
 * Caçador de Zebras é a nova do SPEC §6: 2+ bônus de zebra ≥ 3.
 */
export function earnedBadgeIds(stats: UserStats): string[] {
  const earned: string[] = [];
  if (stats.exacts >= 1) earned.push("mao-de-ouro");
  if (stats.bestStreak >= 3) earned.push("em-chamas");
  if (stats.played >= 5 && stats.winners / stats.played >= 0.8) {
    earned.push("consistente");
  }
  if (stats.exacts >= 5) earned.push("artilheiro");
  if (stats.bigZebraHits >= 2) earned.push("cacador-de-zebras");
  return earned;
}
