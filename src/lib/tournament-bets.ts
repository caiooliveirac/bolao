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
  /** Último toque na aposta — define o multiplicador de antecedência. */
  updatedAt?: Date;
}

/**
 * Multiplicador por antecedência (decisão #40): apostar cedo vale mais.
 * Cada fronteira ultrapassada derruba uma faixa: ×1 antes da Copa,
 * ×0.75 na 1ª rodada, ×0.5 na 2ª, ×0.25 na 3ª.
 */
export const BET_WINDOW_MULTIPLIERS = [1, 0.75, 0.5, 0.25] as const;

export interface BetWindowBoundaries {
  /** Kickoffs que derrubam o multiplicador: [1º jogo, 1º da 2ª rodada, 1º da 3ª]. */
  drops: Date[];
  /** Último kickoff da fase de grupos — depois disso, aposta trava de vez. */
  lockAt: Date | null;
}

/** Fronteiras derivadas da tabela (jogos sem round = mata-mata ficam fora). */
export function betWindowBoundaries(
  matches: Array<{ round: number | null; kickoffAt: Date }>,
): BetWindowBoundaries {
  const groupStage = matches.filter((m) => m.round !== null);
  if (groupStage.length === 0) return { drops: [], lockAt: null };

  const minOf = (ms: typeof groupStage) =>
    ms.length
      ? ms.reduce(
          (min, m) => (m.kickoffAt < min ? m.kickoffAt : min),
          ms[0].kickoffAt,
        )
      : null;
  const drops = [
    minOf(groupStage),
    minOf(groupStage.filter((m) => m.round === 2)),
    minOf(groupStage.filter((m) => m.round === 3)),
  ].filter((d): d is Date => d !== null);
  const lockAt = groupStage.reduce(
    (max, m) => (m.kickoffAt > max ? m.kickoffAt : max),
    groupStage[0].kickoffAt,
  );
  return { drops, lockAt };
}

/** Multiplicador da aposta pelo instante do ÚLTIMO toque nela. */
export function betMultiplier(
  placedAt: Date,
  boundaries: BetWindowBoundaries,
): number {
  const passed = boundaries.drops.filter((d) => placedAt >= d).length;
  return BET_WINDOW_MULTIPLIERS[
    Math.min(passed, BET_WINDOW_MULTIPLIERS.length - 1)
  ];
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
  multiplier = 1,
): BetOutcome {
  const official = results[bet.type];
  if (official !== undefined && norm(official) === norm(bet.value)) {
    return {
      ...bet,
      points: Math.round(TOURNAMENT_BET_POINTS[bet.type] * multiplier),
      hit: "full",
    };
  }
  if (
    bet.type === "CHAMPION" &&
    results.RUNNER_UP !== undefined &&
    norm(results.RUNNER_UP) === norm(bet.value)
  ) {
    return {
      ...bet,
      points: Math.round(TOURNAMENT_BET_POINTS.RUNNER_UP * multiplier),
      hit: "vice",
    };
  }
  return { ...bet, points: 0, hit: null };
}

/**
 * Pontos de torneio por usuário (0 para quem não pontuou nada). Com
 * `boundaries`, cada aposta vale o multiplicador do seu último toque;
 * sem (ou sem updatedAt), vale cheio — compatível com dados antigos.
 */
export function tournamentPointsByUser(
  bets: TournamentBetRow[],
  results: TournamentResults,
  boundaries?: BetWindowBoundaries,
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const bet of bets) {
    const multiplier =
      boundaries && bet.updatedAt ? betMultiplier(bet.updatedAt, boundaries) : 1;
    const { points } = betOutcome(bet, results, multiplier);
    if (points > 0) {
      totals.set(bet.userId, (totals.get(bet.userId) ?? 0) + points);
    }
  }
  return totals;
}

/**
 * Trava definitiva (decisão #40, substitui a trava global de #36):
 * apostas editáveis até o ÚLTIMO kickoff da fase de grupos — com o
 * multiplicador caindo a cada rodada que começa.
 */
export function isTournamentLocked(
  lockAt: Date | null,
  now = new Date(),
): boolean {
  return lockAt !== null && now >= lockAt;
}
