import { describe, expect, it } from "vitest";

import { buildGroupStageMatches } from "@/lib/wc2026";

import { ELO_TEAM_CODES, parseWorldTsv, ratingsByTeamName } from "./elo-feed";

// Linhas reais do World.tsv (2026-06-11) + lixo para o parser ignorar.
const SAMPLE_TSV = [
  "1\t1\tES\t2157\t1\t2189\t7\t1946",
  "2\t2\tAR\t2115\t1\t2172\t5\t1987",
  "5\t5\tBR\t1991\t1\t2195\t4\t1998",
  "",
  "linha sem tabs",
  "x\ty\t\t1800",
  "9\t9\tZZ\tnão-numérico\t…",
].join("\n");

describe("parseWorldTsv", () => {
  it("extrai código → rating e ignora linhas malformadas", () => {
    const byCode = parseWorldTsv(SAMPLE_TSV);
    expect(byCode.get("ES")).toBe(2157);
    expect(byCode.get("AR")).toBe(2115);
    expect(byCode.get("BR")).toBe(1991);
    expect(byCode.size).toBe(3);
  });
});

describe("ELO_TEAM_CODES", () => {
  it("cobre exatamente os 48 times do WC_SEED", () => {
    const seedTeams = new Set(
      buildGroupStageMatches().flatMap((m) => [m.homeTeam, m.awayTeam]),
    );
    expect(seedTeams.size).toBe(48);
    for (const team of seedTeams) {
      expect(ELO_TEAM_CODES[team], `sem código elo para ${team}`).toBeTruthy();
    }
    expect(Object.keys(ELO_TEAM_CODES)).toHaveLength(seedTeams.size);
  });

  it("códigos são únicos", () => {
    const codes = Object.values(ELO_TEAM_CODES);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe("ratingsByTeamName", () => {
  it("traduz código → nome do bolão e omite quem não veio no feed", () => {
    const byTeam = ratingsByTeamName(parseWorldTsv(SAMPLE_TSV));
    expect(byTeam.get("Espanha")).toBe(2157);
    expect(byTeam.get("Argentina")).toBe(2115);
    expect(byTeam.get("Brasil")).toBe(1991);
    expect(byTeam.has("Haiti")).toBe(false);
  });
});
