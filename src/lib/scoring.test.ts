import { describe, expect, it } from "vitest";

import {
  breakdownParts,
  getRarityBonus,
  outcomeOf,
  scorePrediction,
  type ThreeWayProbability,
} from "./scoring";

const pred = (homeGoals: number, awayGoals: number) => ({
  homeGoals,
  awayGoals,
});

/** Snapshot: mandante favorito forte (zebra = visitante vencer). */
const FAVORITO_CASA: ThreeWayProbability = {
  homeWinProbability: 0.62,
  drawProbability: 0.22,
  awayWinProbability: 0.16,
};

/** Snapshot: visitante favorito absurdo (zebra máxima = mandante vencer). */
const ABSURDO_VISITANTE: ThreeWayProbability = {
  homeWinProbability: 0.06,
  drawProbability: 0.16,
  awayWinProbability: 0.78,
};

describe("getRarityBonus — fronteiras exatas do SPEC", () => {
  it.each([
    [0.5, 0],
    [0.62, 0],
    [0.35, 1],
    [0.49, 1],
    [0.25, 2],
    [0.34, 2],
    [0.15, 3],
    [0.24, 3],
    [0.08, 4],
    [0.14, 4],
    [0.079, 5],
    [0.01, 5],
  ])("prob %f → +%i", (p, esperado) => {
    expect(getRarityBonus(p)).toBe(esperado);
  });
});

describe("scorePrediction — tabela canônica (SPEC §4)", () => {
  it("placar exato: 5+2+3 = 10, sem proximidade", () => {
    const s = scorePrediction(pred(2, 1), pred(2, 1));
    expect(s.winnerPoints).toBe(5);
    expect(s.goalDiffPoints).toBe(2);
    expect(s.exactPoints).toBe(3);
    expect(s.proximityPoints).toBe(0);
    expect(s.total).toBe(10);
    expect(s.exact).toBe(true);
  });

  it("vencedor + saldo (não exato): 5+2 = 7", () => {
    const s = scorePrediction(pred(2, 1), pred(3, 2));
    expect(s.winnerPoints).toBe(5);
    expect(s.goalDiffPoints).toBe(2);
    expect(s.exactPoints).toBe(0);
    // dist = 2 → proximidade 0
    expect(s.proximityPoints).toBe(0);
    expect(s.total).toBe(7);
  });

  it("só vencedor, com proximidade: 5+1 = 6", () => {
    const s = scorePrediction(pred(2, 0), pred(1, 0));
    expect(s.winnerPoints).toBe(5);
    expect(s.goalDiffPoints).toBe(0);
    expect(s.proximityPoints).toBe(1);
    expect(s.total).toBe(6);
  });

  it("empate previsto e ocorrido com placar diferente: 5+2+0 = 7 (dist 2)", () => {
    const s = scorePrediction(pred(0, 0), pred(1, 1));
    expect(s.winnerPoints).toBe(5);
    expect(s.goalDiffPoints).toBe(2);
    expect(s.proximityPoints).toBe(0);
    expect(s.total).toBe(7);
  });

  it("erro total mas com proximidade: 0+1 = 1", () => {
    const s = scorePrediction(pred(1, 1), pred(1, 0));
    expect(s.winnerOk).toBe(false);
    expect(s.winnerPoints).toBe(0);
    expect(s.proximityPoints).toBe(1);
    expect(s.total).toBe(1);
  });

  it("erro total e distante: 0 pontos", () => {
    const s = scorePrediction(pred(3, 0), pred(0, 2));
    expect(s.total).toBe(0);
    expect(breakdownParts(s)).toEqual(["Errou tudo", "Total 0"]);
  });

  it("zebra acertada: vitória do azarão soma o bônus do resultado ocorrido", () => {
    // Visitante venceu (prob 0.16 → +3), palpite acertou só o vencedor.
    const s = scorePrediction(pred(0, 1), pred(1, 2), FAVORITO_CASA);
    expect(s.winnerPoints).toBe(5);
    expect(s.rarityBonus).toBe(3);
    // dist = |0-1|+|1-2| = 2 → sem proximidade; saldo -1 = -1 → +2
    expect(s.goalDiffPoints).toBe(2);
    expect(s.total).toBe(10);
  });

  it("zebra máxima com placar exato: 10 + 5 = 15", () => {
    const s = scorePrediction(pred(1, 0), pred(1, 0), ABSURDO_VISITANTE);
    expect(s.exact).toBe(true);
    expect(s.rarityBonus).toBe(5);
    expect(s.total).toBe(15);
  });

  it("zebra errada: palpitou no azarão, favorito venceu → sem bônus", () => {
    const s = scorePrediction(pred(0, 1), pred(2, 0), FAVORITO_CASA);
    expect(s.winnerOk).toBe(false);
    expect(s.rarityBonus).toBe(0);
    expect(s.total).toBe(0);
  });

  it("favorito acertado não vira zebra: prob ≥ 0.5 → bônus 0", () => {
    const s = scorePrediction(pred(2, 0), pred(1, 0), FAVORITO_CASA);
    expect(s.winnerOk).toBe(true);
    expect(s.rarityBonus).toBe(0);
    expect(s.total).toBe(6);
  });

  it("jogo sem snapshot: pontua normal, zebra 0 (nunca bloqueia)", () => {
    const comSnapshot = scorePrediction(pred(0, 1), pred(0, 1), null);
    expect(comSnapshot.rarityBonus).toBe(0);
    expect(comSnapshot.total).toBe(10);
    const semArg = scorePrediction(pred(0, 1), pred(0, 1));
    expect(semArg.total).toBe(10);
  });

  it("empate de zebra também bonifica (acertou o 1X2 = empate)", () => {
    const s = scorePrediction(pred(1, 1), pred(0, 0), ABSURDO_VISITANTE);
    // empate ocorrido com prob 0.16 → +3; vencedor 5 + saldo 2
    expect(s.rarityBonus).toBe(3);
    expect(s.total).toBe(10);
  });
});

