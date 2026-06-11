import { describe, expect, it } from "vitest";

import { computeRoundAwards, type AwardPrediction } from "./awards";

const users = [
  { id: "ana", name: "Ana" },
  { id: "beto", name: "Beto" },
  { id: "caio", name: "Caio" },
];

// Rodada de 2 jogos: m1 terminou 2×1, m2 terminou 0×0.
const matches = [
  { id: "m1", homeScore: 2, awayScore: 1 },
  { id: "m2", homeScore: 0, awayScore: 0 },
];

const p = (
  userId: string,
  matchId: string,
  homeGoals: number,
  awayGoals: number,
): AwardPrediction => ({ userId, matchId, homeGoals, awayGoals });

const predictions = [
  // Ana crava os dois (10+10) → craque e cirurgiã.
  p("ana", "m1", 2, 1),
  p("ana", "m2", 0, 0),
  // Beto erra tudo com palpites otimistas (3×3, 4×2 = 12 gols).
  p("beto", "m1", 3, 3),
  p("beto", "m2", 4, 2),
  // Caio só palpita um jogo (não vale lanterna nem otimista).
  p("caio", "m1", 1, 0),
];

const award = (id: string) =>
  computeRoundAwards(users, matches, predictions).find((a) => a.id === id);

describe("computeRoundAwards", () => {
  it("craque = mais pontos; cirurgião = mais exatos", () => {
    expect(award("craque")?.winners).toEqual([
      { userId: "ana", name: "Ana", value: 20 },
    ]);
    expect(award("cirurgiao")?.winners[0]).toMatchObject({
      userId: "ana",
      value: 2,
    });
  });

  it("lanterna só entre quem palpitou tudo (Caio escapa por ausência)", () => {
    expect(award("lanterna")?.winners).toEqual([
      { userId: "beto", name: "Beto", value: 0 },
    ]);
  });

  it("otimista conta gols palpitados da cartela completa", () => {
    expect(award("otimista")?.winners[0]).toMatchObject({
      userId: "beto",
      value: 12,
    });
  });

  it("zebrólogo não sai sem snapshot (zebra zero pra todo mundo)", () => {
    expect(award("zebrologo")).toBeUndefined();
  });

  it("manada exige 3+ cartelas completas", () => {
    expect(award("manada")).toBeUndefined(); // só Ana e Beto fecharam
  });

  it("empate compartilha o prêmio", () => {
    const tied = computeRoundAwards(
      users.slice(0, 2),
      [{ id: "m1", homeScore: 1, awayScore: 0 }],
      [p("ana", "m1", 1, 0), p("beto", "m1", 1, 0)],
    ).find((a) => a.id === "craque");
    expect(tied?.winners.map((w) => w.userId).sort()).toEqual(["ana", "beto"]);
  });
});
