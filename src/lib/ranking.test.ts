import { describe, expect, it } from "vitest";

import {
  buildRankingRoundSnapshots,
  computeStandings,
  parseRankingRoundKey,
  roundChampions,
  standingsDelta,
  type RankingRoundKey,
  type RankingMatch,
  type RankingPrediction,
  type RankingUser,
} from "./ranking";
import { BRACKET } from "./bracket";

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
  it("prefere o placar dos 90 minutos quando disponível", () => {
    const rows = computeStandings(
      [{ id: "ana", name: "Ana" }],
      [
        {
          id: "mata-1",
          round: null,
          homeScore: 2,
          awayScore: 1,
          regulationHomeScore: 1,
          regulationAwayScore: 1,
        },
      ],
      [{ userId: "ana", matchId: "mata-1", homeGoals: 1, awayGoals: 1 }],
    );

    expect(rows[0]).toMatchObject({
      total: 10,
      exacts: 1,
      winners: 1,
      played: 1,
    });
  });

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

describe("roundChampions", () => {
  it("só premia rodadas completas (encerrados == total da rodada)", () => {
    // rodada 1 completa (1 de 1); rodada 2 incompleta (2 de 3)
    const champions = roundChampions(
      users,
      matches,
      predictions,
      new Map([
        [1, 1],
        [2, 3],
      ]),
    );
    expect(champions.has("ana")).toBe(true); // campeã da rodada 1
    expect(champions.size).toBe(1); // rodada 2 ainda não conta
  });

  it("empate no topo compartilha o título; quem não jogou não leva", () => {
    const champions = roundChampions(
      users,
      [{ id: "m1", round: 1, homeScore: 1, awayScore: 0 }],
      [
        { userId: "ana", matchId: "m1", homeGoals: 1, awayGoals: 0 },
        { userId: "bia", matchId: "m1", homeGoals: 1, awayGoals: 0 },
      ],
      new Map([[1, 1]]),
    );
    expect(champions.has("ana")).toBe(true);
    expect(champions.has("bia")).toBe(true);
    expect(champions.has("caio")).toBe(false); // played 0
  });
});

describe("standingsDelta", () => {
  it("Δ positivo subiu, negativo caiu", () => {
    const before = computeStandings(users, [matches[0]], predictions);
    const after = computeStandings(users, matches, predictions);
    const deltas = standingsDelta(after, before);
    // Ana era 1ª e segue 1ª; Bia era 2ª e segue 2ª — Δ 0.
    expect(deltas.get("ana")).toBe(0);
    expect(deltas.get("bia")).toBe(0);

    // Invertendo: antes Bia na frente → Ana subiu 1, Bia caiu 1.
    const swapped = before.map((r) =>
      r.userId === "ana"
        ? { ...r, position: 2 }
        : r.userId === "bia"
          ? { ...r, position: 1 }
          : r,
    );
    const moved = standingsDelta(after, swapped);
    expect(moved.get("ana")).toBe(1);
    expect(moved.get("bia")).toBe(-1);
  });

  it("sem base de comparação (ninguém pontuou antes) → null", () => {
    const empty = computeStandings(users, [], predictions);
    const after = computeStandings(users, matches, predictions);
    const deltas = standingsDelta(after, empty);
    expect(deltas.get("ana")).toBeNull();
  });
});

describe("buildRankingRoundSnapshots", () => {
  it("organiza a sequência de rodadas incluindo o mata-mata", () => {
    const snapshots = buildRankingRoundSnapshots([
      { id: "g1", round: 1, status: "FINISHED" },
      { id: "g2", round: 2, status: "FINISHED" },
      { id: "g3", round: 3, status: "SCHEDULED" },
      ...BRACKET.filter((node) => node.round === "R32").map((node) => ({
        id: node.id,
        round: null,
        status: "FINISHED" as const,
      })),
    ]);

    expect(snapshots.map((snapshot) => snapshot.key)).toEqual([
      "1",
      "2",
      "3",
      "r32",
      "r16",
      "qf",
      "sf",
      "final",
    ]);
    expect(snapshots.find((snapshot) => snapshot.key === "r32")).toMatchObject({
      tabLabel: "16-avos",
      title: "16-avos de final",
      matchCount: 16,
      complete: true,
    });
    expect(snapshots.find((snapshot) => snapshot.key === "r16")).toMatchObject({
      complete: false,
      matchCount: 0,
    });
  });

  it("rejeita rodadas inválidas no parser", () => {
    expect(parseRankingRoundKey("1")).toBe("1");
    expect(parseRankingRoundKey("r16")).toBe("r16");
    expect(parseRankingRoundKey("xpto")).toBeUndefined();
  });
});
