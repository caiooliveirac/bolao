import { describe, expect, it } from "vitest";

import { computeMatchRoasts, type RoastMatch, type RoastPrediction } from "@/lib/roasts";

const users = [
  { id: "u1", name: "Ana" },
  { id: "u2", name: "Bruno" },
  { id: "u3", name: "Caio" },
];

const match = (
  id: string,
  homeGoals: number,
  awayGoals: number,
  kickoff: string,
): RoastMatch => ({
  id,
  homeTeam: "Brasil",
  awayTeam: "Argentina",
  kickoffAt: new Date(kickoff),
  homeGoals,
  awayGoals,
});

const pred = (
  userId: string,
  matchId: string,
  homeGoals: number,
  awayGoals: number,
): RoastPrediction => ({ userId, matchId, homeGoals, awayGoals });

describe("computeMatchRoasts", () => {
  it("separa quem cravou de quem passou longe pela distância do placar", () => {
    const m = match("m1", 2, 1, "2026-06-20T18:00:00Z");
    const roasts = computeMatchRoasts(users, [m], [
      pred("u1", "m1", 2, 1), // cravou (dist 0)
      pred("u2", "m1", 2, 0), // dist 1
      pred("u3", "m1", 0, 4), // dist 5 → o mais longe
    ]);

    expect(roasts).toHaveLength(1);
    const r = roasts[0];
    expect(r.predictions).toBe(3);
    expect(r.cravaram.map((e) => e.name)).toEqual(["Ana"]);
    expect(r.worstDist).toBe(5);
    expect(r.passaramLonge.map((e) => e.name)).toEqual(["Caio"]);
    expect(r.passaramLonge[0]).toMatchObject({ homeGoals: 0, awayGoals: 4 });
  });

  it("empate na pior distância compartilha o mico (ordenado por nome)", () => {
    const m = match("m1", 1, 1, "2026-06-20T18:00:00Z");
    const roasts = computeMatchRoasts(users, [m], [
      pred("u2", "m1", 4, 1), // dist 3
      pred("u1", "m1", 1, 4), // dist 3
      pred("u3", "m1", 1, 1), // cravou
    ]);
    expect(roasts[0].passaramLonge.map((e) => e.name)).toEqual(["Ana", "Bruno"]);
    expect(roasts[0].cravaram.map((e) => e.name)).toEqual(["Caio"]);
  });

  it("quando todo mundo crava, ninguém passou longe (worstDist 0)", () => {
    const m = match("m1", 0, 0, "2026-06-20T18:00:00Z");
    const roasts = computeMatchRoasts(users, [m], [
      pred("u1", "m1", 0, 0),
      pred("u2", "m1", 0, 0),
    ]);
    expect(roasts[0].worstDist).toBe(0);
    expect(roasts[0].passaramLonge).toEqual([]);
    expect(roasts[0].cravaram).toHaveLength(2);
  });

  it("usa só as partidas mais recentes, respeitando o limite", () => {
    const matches = [
      match("m1", 1, 0, "2026-06-18T18:00:00Z"),
      match("m2", 2, 2, "2026-06-19T18:00:00Z"),
      match("m3", 0, 1, "2026-06-20T18:00:00Z"),
    ];
    const preds = matches.map((m) => pred("u1", m.id, 0, 0));
    const roasts = computeMatchRoasts(users, matches, preds, 2);
    expect(roasts.map((r) => r.matchId)).toEqual(["m3", "m2"]);
  });

  it("ignora jogos sem palpite e palpites de fora do grupo visível", () => {
    const matches = [
      match("m1", 1, 0, "2026-06-19T18:00:00Z"),
      match("m2", 3, 0, "2026-06-20T18:00:00Z"),
    ];
    const roasts = computeMatchRoasts(users, matches, [
      pred("estranho", "m2", 1, 1), // usuário fora da lista → ignorado
      pred("u1", "m1", 1, 0),
    ]);
    // m2 fica de fora (só tinha palpite de não-visível); m1 permanece.
    expect(roasts.map((r) => r.matchId)).toEqual(["m1"]);
    expect(roasts[0].predictions).toBe(1);
  });
});
