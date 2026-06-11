import { describe, expect, it } from "vitest";

import {
  betOutcome,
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
