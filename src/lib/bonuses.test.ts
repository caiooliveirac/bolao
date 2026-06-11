import { describe, expect, it } from "vitest";

import {
  bonusPointsByUser,
  computeRoundBonuses,
  EARLY_BIRD_POINTS,
  MISSION_POINTS,
  MISSIONS,
  missionForRound,
  type BonusMatch,
  type BonusPrediction,
} from "./bonuses";

const KICKOFF = new Date("2026-06-15T18:00:00Z");
const hoursBefore = (h: number) =>
  new Date(KICKOFF.getTime() - h * 60 * 60 * 1000);

const match = (
  id: string,
  round: number,
  finished = true,
  homeScore: number | null = 1,
  awayScore: number | null = 0,
  probabilities: BonusMatch["probabilities"] = null,
): BonusMatch => ({
  id,
  round,
  kickoffAt: KICKOFF,
  finished,
  homeScore: finished ? homeScore : null,
  awayScore: finished ? awayScore : null,
  probabilities,
});

const pred = (
  userId: string,
  matchId: string,
  homeGoals: number,
  awayGoals: number,
  hoursEarly = 48,
  isDouble = false,
): BonusPrediction => ({
  userId,
  matchId,
  homeGoals,
  awayGoals,
  updatedAt: hoursBefore(hoursEarly),
  isDouble,
});

describe("missionForRound — rotação determinística", () => {
  it("rodada R usa MISSIONS[(R−1) % len], igual para todos", () => {
    expect(missionForRound(1).id).toBe("caca-zebra");
    expect(missionForRound(2).id).toBe("presenca-total");
    expect(missionForRound(3).id).toBe("na-mosca");
    expect(missionForRound(4).id).toBe("vidente");
    expect(missionForRound(5).id).toBe(MISSIONS[0].id); // dá a volta
  });
});

describe("computeRoundBonuses — crédito só com rodada completa", () => {
  it("rodada com jogo pendente não credita nada", () => {
    const bonuses = computeRoundBonuses(
      ["ana"],
      [match("m1", 2), match("m2", 2, false)],
      [pred("ana", "m1", 1, 0), pred("ana", "m2", 1, 0)],
    );
    expect(bonuses.get("ana")).toEqual([]);
  });

  it("presença total (rodada 2): pontuou em todos → +3; zerou um → nada", () => {
    const matches = [match("m1", 2), match("m2", 2, true, 0, 3)];
    const bonuses = computeRoundBonuses(
      ["ana", "beto"],
      matches,
      [
        // Ana pontua nos dois (proximidade no m2).
        pred("ana", "m1", 1, 0),
        pred("ana", "m2", 0, 2),
        // Beto zera o m2 (palpite distante).
        pred("beto", "m1", 1, 0),
        pred("beto", "m2", 3, 0),
      ],
    );
    const ana = bonuses.get("ana")![0];
    expect(ana.missionDone).toBe(true);
    expect(ana.points).toBe(MISSION_POINTS + EARLY_BIRD_POINTS);
    expect(bonuses.get("beto")![0]?.missionDone ?? false).toBe(false);
  });

  it("caça à zebra (rodada 1): bônus de zebra cumpre a missão", () => {
    const zebraProbs = {
      homeWinProbability: 0.07,
      drawProbability: 0.14,
      awayWinProbability: 0.79,
    };
    const bonuses = computeRoundBonuses(
      ["ana"],
      [match("m1", 1, true, 1, 0, zebraProbs)],
      [pred("ana", "m1", 1, 0)], // acertou o zebrão da casa
    );
    expect(bonuses.get("ana")![0].missionDone).toBe(true);
  });
});

describe("computeRoundBonuses — early bird", () => {
  it("todos os palpites com 24h+ → +1; um em cima da hora → perde", () => {
    const matches = [match("m1", 1), match("m2", 1)];
    const bonuses = computeRoundBonuses(
      ["cedo", "tarde"],
      matches,
      [
        pred("cedo", "m1", 0, 2, 30),
        pred("cedo", "m2", 0, 2, 25),
        pred("tarde", "m1", 0, 2, 30),
        pred("tarde", "m2", 0, 2, 23), // editou com 23h — perde o selo
      ],
    );
    expect(bonuses.get("cedo")![0]?.earlyBird).toBe(true);
    expect(bonuses.get("tarde")![0]?.earlyBird ?? false).toBe(false);
  });

  it("sem palpite em um jogo da rodada → sem early bird", () => {
    const bonuses = computeRoundBonuses(
      ["ana"],
      [match("m1", 1), match("m2", 1)],
      [pred("ana", "m1", 1, 0, 48)],
    );
    expect(bonuses.get("ana")![0]?.earlyBird ?? false).toBe(false);
  });
});

describe("bonusPointsByUser", () => {
  it("soma tudo ou filtra por rodada", () => {
    const matches = [match("m1", 1), match("m2", 2)];
    const bonuses = computeRoundBonuses(
      ["ana"],
      matches,
      [pred("ana", "m1", 1, 0, 48), pred("ana", "m2", 1, 0, 48)],
    );
    // Rodada 1 (caça-zebra sem snapshot → só early +1); rodada 2
    // (presença total cumprida + early) → +4.
    expect(bonusPointsByUser(bonuses).get("ana")).toBe(5);
    expect(bonusPointsByUser(bonuses, 2).get("ana")).toBe(4);
  });
});
