import { describe, expect, it } from "vitest";

import { ESPN_TEAM_ABBR } from "./livescore/espn";
import {
  buildGroupStageMatches,
  buildRoundOf32Matches,
  FLAGS,
  R32_SEED,
  WC_SEED,
} from "./wc2026";

const matches = buildGroupStageMatches();
const knockout = buildRoundOf32Matches();

describe("tabela da fase de grupos (WC_SEED)", () => {
  it("tem exatamente 72 jogos", () => {
    expect(WC_SEED).toHaveLength(72);
    expect(matches).toHaveLength(72);
  });

  it("tem ids estáveis e únicos wc01..wc72", () => {
    const ids = matches.map((m) => m.id);
    expect(new Set(ids).size).toBe(72);
    expect(ids[0]).toBe("wc01");
    expect(ids[71]).toBe("wc72");
  });

  it("tem 12 grupos (A..L) com 6 jogos cada", () => {
    const byGroup = Map.groupBy(matches, (m) => m.group);
    expect([...byGroup.keys()].sort()).toEqual([
      "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L",
    ]);
    for (const games of byGroup.values()) {
      expect(games).toHaveLength(6);
    }
  });

  it("tem 3 rodadas com 24 jogos cada", () => {
    const byRound = Map.groupBy(matches, (m) => m.round);
    expect([...byRound.keys()].sort()).toEqual([1, 2, 3]);
    for (const games of byRound.values()) {
      expect(games).toHaveLength(24);
    }
  });

  it("cada grupo tem 4 seleções e cada uma joga 3 vezes", () => {
    const byGroup = Map.groupBy(matches, (m) => m.group);
    for (const games of byGroup.values()) {
      const appearances = new Map<string, number>();
      for (const g of games) {
        appearances.set(g.homeTeam, (appearances.get(g.homeTeam) ?? 0) + 1);
        appearances.set(g.awayTeam, (appearances.get(g.awayTeam) ?? 0) + 1);
      }
      expect(appearances.size).toBe(4);
      for (const count of appearances.values()) {
        expect(count).toBe(3);
      }
    }
  });

  it("nenhuma seleção enfrenta a mesma adversária duas vezes no grupo", () => {
    const pairs = matches.map((m) => [m.homeTeam, m.awayTeam].sort().join("|"));
    expect(new Set(pairs).size).toBe(72);
  });

  it("converte horários de Brasília (UTC-3) para UTC corretamente", () => {
    // Abertura: México × África do Sul, 11/06 16:00 BRT = 19:00 UTC
    expect(matches[0].kickoffAt.toISOString()).toBe("2026-06-11T19:00:00.000Z");
    // Último jogo: Jordânia × Argentina, 27/06 23:00 BRT = 28/06 02:00 UTC
    expect(matches[71].kickoffAt.toISOString()).toBe("2026-06-28T02:00:00.000Z");
  });

  it("todos os kickoffs são datas válidas dentro da fase de grupos", () => {
    const start = new Date("2026-06-11T00:00:00Z").getTime();
    const end = new Date("2026-06-29T00:00:00Z").getTime();
    for (const m of matches) {
      const t = m.kickoffAt.getTime();
      expect(Number.isNaN(t)).toBe(false);
      expect(t).toBeGreaterThanOrEqual(start);
      expect(t).toBeLessThan(end);
    }
  });

  it("toda seleção tem bandeira no mapa FLAGS", () => {
    for (const m of matches) {
      expect(FLAGS[m.homeTeam], `bandeira de ${m.homeTeam}`).toBeDefined();
      expect(FLAGS[m.awayTeam], `bandeira de ${m.awayTeam}`).toBeDefined();
    }
  });

  it("todo jogo tem sede preenchida", () => {
    for (const m of matches) {
      expect(m.venue.length).toBeGreaterThan(0);
    }
  });
});

describe("oitavas / mata-mata (R32_SEED)", () => {
  it("tem exatamente 16 jogos", () => {
    expect(R32_SEED).toHaveLength(16);
    expect(knockout).toHaveLength(16);
  });

  it("tem ids estáveis e únicos wc73..wc88, sem colidir com a fase de grupos", () => {
    const ids = knockout.map((m) => m.id);
    expect(new Set(ids).size).toBe(16);
    expect(ids[0]).toBe("wc73");
    expect(ids[15]).toBe("wc88");
    const groupIds = new Set(matches.map((m) => m.id));
    expect(ids.every((id) => !groupIds.has(id))).toBe(true);
  });

  it("não tem rodada nem grupo (fica fora das janelas de aposta e do pool de dobra)", () => {
    for (const m of knockout) {
      expect(m.round).toBeNull();
      expect(m.group).toBeNull();
    }
  });

  it("não repete seleção: 32 classificados distintos", () => {
    const teams = knockout.flatMap((m) => [m.homeTeam, m.awayTeam]);
    expect(new Set(teams).size).toBe(32);
  });

  it("toda seleção tem bandeira (FLAGS) e abreviação ESPN (sync ao vivo)", () => {
    for (const m of knockout) {
      for (const team of [m.homeTeam, m.awayTeam]) {
        expect(FLAGS[team], `bandeira de ${team}`).toBeDefined();
        expect(ESPN_TEAM_ABBR[team], `abreviação ESPN de ${team}`).toBeDefined();
      }
    }
  });

  it("guarda kickoffs UTC válidos, todos depois da fase de grupos", () => {
    const groupEnd = new Date("2026-06-28T02:00:00Z").getTime();
    // Abertura das oitavas: 28/06 19:00 UTC.
    expect(knockout[0].kickoffAt.toISOString()).toBe("2026-06-28T19:00:00.000Z");
    for (const m of knockout) {
      const t = m.kickoffAt.getTime();
      expect(Number.isNaN(t)).toBe(false);
      expect(t).toBeGreaterThanOrEqual(groupEnd);
    }
  });

  it("todo jogo tem sede preenchida", () => {
    for (const m of knockout) {
      expect(m.venue.length).toBeGreaterThan(0);
    }
  });
});
