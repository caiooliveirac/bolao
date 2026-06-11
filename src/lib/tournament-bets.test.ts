import { describe, expect, it } from "vitest";

import {
  betMultiplier,
  betOutcome,
  betWindowBoundaries,
  isTournamentLocked,
  tournamentPointsByUser,
} from "./tournament-bets";

describe("betOutcome", () => {
  it("campeão certo +25; campeão que virou vice +10; erro 0", () => {
    const results = { CHAMPION: "Brasil", RUNNER_UP: "França" };
    expect(
      betOutcome({ type: "CHAMPION", value: "Brasil" }, results),
    ).toMatchObject({ points: 25, hit: "full" });
    expect(
      betOutcome({ type: "CHAMPION", value: "França" }, results),
    ).toMatchObject({ points: 10, hit: "vice" });
    expect(
      betOutcome({ type: "CHAMPION", value: "Alemanha" }, results),
    ).toMatchObject({ points: 0, hit: null });
  });

  it("artilheiro compara sem caixa nem espaços sobrando", () => {
    const results = { TOP_SCORER: "Kylian Mbappé" };
    expect(
      betOutcome({ type: "TOP_SCORER", value: "  kylian mbappé " }, results),
    ).toMatchObject({ points: 15, hit: "full" });
  });

  it("sem resultado oficial → aposta ainda vale 0 (aguardando)", () => {
    expect(
      betOutcome({ type: "BEST_DEFENSE", value: "Argentina" }, {}),
    ).toMatchObject({ points: 0, hit: null });
  });
});

describe("tournamentPointsByUser", () => {
  it("soma por usuário e omite quem não pontuou", () => {
    const points = tournamentPointsByUser(
      [
        { userId: "ana", type: "CHAMPION", value: "Brasil" },
        { userId: "ana", type: "TOP_SCORER", value: "Vini Jr" },
        { userId: "beto", type: "CHAMPION", value: "Alemanha" },
      ],
      { CHAMPION: "Brasil", TOP_SCORER: "Vini Jr" },
    );
    expect(points.get("ana")).toBe(40);
    expect(points.has("beto")).toBe(false);
  });
});

describe("isTournamentLocked", () => {
  const kickoff = new Date("2026-06-11T16:00:00Z");
  it("antes do primeiro jogo aberto; depois travado; sem jogos aberto", () => {
    expect(isTournamentLocked(kickoff, new Date("2026-06-10T00:00:00Z"))).toBe(
      false,
    );
    expect(isTournamentLocked(kickoff, new Date("2026-06-11T16:00:00Z"))).toBe(
      true,
    );
    expect(isTournamentLocked(null, new Date())).toBe(false);
  });
});

describe("janelas de antecedência (decisão #40)", () => {
  const matches = [
    { round: 1, kickoffAt: new Date("2026-06-11T19:00:00Z") },
    { round: 1, kickoffAt: new Date("2026-06-12T02:00:00Z") },
    { round: 2, kickoffAt: new Date("2026-06-18T16:00:00Z") },
    { round: 3, kickoffAt: new Date("2026-06-24T19:00:00Z") },
    { round: 3, kickoffAt: new Date("2026-06-28T02:00:00Z") },
    // mata-mata (round null) não mexe nas janelas nem na trava
    { round: null, kickoffAt: new Date("2026-07-19T19:00:00Z") },
  ];
  const boundaries = betWindowBoundaries(matches);

  it("fronteiras: 1º jogo, 1ª da 2ª rodada, 1ª da 3ª; trava no último da fase de grupos", () => {
    expect(boundaries.drops.map((d) => d.toISOString())).toEqual([
      "2026-06-11T19:00:00.000Z",
      "2026-06-18T16:00:00.000Z",
      "2026-06-24T19:00:00.000Z",
    ]);
    expect(boundaries.lockAt?.toISOString()).toBe("2026-06-28T02:00:00.000Z");
  });

  it("multiplicador cai a cada rodada que começa", () => {
    expect(betMultiplier(new Date("2026-06-10T00:00:00Z"), boundaries)).toBe(1);
    expect(betMultiplier(new Date("2026-06-11T19:00:00Z"), boundaries)).toBe(0.75);
    expect(betMultiplier(new Date("2026-06-20T00:00:00Z"), boundaries)).toBe(0.5);
    expect(betMultiplier(new Date("2026-06-25T00:00:00Z"), boundaries)).toBe(0.25);
    // depois da trava, quem editou por último na 3ª rodada segue ×0.25
    expect(betMultiplier(new Date("2026-07-01T00:00:00Z"), boundaries)).toBe(0.25);
  });

  it("sem jogos de fase de grupos → sem fronteiras, nunca trava", () => {
    const empty = betWindowBoundaries([
      { round: null, kickoffAt: new Date("2026-07-19T19:00:00Z") },
    ]);
    expect(empty.drops).toEqual([]);
    expect(empty.lockAt).toBeNull();
    expect(isTournamentLocked(empty.lockAt)).toBe(false);
    expect(betMultiplier(new Date(), empty)).toBe(1);
  });

  it("betOutcome aplica multiplicador com arredondamento", () => {
    const results = { CHAMPION: "Brasil", RUNNER_UP: "França" };
    expect(
      betOutcome({ type: "CHAMPION", value: "Brasil" }, results, 0.75),
    ).toMatchObject({ points: 19 });
    expect(
      betOutcome({ type: "CHAMPION", value: "França" }, results, 0.5),
    ).toMatchObject({ points: 5, hit: "vice" });
    expect(
      betOutcome({ type: "TOP_SCORER", value: "Vini Jr" }, { TOP_SCORER: "Vini Jr" }, 0.25),
    ).toMatchObject({ points: 4 });
  });

  it("tournamentPointsByUser pondera cada aposta pelo seu updatedAt", () => {
    const points = tournamentPointsByUser(
      [
        {
          userId: "ana",
          type: "CHAMPION",
          value: "Brasil",
          updatedAt: new Date("2026-06-10T00:00:00Z"), // antes da Copa ×1
        },
        {
          userId: "beto",
          type: "CHAMPION",
          value: "Brasil",
          updatedAt: new Date("2026-06-20T00:00:00Z"), // 2ª rodada ×0.5
        },
      ],
      { CHAMPION: "Brasil" },
      boundaries,
    );
    expect(points.get("ana")).toBe(25);
    expect(points.get("beto")).toBe(13);
  });

  it("sem boundaries/updatedAt vale cheio (compatível com dados antigos)", () => {
    const points = tournamentPointsByUser(
      [{ userId: "ana", type: "CHAMPION", value: "Brasil" }],
      { CHAMPION: "Brasil" },
    );
    expect(points.get("ana")).toBe(25);
  });
});
