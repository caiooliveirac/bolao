import { describe, expect, it } from "vitest";

import { resolveBracket, type BracketMatchInput } from "./bracket";
import {
  BRACKET_POINTS,
  bracketPointsByUser,
  pickOutcome,
} from "./bracket-scoring";

const finished = (
  id: string,
  homeTeam: string,
  awayTeam: string,
  homeScore: number,
  awayScore: number,
): BracketMatchInput => ({ id, homeTeam, awayTeam, homeScore, awayScore, status: "FINISHED" });

describe("pickOutcome", () => {
  const resolved = resolveBracket([
    finished("wc73", "África do Sul", "Canadá", 2, 0), // vencedor: África do Sul
  ]);

  it("acerto credita os pontos da fase (16-avos = +1)", () => {
    const o = pickOutcome(
      { userId: "u", matchId: "wc73", advancingTeam: "África do Sul" },
      resolved,
    );
    expect(o.status).toBe("HIT");
    expect(o.points).toBe(BRACKET_POINTS.R32);
  });

  it("erro não credita nada", () => {
    const o = pickOutcome(
      { userId: "u", matchId: "wc73", advancingTeam: "Canadá" },
      resolved,
    );
    expect(o.status).toBe("MISS");
    expect(o.points).toBe(0);
  });

  it("jogo indefinido fica pendente", () => {
    const o = pickOutcome(
      { userId: "u", matchId: "wc80", advancingTeam: "Inglaterra" },
      resolved,
    );
    expect(o.status).toBe("PENDING");
    expect(o.points).toBe(0);
  });

  it("a curva escala por fase", () => {
    expect(BRACKET_POINTS.R16).toBe(2);
    expect(BRACKET_POINTS.QF).toBe(4);
    expect(BRACKET_POINTS.SF).toBe(6);
    expect(BRACKET_POINTS.FINAL).toBe(10);
    expect(BRACKET_POINTS.THIRD).toBe(0);
  });
});

describe("bracketPointsByUser", () => {
  it("soma só os acertos, por usuário", () => {
    const resolved = resolveBracket([
      finished("wc73", "África do Sul", "Canadá", 2, 0),
      finished("wc74", "Brasil", "Japão", 3, 1),
    ]);
    const pts = bracketPointsByUser(
      [
        { userId: "ana", matchId: "wc73", advancingTeam: "África do Sul" }, // +1
        { userId: "ana", matchId: "wc74", advancingTeam: "Brasil" }, // +1
        { userId: "bia", matchId: "wc74", advancingTeam: "Japão" }, // erro
      ],
      resolved,
    );
    expect(pts.get("ana")).toBe(2);
    expect(pts.has("bia")).toBe(false);
  });
});
