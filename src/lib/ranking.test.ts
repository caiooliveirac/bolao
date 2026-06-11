import { describe, expect, it } from "vitest";

import {
  computeStandings,
  type RankingMatch,
  type RankingPrediction,
  type RankingUser,
} from "./ranking";

const users: RankingUser[] = [
  { id: "ana", name: "Ana" },
  { id: "bia", name: "Bia" },
  { id: "caio", name: "Caio" },
];

// Dois jogos encerrados (rodadas 1 e 2) + um sem palpites.
const matches: RankingMatch[] = [
  { id: "m1", round: 1, homeScore: 2, awayScore: 1 },
  {
    id: "m2",
    round: 2,
    homeScore: 0,
    awayScore: 1,
    probabilities: {
      homeWinProbability: 0.62,
      drawProbability: 0.22,
      awayWinProbability: 0.16,
    },
  },
  { id: "m3", round: 2, homeScore: 3, awayScore: 0 },
];

const predictions: RankingPrediction[] = [
  // Ana: exato no m1 (10) + exato com zebra no m2 (10 + 3) = 23
  { userId: "ana", matchId: "m1", homeGoals: 2, awayGoals: 1 },
  { userId: "ana", matchId: "m2", homeGoals: 0, awayGoals: 1 },
  // Bia: vencedor + saldo no m1 (5+2=7) + erro no m2 (0) = 7
  { userId: "bia", matchId: "m1", homeGoals: 1, awayGoals: 0 },
  { userId: "bia", matchId: "m2", homeGoals: 2, awayGoals: 0 },
];

describe("computeStandings", () => {
  it("ordena por total, conta exatos/vencedores e posiciona", () => {
    const [primeiro, segundo, terceiro] = computeStandings(
      users,
      matches,
      predictions,
    );

    expect(primeiro).toMatchObject({
      userId: "ana",
      total: 23,
      exacts: 2,
      winners: 2,
      played: 2,
      rarityPoints: 3,
      position: 1,
    });
    expect(segundo).toMatchObject({
      userId: "bia",
      total: 7,
      exacts: 0,
      winners: 1,
      position: 2,
    });
    expect(terceiro).toMatchObject({
      userId: "caio",
      total: 0,
      played: 0,
      position: 3,
    });
  });

  it("filtra por rodada", () => {
    const rodada1 = computeStandings(users, matches, predictions, 1);
    expect(rodada1[0]).toMatchObject({ userId: "ana", total: 10 });
    expect(rodada1[1]).toMatchObject({ userId: "bia", total: 7 });

    const rodada2 = computeStandings(users, matches, predictions, 2);
    expect(rodada2[0]).toMatchObject({ userId: "ana", total: 13 });
    expect(rodada2.find((r) => r.userId === "bia")?.total).toBe(0);
  });

  it("empate total compartilha posição", () => {
    const empate = computeStandings(
      [
        { id: "x", name: "Xa" },
        { id: "y", name: "Ya" },
        { id: "z", name: "Za" },
      ],
      [{ id: "m", round: 1, homeScore: 1, awayScore: 0 }],
      [
        { userId: "x", matchId: "m", homeGoals: 1, awayGoals: 0 },
        { userId: "y", matchId: "m", homeGoals: 1, awayGoals: 0 },
        { userId: "z", matchId: "m", homeGoals: 0, awayGoals: 1 },
      ],
    );
    expect(empate.map((r) => r.position)).toEqual([1, 1, 3]);
  });

  it("ignora palpites de jogos não encerrados/inexistentes", () => {
    const rows = computeStandings(users, matches, [
      { userId: "ana", matchId: "inexistente", homeGoals: 1, awayGoals: 0 },
    ]);
    expect(rows[0].played).toBe(0);
    expect(rows[0].total).toBe(0);
  });
});
