/**
 * Pontuação do "Fure a Chave" (Fase 10d). Cada palpite de quem avança num
 * confronto vale por fase, escalando para a decisão. Derivado a cada leitura
 * dos resultados reais (#21) — nada persistido além do próprio palpite.
 *
 * Curva aprovada pelo dono: 16-avos +1, oitavas +2, quartas +4, semis +6,
 * final/campeão +10. A disputa de 3º fica fora do jogo (0).
 */
import { type KnockoutRound, type ResolvedSlot } from "@/lib/bracket";

export const BRACKET_POINTS: Record<KnockoutRound, number> = {
  R32: 1,
  R16: 2,
  QF: 4,
  SF: 6,
  THIRD: 0,
  FINAL: 10,
};

export interface BracketPickInput {
  userId: string;
  /** id do nó/jogo do chaveamento (wc73..wc104). */
  matchId: string;
  advancingTeam: string;
}

export type PickStatus = "HIT" | "MISS" | "PENDING";

export interface PickOutcome {
  matchId: string;
  advancingTeam: string;
  status: PickStatus;
  points: number;
}

/** Resultado de um palpite contra a árvore resolvida. */
export function pickOutcome(
  pick: BracketPickInput,
  resolved: Map<string, ResolvedSlot>,
): PickOutcome {
  const slot = resolved.get(pick.matchId);
  const value = slot ? BRACKET_POINTS[slot.round] : 0;
  if (!slot || slot.winnerTeam == null) {
    return { matchId: pick.matchId, advancingTeam: pick.advancingTeam, status: "PENDING", points: 0 };
  }
  const hit = slot.winnerTeam === pick.advancingTeam;
  return {
    matchId: pick.matchId,
    advancingTeam: pick.advancingTeam,
    status: hit ? "HIT" : "MISS",
    points: hit ? value : 0,
  };
}

/** Pontos do Fure a Chave por usuário (0 fica de fora do mapa). */
export function bracketPointsByUser(
  picks: BracketPickInput[],
  resolved: Map<string, ResolvedSlot>,
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const pick of picks) {
    const { points } = pickOutcome(pick, resolved);
    if (points > 0) totals.set(pick.userId, (totals.get(pick.userId) ?? 0) + points);
  }
  return totals;
}