describe("invariantes", () => {
  const placares: Array<[number, number]> = [];
  for (let h = 0; h <= 4; h++)
    for (let a = 0; a <= 4; a++) placares.push([h, a]);

  it("base máxima é 10; com zebra nunca passa de 15", () => {
    for (const [ph, pa] of placares) {
      for (const [mh, ma] of placares) {
        const semSnap = scorePrediction(pred(ph, pa), pred(mh, ma));
        expect(semSnap.total).toBeLessThanOrEqual(10);
        const comSnap = scorePrediction(
          pred(ph, pa),
          pred(mh, ma),
          ABSURDO_VISITANTE,
        );
        expect(comSnap.total).toBeLessThanOrEqual(15);
        expect(comSnap.total).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("exato implica vencedor e saldo (sempre base 10)", () => {
    for (const [h, a] of placares) {
      const s = scorePrediction(pred(h, a), pred(h, a));
      expect(s.winnerPoints + s.goalDiffPoints + s.exactPoints).toBe(10);
      expect(s.proximityPoints).toBe(0);
    }
  });

  it("proximidade nunca aparece junto com exato", () => {
    for (const [ph, pa] of placares) {
      for (const [mh, ma] of placares) {
        const s = scorePrediction(pred(ph, pa), pred(mh, ma));
        if (s.exact) expect(s.proximityPoints).toBe(0);
      }
    }
  });
});

describe("breakdownParts — formato do SPEC §6", () => {
  it("monta as linhas na ordem canônica", () => {
    const s = scorePrediction(pred(1, 0), pred(2, 1), {
      homeWinProbability: 0.3,
      drawProbability: 0.3,
      awayWinProbability: 0.4,
    });
    // vencedor 5 + saldo 2, dist 2 → sem proximidade; zebra prob 0.3 → +2
    expect(breakdownParts(s)).toEqual([
      "Vencedor +5",
      "Saldo +2",
      "Zebra +2",
      "Total 9",
    ]);
  });

  it("exato aparece como linha própria", () => {
    const s = scorePrediction(pred(2, 1), pred(2, 1));
    expect(breakdownParts(s)).toEqual([
      "Vencedor +5",
      "Saldo +2",
      "Exato +3",
      "Total 10",
    ]);
  });
});

describe("outcomeOf", () => {
  it.each([
    [2, 1, "HOME"],
    [0, 0, "DRAW"],
    [1, 3, "AWAY"],
  ] as const)("%i×%i → %s", (h, a, esperado) => {
    expect(outcomeOf({ homeGoals: h, awayGoals: a })).toBe(esperado);
  });
});

describe("Dobra — total ×2 (PLANO Fase 1)", () => {
  it("dobra só o total; componentes ficam na base", () => {
    const b = scorePrediction(
      pred(2, 1),
      { homeGoals: 2, awayGoals: 1 },
      FAVORITO_CASA,
      { double: true },
    );
    expect(b.doubled).toBe(true);
    expect(b.winnerPoints).toBe(5);
    expect(b.exactPoints).toBe(3);
    expect(b.total).toBe(20); // base 10 (zebra 0: favorito) ×2
  });

  it("teto do jogo: exato + zebra máxima dobrados = 30", () => {
    const b = scorePrediction(
      pred(1, 0),
      { homeGoals: 1, awayGoals: 0 },
      ABSURDO_VISITANTE,
      { double: true },
    );
    expect(b.total).toBe(30); // (10 + 5 de zebra) ×2
  });

  it("dobra em jogo zerado vale 0 e aparece como desperdiçada", () => {
    const b = scorePrediction(
      pred(2, 0),
      { homeGoals: 0, awayGoals: 3 },
      undefined,
      { double: true },
    );
    expect(b.total).toBe(0);
    expect(breakdownParts(b)).toContain("⚡ Dobra desperdiçada");
  });

  it("sem a opção, nada muda (doubled=false)", () => {
    const b = scorePrediction(pred(1, 0), { homeGoals: 1, awayGoals: 0 });
    expect(b.doubled).toBe(false);
    expect(b.total).toBe(10);
    expect(breakdownParts(b)).not.toContain("⚡ Dobra ×2");
  });

  it("breakdownParts marca a dobra antes do total", () => {
    const b = scorePrediction(
      pred(1, 0),
      { homeGoals: 1, awayGoals: 0 },
      undefined,
      { double: true },
    );
    const parts = breakdownParts(b);
    expect(parts).toContain("⚡ Dobra ×2");
    expect(parts.at(-1)).toBe("Total 20");
  });
});
