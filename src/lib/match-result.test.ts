import { describe, expect, it } from "vitest";

import {
  hasScoringResult,
  regulationNote,
  scoringResultOf,
} from "@/lib/match-result";

describe("scoringResultOf", () => {
  it("usa o regulamentar quando existe (mata-mata)", () => {
    expect(
      scoringResultOf({
        homeScore: 1,
        awayScore: 2,
        regulationHomeScore: 1,
        regulationAwayScore: 1,
      }),
    ).toEqual({ homeGoals: 1, awayGoals: 1 });
  });

  it("cai no placar final quando não há regulamentar (fase de grupos)", () => {
    expect(scoringResultOf({ homeScore: 2, awayScore: 0 })).toEqual({
      homeGoals: 2,
      awayGoals: 0,
    });
  });

  it("é null sem placar", () => {
    expect(scoringResultOf({ homeScore: null, awayScore: null })).toBeNull();
    expect(hasScoringResult({ homeScore: null, awayScore: null })).toBe(false);
  });
});

describe("regulationNote", () => {
  it("explica os pontos quando o final diverge do regulamentar", () => {
    // wc99 Noruega × Inglaterra: 1–2 no fim, 1–1 no tempo normal.
    expect(
      regulationNote({
        homeScore: 1,
        awayScore: 2,
        regulationHomeScore: 1,
        regulationAwayScore: 1,
      }),
    ).toBe("pontua pelo tempo normal: 1–1");
  });

  it("é null quando final == regulamentar (decidido nos 90')", () => {
    expect(
      regulationNote({
        homeScore: 2,
        awayScore: 1,
        regulationHomeScore: 2,
        regulationAwayScore: 1,
      }),
    ).toBeNull();
  });

  it("é null na fase de grupos (sem regulamentar)", () => {
    expect(regulationNote({ homeScore: 3, awayScore: 0 })).toBeNull();
  });
});
