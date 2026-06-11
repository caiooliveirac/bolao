/**
 * Pontuação — MODELO CANÔNICO (SPEC §4). Sempre calculada on-the-fly a
 * partir de Prediction + Match + Snapshot; pontos derivados nunca são
 * armazenados.
 *
 *   +5  acertou o resultado 1X2
 *   +2  adicional: acertou o saldo de gols
 *   +3  adicional: acertou o placar exato        → base máxima 10
 *   +max(0, 2 − dist) proximidade, APENAS se não exato
 *   +getRarityBonus(prob) zebra, APENAS se acertou o 1X2, onde prob é a
 *      probabilidade (do snapshot travado) do resultado que ocorreu
 *   ×2 no total se o palpite tem a Dobra (máx. 1 por rodada) → teto 30
 *
 * Sem snapshot → bônus de zebra = 0 (pontuação nunca bloqueia por falta
 * de dificuldade).
 */

export type Outcome = "HOME" | "DRAW" | "AWAY";

export interface ScoreInput {
  homeGoals: number;
  awayGoals: number;
}

export interface ThreeWayProbability {
  homeWinProbability: number;
  drawProbability: number;
  awayWinProbability: number;
}

export interface ScoreBreakdown {
  winnerPoints: 0 | 5;
  goalDiffPoints: 0 | 2;
  exactPoints: 0 | 3;
  proximityPoints: number;
  rarityBonus: number;
  /** Dobra aplicada: os componentes ficam na base, só o total vale ×2. */
  doubled: boolean;
  total: number;
  exact: boolean;
  winnerOk: boolean;
  outcome: Outcome;
  predictedOutcome: Outcome;
}

export function getRarityBonus(p: number): number {
  if (p >= 0.5) return 0;
  if (p >= 0.35) return 1;
  if (p >= 0.25) return 2;
  if (p >= 0.15) return 3;
  if (p >= 0.08) return 4;
  return 5;
}

export function outcomeOf(score: ScoreInput): Outcome {
  if (score.homeGoals > score.awayGoals) return "HOME";
  if (score.homeGoals < score.awayGoals) return "AWAY";
  return "DRAW";
}

export function probabilityOf(
  probabilities: ThreeWayProbability,
  outcome: Outcome,
): number {
  switch (outcome) {
    case "HOME":
      return probabilities.homeWinProbability;
    case "DRAW":
      return probabilities.drawProbability;
    case "AWAY":
      return probabilities.awayWinProbability;
  }
}

export function scorePrediction(
  prediction: ScoreInput,
  result: ScoreInput,
  probabilities?: ThreeWayProbability | null,
  options?: { double?: boolean },
): ScoreBreakdown {
  const predictedOutcome = outcomeOf(prediction);
  const outcome = outcomeOf(result);

  const winnerOk = predictedOutcome === outcome;
  const diffOk =
    prediction.homeGoals - prediction.awayGoals ===
    result.homeGoals - result.awayGoals;
  const exact =
    prediction.homeGoals === result.homeGoals &&
    prediction.awayGoals === result.awayGoals;
  const dist =
    Math.abs(prediction.homeGoals - result.homeGoals) +
    Math.abs(prediction.awayGoals - result.awayGoals);

  const winnerPoints = winnerOk ? 5 : 0;
  const goalDiffPoints = winnerOk && diffOk ? 2 : 0;
  const exactPoints = exact ? 3 : 0;
  const proximityPoints = exact ? 0 : Math.max(0, 2 - dist);
  const rarityBonus =
    winnerOk && probabilities
      ? getRarityBonus(probabilityOf(probabilities, outcome))
      : 0;

  const doubled = options?.double === true;
  const base =
    winnerPoints + goalDiffPoints + exactPoints + proximityPoints + rarityBonus;

  return {
    winnerPoints,
    goalDiffPoints,
    exactPoints,
    proximityPoints,
    rarityBonus,
    doubled,
    total: doubled ? base * 2 : base,
    exact,
    winnerOk,
    outcome,
    predictedOutcome,
  };
}

/**
 * Linhas do breakdown pós-jogo, no formato do SPEC §6:
 * "Vencedor +5 · Saldo +2 · Proximidade +1 · Zebra +4 · Total 12"
 */
export function breakdownParts(b: ScoreBreakdown): string[] {
  const parts: string[] = [];
  if (b.winnerPoints > 0) parts.push(`Vencedor +${b.winnerPoints}`);
  if (b.goalDiffPoints > 0) parts.push(`Saldo +${b.goalDiffPoints}`);
  if (b.exactPoints > 0) parts.push(`Exato +${b.exactPoints}`);
  if (b.proximityPoints > 0) parts.push(`Proximidade +${b.proximityPoints}`);
  if (b.rarityBonus > 0) parts.push(`Zebra +${b.rarityBonus}`);
  if (parts.length === 0) parts.push("Errou tudo");
  if (b.doubled && b.total > 0) parts.push("⚡ Dobra ×2");
  if (b.doubled && b.total === 0) parts.push("⚡ Dobra desperdiçada");
  parts.push(`Total ${b.total}`);
  return parts;
}
