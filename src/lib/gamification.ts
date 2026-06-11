import {
  exactScoreProbability,
  lambdasFromThreeWay,
} from "@/lib/probability";
import {
  outcomeOf,
  scorePrediction,
  type ScoreBreakdown,
  type ScoreInput,
  type ThreeWayProbability,
} from "@/lib/scoring";

/**
 * Estatísticas e badges — derivadas on-the-fly (DECISIONS.md #21).
 * O status competitivo do usuário é o ELO por percentil (tiers.ts),
 * que substituiu os níveis fixos por pontos (DECISIONS.md #24).
 */

/** Placar exato abaixo desta chance (Poisson) conta para o Oráculo. */
export const ORACULO_MAX_PROBABILITY = 0.05;

/** Escudo de streak: ganha 1 a cada N jogos pontuando… */
export const SHIELD_EVERY = 5;
/** …guardando no máximo este tanto. */
export const SHIELD_MAX = 2;

export interface FinishedMatchInput {
  id: string;
  /** Ordenação cronológica é responsabilidade do chamador. */
  kickoffAt: Date;
  homeScore: number;
  awayScore: number;
  probabilities?: ThreeWayProbability | null;
}

export interface PredictionInput extends ScoreInput {
  /** Dobra (Joker): o total deste jogo vale ×2. */
  isDouble?: boolean;
}

export interface HistoryRow {
  matchId: string;
  prediction: ScoreInput;
  breakdown: ScoreBreakdown;
  /** Jogo zerado em que um escudo segurou a sequência. */
  shielded: boolean;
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
  /** Exatos improváveis: chance Poisson do placar < ORACULO_MAX_PROBABILITY. */
  improbableExacts: number;
  /** Escudos de streak guardados (1 a cada SHIELD_EVERY jogos pontuando, máx. SHIELD_MAX). */
  shields: number;
  /** Escudos já consumidos segurando a sequência. */
  shieldsUsed: number;
  /** Jogos pontuando até o próximo escudo. */
  gamesToNextShield: number;
  history: HistoryRow[];
}

/**
 * Estatísticas do usuário sobre os jogos encerrados, em ordem de kickoff.
 * Streak segue o protótipo: jogo encerrado pontuado (>0) estende; jogo
 * zerado consome um escudo (se houver) ou zera; jogo encerrado SEM
 * palpite sempre zera — escudo protege erro, não ausência.
 */
export function computeUserStats(
  finishedInKickoffOrder: FinishedMatchInput[],
  myPredictions: Map<string, PredictionInput>,
): UserStats {
  let total = 0;
  let exacts = 0;
  let winners = 0;
  let played = 0;
  let currentStreak = 0;
  let bestStreak = 0;
  let bigZebraHits = 0;
  let improbableExacts = 0;
  let shields = 0;
  let shieldsUsed = 0;
  let scoringGames = 0;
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
      { double: prediction.isDouble },
    );
    played += 1;
    total += breakdown.total;
    if (breakdown.exact) exacts += 1;
    if (breakdown.winnerOk) winners += 1;
    if (breakdown.rarityBonus >= 3) bigZebraHits += 1;
    if (breakdown.exact && match.probabilities) {
      const lambdas = lambdasFromThreeWay(match.probabilities);
      const chance = exactScoreProbability(
        lambdas.home,
        lambdas.away,
        match.homeScore,
        match.awayScore,
      );
      if (chance < ORACULO_MAX_PROBABILITY) improbableExacts += 1;
    }
    let shielded = false;
    if (breakdown.total > 0) {
      currentStreak += 1;
      bestStreak = Math.max(bestStreak, currentStreak);
      scoringGames += 1;
      if (scoringGames % SHIELD_EVERY === 0) {
        shields = Math.min(SHIELD_MAX, shields + 1);
      }
    } else if (shields > 0) {
      // Escudo absorve o zero: sequência não cresce, mas sobrevive.
      shields -= 1;
      shieldsUsed += 1;
      shielded = true;
    } else {
      currentStreak = 0;
    }
    history.push({ matchId: match.id, prediction, breakdown, shielded });
  }

  return {
    total,
    exacts,
    winners,
    played,
    currentStreak,
    bestStreak,
    bigZebraHits,
    improbableExacts,
    shields,
    shieldsUsed,
    gamesToNextShield:
      shields >= SHIELD_MAX
        ? 0
        : SHIELD_EVERY - (scoringGames % SHIELD_EVERY),
    history,
  };
}

export interface MatchPrediction extends ScoreInput {
  userId: string;
  matchId: string;
}

/**
 * Acertos "na contramão": o usuário acertou o 1X2 de um jogo com 3+
 * palpites em que a MAIORIA (estrita) errou o resultado.
 */
export function countContramaoHits(
  userId: string,
  finished: FinishedMatchInput[],
  allPredictions: MatchPrediction[],
): number {
  const byMatch = Map.groupBy(allPredictions, (p) => p.matchId);
  let hits = 0;
  for (const match of finished) {
    const preds = byMatch.get(match.id) ?? [];
    if (preds.length < 3) continue;
    const outcome = outcomeOf({
      homeGoals: match.homeScore,
      awayGoals: match.awayScore,
    });
    const mine = preds.find((p) => p.userId === userId);
    if (!mine || outcomeOf(mine) !== outcome) continue;
    const wrong = preds.filter((p) => outcomeOf(p) !== outcome).length;
    if (wrong > preds.length / 2) hits += 1;
  }
  return hits;
}

/** Conquistas que dependem do grupo, não só do próprio histórico. */
export interface SocialBadgeInput {
  contramaoHits: number;
  roundChampion: boolean;
  /** Vitórias consecutivas em duelos de rodada (Fase 3). */
  duelWinStreak?: number;
}

const NO_SOCIAL: SocialBadgeInput = { contramaoHits: 0, roundChampion: false };

/**
 * Regras de desbloqueio das badges (ids = slugs do seed).
 * Oráculo/Na Contramão/Campeão da Rodada: DECISIONS.md #25.
 */
export function earnedBadgeIds(
  stats: UserStats,
  social: SocialBadgeInput = NO_SOCIAL,
): string[] {
  const earned: string[] = [];
  if (stats.exacts >= 1) earned.push("mao-de-ouro");
  if (stats.bestStreak >= 3) earned.push("em-chamas");
  if (stats.played >= 5 && stats.winners / stats.played >= 0.8) {
    earned.push("consistente");
  }
  if (stats.exacts >= 5) earned.push("artilheiro");
  if (stats.bigZebraHits >= 2) earned.push("cacador-de-zebras");
  if (stats.improbableExacts >= 1) earned.push("oraculo");
  if (social.contramaoHits >= 1) earned.push("na-contramao");
  if (social.roundChampion) earned.push("campeao-da-rodada");
  if ((social.duelWinStreak ?? 0) >= 3) earned.push("duelista");
  return earned;
}
