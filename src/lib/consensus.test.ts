import { describe, expect, it } from "vitest";

import {
  computeConsensus,
  consensusPrediction,
  median,
  type ConsensusMatch,
  type ConsensusPrediction,
} from "./consensus";

const match = (
  id: string,
  round: number,
  homeScore: number,
  awayScore: number,
): ConsensusMatch => ({ id, round, homeScore, awayScore });

const pred = (
  userId: string,
  matchId: string,
  homeGoals: number,
  awayGoals: number,
): ConsensusPrediction => ({ userId, matchId, homeGoals, awayGoals });

describe("median", () => {
  it("ímpar pega o central; par arredonda a média (meio sobe)", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2])).toBe(2); // 1.5 → 2
    expect(median([0, 0, 2, 2])).toBe(1);
    expect(median([5])).toBe(5);
  });
});

describe("consensusPrediction", () => {
  it("mediana por eixo (casa e fora independentes)", () => {
    expect(
      consensusPrediction([
        { homeGoals: 1, awayGoals: 0 },
        { homeGoals: 2, awayGoals: 0 },
        { homeGoals: 4, awayGoals: 3 },
      ]),
    ).toEqual({ homeGoals: 2, awayGoals: 0 });
  });

  it("menos de 2 palpites não é consenso", () => {
    expect(consensusPrediction([{ homeGoals: 1, awayGoals: 0 }])).toBeNull();
    expect(consensusPrediction([])).toBeNull();
  });
});

describe("computeConsensus", () => {
  const matches = [match("m1", 1, 2, 0), match("m2", 2, 1, 1)];
  const predictions = [
    // m1: medianas 2×0 → exato (10 pts)
    pred("ana", "m1", 2, 0),
    pred("beto", "m1", 2, 1),
    pred("caio", "m1", 1, 0),
    // m2: só 1 palpite → fora do consenso
    pred("ana", "m2", 1, 1),
  ];

  it("pontua a mediana como um usuário comum", () => {
    const row = computeConsensus(matches, predictions);
    expect(row).toEqual({ total: 10, exacts: 1, winners: 1, played: 1 });
  });

  it("filtra por rodada", () => {
    expect(computeConsensus(matches, predictions, 2)).toBeNull();
    expect(computeConsensus(matches, predictions, 1)?.total).toBe(10);
  });

  it("sem palpites suficientes em nenhum jogo → null", () => {
    expect(computeConsensus(matches, [pred("ana", "m1", 1, 0)])).toBeNull();
  });
});
