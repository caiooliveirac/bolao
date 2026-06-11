import { describe, expect, it } from "vitest";

import { getRarityBonus } from "@/lib/scoring";

import {
  DIFFICULTY_PRESETS,
  difficultyLabel,
  PRESET_EQUILIBRADO,
  presetById,
} from "./presets";

describe("presets manuais (Provider 1)", () => {
  it("são exatamente 7 (SPEC §5)", () => {
    expect(DIFFICULTY_PRESETS).toHaveLength(7);
  });

  it("todas as probabilidades somam 1", () => {
    for (const p of DIFFICULTY_PRESETS) {
      const sum =
        p.probabilities.homeWinProbability +
        p.probabilities.drawProbability +
        p.probabilities.awayWinProbability;
      expect(sum, p.id).toBeCloseTo(1, 9);
    }
  });

  it("equilibrado usa a âncora do spec original (0.36/0.28/0.36)", () => {
    expect(PRESET_EQUILIBRADO.probabilities).toEqual({
      homeWinProbability: 0.36,
      drawProbability: 0.28,
      awayWinProbability: 0.36,
    });
  });

  it("presets de casa e fora são espelhados", () => {
    for (const side of ["leve", "forte", "absurdo"]) {
      const casa = presetById(`casa-${side}`)!.probabilities;
      const fora = presetById(`fora-${side}`)!.probabilities;
      expect(casa.homeWinProbability).toBe(fora.awayWinProbability);
      expect(casa.awayWinProbability).toBe(fora.homeWinProbability);
      expect(casa.drawProbability).toBe(fora.drawProbability);
    }
  });

  it("critério de pronto da Fase 4: zebra contra favorito absurdo rende +5", () => {
    // Admin marca "Visitante favorito absurdo"; mandante vence (1×0):
    // a probabilidade do resultado ocorrido precisa cair na faixa do +5.
    const preset = presetById("fora-absurdo")!;
    expect(getRarityBonus(preset.probabilities.homeWinProbability)).toBe(5);
    const casa = presetById("casa-absurdo")!;
    expect(getRarityBonus(casa.probabilities.awayWinProbability)).toBe(5);
  });

  it("rótulos seguem o vocabulário permitido (nunca 'odds'/'aposta')", () => {
    for (const p of DIFFICULTY_PRESETS) {
      expect(p.label.toLowerCase()).not.toMatch(/odds|aposta|cota/);
    }
  });
});

describe("difficultyLabel (probabilidades arbitrárias)", () => {
  it.each([
    [{ homeWinProbability: 0.36, drawProbability: 0.28, awayWinProbability: 0.36 }, "Jogo equilibrado"],
    [{ homeWinProbability: 0.45, drawProbability: 0.28, awayWinProbability: 0.27 }, "Mandante favorito leve"],
    [{ homeWinProbability: 0.16, drawProbability: 0.22, awayWinProbability: 0.62 }, "Visitante favorito forte"],
    [{ homeWinProbability: 0.07, drawProbability: 0.14, awayWinProbability: 0.79 }, "Visitante favorito absurdo"],
  ])("%o → %s", (probs, label) => {
    expect(difficultyLabel(probs)).toBe(label);
  });
});
