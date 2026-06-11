/**
 * Apostas de longo prazo — PLANO Fase 5. Pontos derivados a cada leitura
 * dos resultados oficiais (DECISIONS.md #21): corrigir um resultado
 * recalcula o ranking sozinho.
 */

export type TournamentBetType = "CHAMPION" | "TOP_SCORER" | "BEST_DEFENSE";
export type TournamentResultType = TournamentBetType | "RUNNER_UP";

export const TOURNAMENT_BET_POINTS = {
  CHAMPION: 25,
  /** Consolação: apostou no vice como campeão. */
  RUNNER_UP: 10,
  TOP_SCORER: 15,
  BEST_DEFENSE: 10,
} as const;

export const TOURNAMENT_BET_LABELS: Record<
  TournamentBetType,
  { icon: string; label: string; points: number }
> = {
  CHAMPION: { icon: "🏆", label: "Campeão", points: 25 },
  TOP_SCORER: { icon: "⚽", label: "Artilheiro", points: 15 },
  BEST_DEFENSE: { icon: "🛡️", label: "Defesa menos vazada", points: 10 },
};

export interface TournamentBetRow {
  userId: string;
  type: TournamentBetType;
  value: string;
}

export type TournamentResults = Partial<Record<TournamentResultType, string>>;

/** Artilheiro é texto livre — compara sem caixa/espaços sobrando. */
const norm = (s: string) => s.trim().toLowerCase();

export interface BetOutcome {
  type: TournamentBetType;
  value: string;
  points: number;
  /** "full" acertou; "vice" consolação do campeão; null errou/sem resultado. */
  hit: "full" | "vice" | null;
}

export function betOutcome(
  bet: { type: TournamentBetType; value: string },
  results: TournamentResults,
): BetOutcome {
  const official = results[bet.type];
  if (official !== undefined && norm(official) === norm(bet.value)) {
    return {
      ...bet,
      points: TOURNAMENT_BET_POINTS[bet.type],
      hit: "full",
    };
  }
  if (
    bet.type === "CHAMPION" &&
    results.RUNNER_UP !== undefined &&
    norm(results.RUNNER_UP) === norm(bet.value)
  ) {
    return { ...bet, points: TOURNAMENT_BET_POINTS.RUNNER_UP, hit: "vice" };
  }
  return { ...bet, points: 0, hit: null };
}

/** Pontos de torneio por usuário (0 para quem não pontuou nada). */
export function tournamentPointsByUser(
  bets: TournamentBetRow[],
  results: TournamentResults,
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const bet of bets) {
    const { points } = betOutcome(bet, results);
    if (points > 0) {
      totals.set(bet.userId, (totals.get(bet.userId) ?? 0) + points);
    }
  }
  return totals;
}

/** Trava global: kickoff do primeiro jogo do torneio. */
export function isTournamentLocked(
  firstKickoff: Date | null,
  now = new Date(),
): boolean {
  return firstKickoff !== null && now >= firstKickoff;
}
