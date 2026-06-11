import { describe, expect, it } from "vitest";

import { TIERS, assignTiers, tierQuotas } from "./tiers";

const rows = (positions: number[], played = 1) =>
  positions.map((position, i) => ({
    userId: `u${i + 1}`,
    position,
    played,
  }));

describe("tierQuotas", () => {
  it("n < 7 preenche do topo, um por elo", () => {
    expect(tierQuotas(3)).toEqual([1, 1, 1, 0, 0, 0, 0]);
    expect(tierQuotas(1)).toEqual([1, 0, 0, 0, 0, 0, 0]);
  });

  it("n ≥ 7: soma exata, todo elo com pelo menos 1", () => {
    for (const n of [7, 8, 12, 20, 50, 100]) {
      const quotas = tierQuotas(n);
      expect(quotas.reduce((a, b) => a + b, 0)).toBe(n);
      expect(Math.min(...quotas)).toBeGreaterThanOrEqual(1);
    }
  });

  it("proporções diferentes: topo raro, base larga", () => {
    const quotas = tierQuotas(100);
    expect(quotas[0]).toBeLessThan(quotas[4]); // Grão-Mestre << Ouro
    expect(quotas[0]).toBe(4); // 4% de 100
  });
});

describe("assignTiers", () => {
  it("líder é sempre Grão-Mestre; com 7+ todo elo tem alguém", () => {
    const tiers = assignTiers(rows([1, 2, 3, 4, 5, 6, 7]));
    expect(tiers.get("u1")?.id).toBe("grao-mestre");
    const occupied = new Set([...tiers.values()].map((t) => t?.id));
    for (const t of TIERS) expect(occupied).toContain(t.id);
  });

  it("grupo pequeno preenche do topo", () => {
    const tiers = assignTiers(rows([1, 2, 3]));
    expect(tiers.get("u1")?.id).toBe("grao-mestre");
    expect(tiers.get("u2")?.id).toBe("mestre");
    expect(tiers.get("u3")?.id).toBe("diamante");
  });

  it("empate compartilha o elo de quem abre o grupo", () => {
    const tiers = assignTiers(rows([1, 1, 1, 4, 5, 6, 7]));
    expect(tiers.get("u1")?.id).toBe("grao-mestre");
    expect(tiers.get("u2")?.id).toBe("grao-mestre");
    expect(tiers.get("u3")?.id).toBe("grao-mestre");
    expect(tiers.get("u4")?.id).toBe("mestre");
  });

  it("quem não pontuou fica sem elo e fora da conta", () => {
    const tiers = assignTiers([
      { userId: "a", position: 1, played: 2 },
      { userId: "b", position: 2, played: 0 },
    ]);
    expect(tiers.get("a")?.id).toBe("grao-mestre");
    expect(tiers.get("b")).toBeNull();
  });

  it("distribuição com 20 ranqueados respeita as cotas", () => {
    const tiers = assignTiers(rows(Array.from({ length: 20 }, (_, i) => i + 1)));
    const count = new Map<string, number>();
    for (const t of tiers.values()) {
      count.set(t!.id, (count.get(t!.id) ?? 0) + 1);
    }
    expect([...count.values()].reduce((a, b) => a + b, 0)).toBe(20);
    for (const t of TIERS) {
      expect(count.get(t.id) ?? 0).toBeGreaterThanOrEqual(1);
    }
  });
});
