import { describe, expect, it } from "vitest";

import type { Match } from "@/generated/prisma/client";

import { PRESET_EQUILIBRADO } from "./presets";
import { DRAW_PROBABILITY, eloProbabilities } from "./providers/elo";
import { parseExternalPrediction } from "./providers/external";
import { resolveDifficulty } from "./resolve";
import type { DifficultyProvider } from "./types";

const match = {
  id: "wc01",
  homeTeam: "México",
  awayTeam: "África do Sul",
  kickoffAt: new Date("2026-06-11T19:00:00Z"),
} as Match;

describe("Provider 2 — Elo (fórmula do SPEC §5)", () => {
  it("elos iguais → vitórias iguais, empate fixo 0.26", () => {
    const p = eloProbabilities(1800, 1800);
    expect(p.drawProbability).toBe(DRAW_PROBABILITY);
    expect(p.homeWinProbability).toBeCloseTo(0.37, 9);
    expect(p.awayWinProbability).toBeCloseTo(0.37, 9);
  });

  it("600 pontos de vantagem → expectedScore 10/11, normalizado", () => {
    const p = eloProbabilities(2000, 1400);
    const expected = 1 / (1 + Math.pow(10, -1)); // 0.9090…
    expect(p.homeWinProbability).toBeCloseTo(expected * 0.74, 9);
    expect(
      p.homeWinProbability + p.drawProbability + p.awayWinProbability,
    ).toBeCloseTo(1, 9);
  });

  it("é simétrico: inverter elos espelha as probabilidades", () => {
    const a = eloProbabilities(1900, 1600);
    const b = eloProbabilities(1600, 1900);
    expect(a.homeWinProbability).toBeCloseTo(b.awayWinProbability, 9);
  });
});

describe("Provider 3 — externo (contrato + falhas)", () => {
  it("aceita resposta válida e normaliza para somar 1", () => {
    const p = parseExternalPrediction({
      homeWinProbability: 0.5,
      drawProbability: 0.25,
      awayWinProbability: 0.26,
    });
    expect(p).not.toBeNull();
    expect(
      p!.homeWinProbability + p!.drawProbability + p!.awayWinProbability,
    ).toBeCloseTo(1, 9);
  });

  it.each([
    [null],
    ["texto"],
    [{ homeWinProbability: 0.9 }],
    [{ homeWinProbability: 0.9, drawProbability: 0.5, awayWinProbability: 0.4 }],
    [{ homeWinProbability: -0.1, drawProbability: 0.5, awayWinProbability: 0.6 }],
  ])("payload inválido %o → null (nunca quebra)", (payload) => {
    expect(parseExternalPrediction(payload)).toBeNull();
  });
});

describe("cadeia de fallback (SPEC §5 — nunca quebra)", () => {
  const provider = (
    result: "throws" | "null" | "ok",
    source: DifficultyProvider["source"] = "EXTERNAL_PREDICTION",
  ): DifficultyProvider => ({
    source,
    async getProbabilities() {
      if (result === "throws") throw new Error("provider caiu");
      if (result === "null") return null;
      return {
        homeWinProbability: 0.6,
        drawProbability: 0.2,
        awayWinProbability: 0.2,
      };
    },
  });

  it("provider que lança exceção não derruba a cadeia", async () => {
    const resolved = await resolveDifficulty(match, [
      provider("throws"),
      provider("ok", "ELO"),
    ]);
    expect(resolved.source).toBe("ELO");
    expect(resolved.homeWinProbability).toBe(0.6);
  });

  it("todos falhando → preset equilibrado com confiança LOW", async () => {
    const resolved = await resolveDifficulty(match, [
      provider("throws"),
      provider("null"),
    ]);
    expect(resolved.source).toBe("MANUAL");
    expect(resolved.confidence).toBe("LOW");
    expect(resolved.homeWinProbability).toBe(
      PRESET_EQUILIBRADO.probabilities.homeWinProbability,
    );
  });

  it("sem provider nenhum → equilibrado direto", async () => {
    const resolved = await resolveDifficulty(match, []);
    expect(resolved.notes).toContain("equilibrado");
  });

  it("primeiro provider que responde vence", async () => {
    const resolved = await resolveDifficulty(match, [
      provider("null", "ELO"),
      provider("ok"),
    ]);
    expect(resolved.source).toBe("EXTERNAL_PREDICTION");
  });
});
