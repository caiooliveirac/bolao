import type { ThreeWayProbability } from "@/lib/scoring";

/**
 * Provider 1 — Manual (MVP). 7 presets que o admin escolhe por jogo,
 * interpolando as âncoras do SPEC (equilibrado 0.36/0.28/0.36 até
 * favorito absurdo). No absurdo o azarão fica em 0.07 — e não 0.08 —
 * para o bônus de zebra atingir +5 (ver DECISIONS.md #18).
 */
export interface DifficultyPreset {
  id: string;
  /** Rótulo qualitativo exibido ao usuário (SPEC §7: nunca "odds"). */
  label: string;
  probabilities: ThreeWayProbability;
}

export const DIFFICULTY_PRESETS: DifficultyPreset[] = [
  {
    id: "equilibrado",
    label: "Jogo equilibrado",
    probabilities: {
      homeWinProbability: 0.36,
      drawProbability: 0.28,
      awayWinProbability: 0.36,
    },
  },
  {
    id: "casa-leve",
    label: "Mandante favorito leve",
    probabilities: {
      homeWinProbability: 0.45,
      drawProbability: 0.28,
      awayWinProbability: 0.27,
    },
  },
  {
    id: "casa-forte",
    label: "Mandante favorito forte",
    probabilities: {
      homeWinProbability: 0.62,
      drawProbability: 0.22,
      awayWinProbability: 0.16,
    },
  },
  {
    id: "casa-absurdo",
    label: "Mandante favorito absurdo",
    probabilities: {
      homeWinProbability: 0.79,
      drawProbability: 0.14,
      awayWinProbability: 0.07,
    },
  },
  {
    id: "fora-leve",
    label: "Visitante favorito leve",
    probabilities: {
      homeWinProbability: 0.27,
      drawProbability: 0.28,
      awayWinProbability: 0.45,
    },
  },
  {
    id: "fora-forte",
    label: "Visitante favorito forte",
    probabilities: {
      homeWinProbability: 0.16,
      drawProbability: 0.22,
      awayWinProbability: 0.62,
    },
  },
  {
    id: "fora-absurdo",
    label: "Visitante favorito absurdo",
    probabilities: {
      homeWinProbability: 0.07,
      drawProbability: 0.14,
      awayWinProbability: 0.79,
    },
  },
];

export const PRESET_EQUILIBRADO = DIFFICULTY_PRESETS[0];

export function presetById(id: string): DifficultyPreset | undefined {
  return DIFFICULTY_PRESETS.find((p) => p.id === id);
}

/**
 * Rótulo qualitativo derivado de probabilidades arbitrárias (snapshots
 * de Elo/externo não vêm de preset). Vocabulário do SPEC §7.
 */
export function difficultyLabel(p: ThreeWayProbability): string {
  const favoriteProb = Math.max(p.homeWinProbability, p.awayWinProbability);
  const side =
    p.homeWinProbability >= p.awayWinProbability ? "Mandante" : "Visitante";
  if (favoriteProb < 0.4) return "Jogo equilibrado";
  if (favoriteProb < 0.55) return `${side} favorito leve`;
  if (favoriteProb < 0.7) return `${side} favorito forte`;
  return `${side} favorito absurdo`;
}
