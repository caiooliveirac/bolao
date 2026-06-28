import { describe, expect, it } from "vitest";

import { computeAdvancements } from "./bracket-advance";
import { resolveBracket, type BracketMatchInput } from "./bracket";

const finished = (
  id: string,
  homeTeam: string,
  awayTeam: string,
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

describe("computeAdvancements", () => {
  it("cria a oitava quando os DOIS 16-avos que a alimentam terminam", () => {
    // wc90 = Vencedor(wc73) x Vencedor(wc76)
    const resolved = resolveBracket([
      finished("wc73", "África do Sul", "Canadá", 2, 0),
      finished("wc76", "Holanda", "Marrocos", 0, 1),
    ]);
    const rows = computeAdvancements(resolved);
    const wc90 = rows.find((r) => r.id === "wc90");
    expect(wc90).toBeDefined();
    expect(wc90!.homeTeam).toBe("África do Sul");
    expect(wc90!.awayTeam).toBe("Marrocos");
    expect(wc90!.venue).toBe("Houston");
    expect(wc90!.kickoffAt.toISOString()).toBe("2026-07-04T17:00:00.000Z");
  });

  it("não cria slot com só um lado definido", () => {
    const resolved = resolveBracket([
      finished("wc73", "África do Sul", "Canadá", 2, 0),
      // wc76 não terminou → wc90 fica com um lado só
    ]);
    expect(computeAdvancements(resolved).find((r) => r.id === "wc90")).toBeUndefined();
  });

  it("nunca produz linhas para os 16-avos (já semeados)", () => {
    const resolved = resolveBracket([finished("wc73", "A", "B", 1, 0)]);
    expect(computeAdvancements(resolved).some((r) => r.id === "wc73")).toBe(false);
  });

  it("encadeia até a final quando toda a árvore está decidida", () => {
    const inputs: BracketMatchInput[] = [];
    // 16-avos: mandante sempre vence (1-0).
    for (const n of [
      "wc73","wc74","wc75","wc76","wc77","wc78","wc79","wc80",
      "wc81","wc82","wc83","wc84","wc85","wc86","wc87","wc88",
    ]) inputs.push(finished(n, `H_${n}`, `A_${n}`, 1, 0));
    let resolved = resolveBracket(inputs);
    // Resolve em cascata: cada fase decidida abre a próxima.
    for (let i = 0; i < 5; i++) {
      for (const row of computeAdvancements(resolved)) {
        if (!inputs.some((m) => m.id === row.id)) {
          inputs.push(finished(row.id, row.homeTeam, row.awayTeam, 1, 0));
        }
      }
      resolved = resolveBracket(inputs);
    }
    const rows = computeAdvancements(resolved);
    // 8 oitavas + 4 quartas + 2 semis + 1 terceiro + 1 final = 16 linhas.
    expect(rows).toHaveLength(16);
    expect(rows.find((r) => r.id === "wc104")).toBeDefined();
  });
});
