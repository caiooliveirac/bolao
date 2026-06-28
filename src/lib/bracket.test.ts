import { describe, expect, it } from "vitest";

import {
  BRACKET,
  BRACKET_BY_ID,
  decideOutcome,
  resolveBracket,
  ROUND_ORDER,
  teamPath,
  type BracketMatchInput,
} from "./bracket";

/** Jogo encerrado com placar simples (sem empate). */
const finished = (
  id: string,
  homeTeam: string | null,
  awayTeam: string | null,
  homeScore: number,
  awayScore: number,
): BracketMatchInput => ({
  id,
  homeTeam,
  awayTeam,
  homeScore,
  awayScore,
  status: "FINISHED",
});

describe("topologia do chaveamento (BRACKET)", () => {
  it("tem 32 jogos: 16 + 8 + 4 + 2 + 1 + 1", () => {
    const counts = Object.fromEntries(
      ROUND_ORDER.map((r) => [r, BRACKET.filter((n) => n.round === r).length]),
    );
    expect(counts).toEqual({ R32: 16, R16: 8, QF: 4, SF: 2, THIRD: 1, FINAL: 1 });
  });

  it("cobre os match numbers 73..104 sem buraco nem repetição", () => {
    const nums = BRACKET.map((n) => n.matchNumber).sort((a, b) => a - b);
    expect(nums).toEqual(Array.from({ length: 32 }, (_, i) => 73 + i));
  });

  it("16-avos não têm feeder (times já semeados); o resto tem os dois lados", () => {
    for (const node of BRACKET) {
      if (node.round === "R32") {
        expect(node.home).toBeNull();
        expect(node.away).toBeNull();
      } else {
        expect(node.home).not.toBeNull();
        expect(node.away).not.toBeNull();
      }
    }
  });

  it("todo feeder aponta para um jogo existente e de fase anterior", () => {
    for (const node of BRACKET) {
      for (const ref of [node.home, node.away]) {
        if (!ref) continue;
        const src = BRACKET_BY_ID.get(ref.from);
        expect(src, `feeder ${ref.from}`).toBeDefined();
        expect(src!.matchNumber).toBeLessThan(node.matchNumber);
      }
    }
  });

  it("cada jogo (exceto a final) alimenta exatamente um slot adiante", () => {
    const fedBy = new Map<string, number>();
    for (const node of BRACKET) {
      for (const ref of [node.home, node.away]) {
        if (ref) fedBy.set(ref.from, (fedBy.get(ref.from) ?? 0) + 1);
      }
    }
    // 30 jogos alimentam alguém; só a final (e a disputa de 3º) não alimentam.
    // Cada semifinal alimenta DOIS slots (final + disputa de 3º).
    expect(fedBy.get("wc101")).toBe(2);
    expect(fedBy.get("wc102")).toBe(2);
    expect(fedBy.get("wc104")).toBeUndefined();
    expect(fedBy.get("wc103")).toBeUndefined();
    expect(fedBy.get("wc73")).toBe(1);
  });
});

describe("decideOutcome", () => {
  it("placar diferente → vencedor é o lado de maior placar", () => {
    expect(decideOutcome(finished("x", "A", "B", 2, 1))?.winner).toBe("HOME");
    expect(decideOutcome(finished("x", "A", "B", 0, 3))?.winner).toBe("AWAY");
  });

  it("empate sem advancedSide → indefinido (espera os pênaltis)", () => {
    expect(decideOutcome(finished("x", "A", "B", 1, 1))).toBeNull();
  });

  it("empate com advancedSide → decide pelos pênaltis", () => {
    const m = { ...finished("x", "A", "B", 1, 1), advancedSide: "AWAY" as const };
    expect(decideOutcome(m)?.winner).toBe("AWAY");
  });

  it("jogo não encerrado nunca decide", () => {
    expect(decideOutcome({ ...finished("x", "A", "B", 2, 1), status: "LIVE" })).toBeNull();
  });
});

describe("resolveBracket", () => {
  it("sobe os vencedores dos 16-avos para as oitavas certas", () => {
    // wc90 = Vencedor(wc73) x Vencedor(wc76)
    const matches = [
      finished("wc73", "África do Sul", "Canadá", 2, 0),
      finished("wc76", "Holanda", "Marrocos", 1, 0),
    ];
    const r = resolveBracket(matches);
    const oitava = r.get("wc90")!;
    expect(oitava.homeTeam).toBe("África do Sul");
    expect(oitava.awayTeam).toBe("Holanda");
    expect(oitava.status).toBe("PENDING"); // o jogo wc90 ainda não existe
  });

  it("slot sem times definidos vira placeholder com rótulo da fonte", () => {
    const r = resolveBracket([]);
    const oitava = r.get("wc90")!;
    expect(oitava.homeTeam).toBeNull();
    expect(oitava.homeSource).toContain("Vencedor");
    expect(oitava.homeSource).toContain("16-avos");
  });

  it("a disputa de 3º puxa os PERDEDORES das semis", () => {
    const matches = [
      finished("wc101", "Brasil", "França", 0, 1), // perdedor: Brasil
      finished("wc102", "Argentina", "Espanha", 2, 1), // perdedor: Espanha
    ];
    const r = resolveBracket(matches);
    const terceiro = r.get("wc103")!;
    expect(terceiro.homeTeam).toBe("Brasil");
    expect(terceiro.awayTeam).toBe("Espanha");
    const final = r.get("wc104")!;
    expect(final.homeTeam).toBe("França");
    expect(final.awayTeam).toBe("Argentina");
  });

  it("empate nos 16-avos sem decisão não promove ninguém", () => {
    const r = resolveBracket([finished("wc73", "África do Sul", "Canadá", 1, 1)]);
    expect(r.get("wc73")!.winnerTeam).toBeNull();
    expect(r.get("wc90")!.homeTeam).toBeNull();
  });

  it("empate decidido nos pênaltis promove o classificado", () => {
    const r = resolveBracket([
      { ...finished("wc73", "África do Sul", "Canadá", 1, 1), advancedSide: "AWAY" },
    ]);
    expect(r.get("wc73")!.winnerTeam).toBe("Canadá");
    expect(r.get("wc90")!.homeTeam).toBe("Canadá");
  });
});

describe("teamPath (caminho do campeão)", () => {
  it("lista os jogos do time em ordem de fase até onde já está definido", () => {
    const matches = [
      finished("wc73", "Canadá", "África do Sul", 2, 0),
      finished("wc76", "Holanda", "Marrocos", 1, 0),
      finished("wc90", "Canadá", "Holanda", 3, 1), // oitava decidida
    ];
    const r = resolveBracket(matches);
    const path = teamPath(r, "Canadá").map((s) => s.id);
    // 16-avos, oitavas e JÁ a quartas (venceu wc90, então ocupa o slot wc97).
    expect(path).toEqual(["wc73", "wc90", "wc97"]);
  });
});
