import { describe, expect, it } from "vitest";

import { DIFFICULTY_PRESETS } from "@/lib/difficulty/presets";

import {
  MAX_GOALS,
  exactScoreProbability,
  lambdasFromThreeWay,
  poissonPmf,
  threeWayFromLambdas,
} from "./probability";

describe("poissonPmf", () => {
  it("P(0) = e^-λ", () => {
    expect(poissonPmf(1.3, 0)).toBeCloseTo(Math.exp(-1.3), 12);
  });

  it("massa total ≈ 1 até MAX_GOALS (truncamento desprezível)", () => {
    for (const lambda of [0.4, 1.2, 2.5, 4.0]) {
      let sum = 0;
      for (let k = 0; k <= MAX_GOALS; k++) sum += poissonPmf(lambda, k);
      expect(sum).toBeGreaterThan(0.999);
      expect(sum).toBeLessThanOrEqual(1);
    }
  });
});

describe("threeWayFromLambdas", () => {
  it("λ iguais → vitórias simétricas somando 1", () => {
    const p = threeWayFromLambdas(1.2, 1.2);
    expect(p.homeWinProbability).toBeCloseTo(p.awayWinProbability, 9);
    expect(
      p.homeWinProbability + p.drawProbability + p.awayWinProbability,
    ).toBeCloseTo(1, 9);
  });

  it("mais gols esperados em casa → mandante favorito", () => {
    const p = threeWayFromLambdas(2.2, 0.6);
    expect(p.homeWinProbability).toBeGreaterThan(0.6);
    expect(p.awayWinProbability).toBeLessThan(0.15);
  });
});

describe("lambdasFromThreeWay (inversão 1X2 → gols esperados)", () => {
  it("round-trip em todos os presets dentro de 0.05", () => {
    for (const preset of DIFFICULTY_PRESETS) {
      const lambdas = lambdasFromThreeWay(preset.probabilities);
      const q = threeWayFromLambdas(lambdas.home, lambdas.away);
      expect(
        Math.abs(q.homeWinProbability - preset.probabilities.homeWinProbability),
        `${preset.id}: casa`,
      ).toBeLessThan(0.05);
      expect(
        Math.abs(q.awayWinProbability - preset.probabilities.awayWinProbability),
        `${preset.id}: fora`,
      ).toBeLessThan(0.05);
    }
  });

  it("equilibrado fecha justo (empate 0.28 é atingível no Poisson)", () => {
    const p = DIFFICULTY_PRESETS[0].probabilities;
    const lambdas = lambdasFromThreeWay(p);
    const q = threeWayFromLambdas(lambdas.home, lambdas.away);
    expect(q.homeWinProbability).toBeCloseTo(p.homeWinProbability, 2);
    expect(q.drawProbability).toBeCloseTo(p.drawProbability, 1);
    expect(lambdas.home).toBeCloseTo(lambdas.away, 1);
  });

  it("favorito absurdo → λ do favorito bem maior que o do azarão", () => {
    const lambdas = lambdasFromThreeWay({
      homeWinProbability: 0.79,
      drawProbability: 0.14,
      awayWinProbability: 0.07,
    });
    expect(lambdas.home).toBeGreaterThan(lambdas.away + 1);
  });

  it("é determinístico (memo)", () => {
    const p = DIFFICULTY_PRESETS[1].probabilities;
    expect(lambdasFromThreeWay(p)).toEqual(lambdasFromThreeWay(p));
  });
});

describe("exactScoreProbability", () => {
  it("é o produto dos PMFs", () => {
    expect(exactScoreProbability(1.2, 0.8, 1, 1)).toBeCloseTo(
      poissonPmf(1.2, 1) * poissonPmf(0.8, 1),
      12,
    );
  });

  it("matriz inteira soma ≈ 1", () => {
    let sum = 0;
    for (let h = 0; h <= MAX_GOALS; h++)
      for (let a = 0; a <= MAX_GOALS; a++)
        sum += exactScoreProbability(1.4, 1.1, h, a);
    expect(sum).toBeGreaterThan(0.999);
  });

  it("placar maluco tem chance minúscula", () => {
    expect(exactScoreProbability(1.2, 1.2, 7, 7)).toBeLessThan(0.0001);
  });
});
