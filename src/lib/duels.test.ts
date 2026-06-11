import { describe, expect, it } from "vitest";

import {
  duelRecordOf,
  pairNeighbors,
  resolveDuel,
  type ResolvedDuel,
} from "./duels";

describe("pairNeighbors", () => {
  it("pareia vizinhos de classificação; ímpar deixa o último de bye", () => {
    expect(pairNeighbors(["a", "b", "c", "d"])).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
    expect(pairNeighbors(["a", "b", "c"])).toEqual([["a", "b"]]);
    expect(pairNeighbors(["a"])).toEqual([]);
  });
});

describe("resolveDuel", () => {
  const duel = { round: 1, userAId: "a", userBId: "b" };

  it("rodada completa: maior pontuação vence; igual empata", () => {
    const totals = new Map([
      ["a", 12],
      ["b", 9],
    ]);
    expect(resolveDuel(duel, totals, true).winnerId).toBe("a");
    expect(
      resolveDuel(duel, new Map([["a", 7], ["b", 7]]), true).winnerId,
    ).toBeNull();
  });

  it("rodada em andamento: nunca há vencedor, só parcial", () => {
    const partial = resolveDuel(duel, new Map([["a", 10], ["b", 0]]), false);
    expect(partial.winnerId).toBeNull();
    expect(partial.complete).toBe(false);
    expect(partial.totalA).toBe(10);
  });
});

describe("duelRecordOf", () => {
  const resolved = (
    round: number,
    a: string,
    b: string,
    winnerId: string | null,
    complete = true,
  ): ResolvedDuel => ({
    round,
    userAId: a,
    userBId: b,
    totalA: 0,
    totalB: 0,
    winnerId,
    complete,
  });

  it("conta V-E-D e a sequência de vitórias (empate/derrota zera)", () => {
    const record = duelRecordOf("eu", [
      resolved(1, "eu", "x", "eu"),
      resolved(2, "y", "eu", "eu"),
      resolved(3, "eu", "z", null), // empate zera a sequência
      resolved(4, "eu", "x", "eu"),
    ]);
    expect(record).toEqual({ wins: 3, draws: 1, losses: 0, winStreak: 1 });
  });

  it("ignora duelos incompletos e duelos de outras pessoas", () => {
    const record = duelRecordOf("eu", [
      resolved(1, "a", "b", "a"),
      resolved(2, "eu", "x", null, false), // rodada em andamento
    ]);
    expect(record).toEqual({ wins: 0, draws: 0, losses: 0, winStreak: 0 });
  });

  it("3 vitórias seguidas alimentam a badge Duelista", () => {
    const record = duelRecordOf("eu", [
      resolved(1, "eu", "x", "eu"),
      resolved(2, "eu", "y", "eu"),
      resolved(3, "eu", "z", "eu"),
    ]);
    expect(record.winStreak).toBe(3);
  });
});
