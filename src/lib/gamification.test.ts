import { describe, expect, it } from "vitest";

import {
  computeUserStats,
  countContramaoHits,
  earnedBadgeIds,
  type FinishedMatchInput,
} from "./gamification";

const matchAt = (
  id: string,
  homeScore: number,
  awayScore: number,
  probabilities?: FinishedMatchInput["probabilities"],
): FinishedMatchInput => ({
  id,
  kickoffAt: new Date(`2026-06-${id.slice(-2)}T19:00:00Z`),
  homeScore,
  awayScore,
  probabilities,
});

const preds = (entries: Array<[string, number, number]>) =>
  new Map(entries.map(([id, h, a]) => [id, { homeGoals: h, awayGoals: a }]));

describe("computeUserStats — streaks", () => {
  it("estende streak em jogos pontuados e guarda o recorde", () => {
    const stats = computeUserStats(
      [
        matchAt("m01", 1, 0),
        matchAt("m02", 2, 1),
        matchAt("m03", 0, 3), // erro total → zera
        matchAt("m04", 1, 1),
      ],
      preds([
        ["m01", 1, 0], // exato 10
        ["m02", 1, 0], // vencedor + saldo 7
        ["m03", 2, 0], // errou, dist 5 → 0
        ["m04", 1, 1], // exato 10
      ]),
    );
    expect(stats.total).toBe(27);
    expect(stats.currentStreak).toBe(1);
    expect(stats.bestStreak).toBe(2);
  });

  it("jogo encerrado sem palpite zera a sequência", () => {
    const stats = computeUserStats(
      [matchAt("m01", 1, 0), matchAt("m02", 1, 0), matchAt("m03", 1, 0)],
      preds([
        ["m01", 1, 0],
        // m02 sem palpite
        ["m03", 1, 0],
      ]),
    );
    expect(stats.played).toBe(2);
    expect(stats.bestStreak).toBe(1);
    expect(stats.currentStreak).toBe(1);
  });
});

describe("earnedBadgeIds — regras do SPEC §6", () => {
  it("Mão de Ouro com 1 exato; Artilheiro só com 5", () => {
    const um = computeUserStats([matchAt("m01", 1, 0)], preds([["m01", 1, 0]]));
    expect(earnedBadgeIds(um)).toContain("mao-de-ouro");
    expect(earnedBadgeIds(um)).not.toContain("artilheiro");

    const cinco = computeUserStats(
      ["m01", "m02", "m03", "m04", "m05"].map((id) => matchAt(id, 1, 0)),
      preds(["m01", "m02", "m03", "m04", "m05"].map((id) => [id, 1, 0])),
    );
    expect(earnedBadgeIds(cinco)).toContain("artilheiro");
  });

  it("Em Chamas exige 3+ jogos pontuando em sequência", () => {
    const dois = computeUserStats(
      [matchAt("m01", 1, 0), matchAt("m02", 1, 0)],
      preds([
        ["m01", 1, 0],
        ["m02", 1, 0],
      ]),
    );
    expect(earnedBadgeIds(dois)).not.toContain("em-chamas");

    const tres = computeUserStats(
      [matchAt("m01", 1, 0), matchAt("m02", 1, 0), matchAt("m03", 1, 0)],
      preds([
        ["m01", 1, 0],
        ["m02", 2, 0],
        ["m03", 3, 1],
      ]),
    );
    expect(earnedBadgeIds(tres)).toContain("em-chamas");
  });

  it("Consistente: 80%+ de vencedores com pelo menos 5 palpites", () => {
    const quatroDeCinco = computeUserStats(
      ["m01", "m02", "m03", "m04", "m05"].map((id) => matchAt(id, 1, 0)),
      preds([
        ["m01", 2, 0],
        ["m02", 2, 0],
        ["m03", 2, 0],
        ["m04", 2, 0],
        ["m05", 0, 1], // único erro → 4/5 = 80%
      ]),
    );
    expect(earnedBadgeIds(quatroDeCinco)).toContain("consistente");

    const poucosJogos = computeUserStats(
      ["m01", "m02", "m03", "m04"].map((id) => matchAt(id, 1, 0)),
      preds([
        ["m01", 1, 0],
        ["m02", 1, 0],
        ["m03", 1, 0],
        ["m04", 1, 0],
      ]),
    );
    expect(earnedBadgeIds(poucosJogos)).not.toContain("consistente");
  });

  it("Caçador de Zebras: 2+ acertos com bônus de zebra ≥ 3", () => {
    const zebra = {
      homeWinProbability: 0.07,
      drawProbability: 0.14,
      awayWinProbability: 0.79,
    };
    const umaZebra = computeUserStats(
      [matchAt("m01", 1, 0, zebra)],
      preds([["m01", 1, 0]]),
    );
    expect(umaZebra.bigZebraHits).toBe(1);
    expect(earnedBadgeIds(umaZebra)).not.toContain("cacador-de-zebras");

    const duasZebras = computeUserStats(
      [matchAt("m01", 1, 0, zebra), matchAt("m02", 2, 0, zebra)],
      preds([
        ["m01", 1, 0],
        ["m02", 1, 0],
      ]),
    );
    expect(duasZebras.bigZebraHits).toBe(2);
    expect(earnedBadgeIds(duasZebras)).toContain("cacador-de-zebras");
  });

  it("Oráculo: placar exato com chance Poisson < 5%", () => {
    const equilibrado = {
      homeWinProbability: 0.36,
      drawProbability: 0.28,
      awayWinProbability: 0.36,
    };
    // 3×1 num jogo equilibrado (λ≈1.2): ~3% de chance → improvável.
    const cravada = computeUserStats(
      [matchAt("m01", 3, 1, equilibrado)],
      preds([["m01", 3, 1]]),
    );
    expect(cravada.improbableExacts).toBe(1);
    expect(earnedBadgeIds(cravada)).toContain("oraculo");

    // 1×0 é o arroz-com-feijão (~11%) → não conta.
    const comum = computeUserStats(
      [matchAt("m01", 1, 0, equilibrado)],
      preds([["m01", 1, 0]]),
    );
    expect(comum.improbableExacts).toBe(0);
    expect(earnedBadgeIds(comum)).not.toContain("oraculo");

    // Sem snapshot de probabilidades, exato improvável não é avaliável.
    const semProbs = computeUserStats(
      [matchAt("m01", 3, 1)],
      preds([["m01", 3, 1]]),
    );
    expect(semProbs.improbableExacts).toBe(0);
  });

  it("badges sociais: Na Contramão e Campeão da Rodada", () => {
    const vazio = computeUserStats([], preds([]));
    expect(
      earnedBadgeIds(vazio, { contramaoHits: 1, roundChampion: false }),
    ).toContain("na-contramao");
    expect(
      earnedBadgeIds(vazio, { contramaoHits: 0, roundChampion: true }),
    ).toContain("campeao-da-rodada");
    expect(earnedBadgeIds(vazio)).not.toContain("na-contramao");
    expect(earnedBadgeIds(vazio)).not.toContain("campeao-da-rodada");
  });

  it("bônus fraco de zebra (+1/+2) não conta para o Caçador", () => {
    const leve = {
      homeWinProbability: 0.45,
      drawProbability: 0.28,
      awayWinProbability: 0.27,
    };
    const stats = computeUserStats(
      [matchAt("m01", 0, 1, leve), matchAt("m02", 0, 1, leve)],
      preds([
        ["m01", 0, 1], // azarão 0.27 → +2
        ["m02", 0, 1],
      ]),
    );
    expect(stats.bigZebraHits).toBe(0);
    expect(earnedBadgeIds(stats)).not.toContain("cacador-de-zebras");
  });
});

describe("countContramaoHits", () => {
  const finished = [matchAt("m01", 1, 0)];
  const pred = (userId: string, h: number, a: number) => ({
    userId,
    matchId: "m01",
    homeGoals: h,
    awayGoals: a,
  });

  it("acertou o 1X2 que a maioria errou → 1 hit", () => {
    const hits = countContramaoHits("eu", finished, [
      pred("eu", 2, 0), // acertou HOME
      pred("a", 0, 1), // errou
      pred("b", 1, 1), // errou
    ]);
    expect(hits).toBe(1);
  });

  it("maioria também acertou → não conta", () => {
    const hits = countContramaoHits("eu", finished, [
      pred("eu", 2, 0),
      pred("a", 1, 0),
      pred("b", 0, 1),
    ]);
    expect(hits).toBe(0);
  });

  it("menos de 3 palpites no jogo → não avalia", () => {
    const hits = countContramaoHits("eu", finished, [
      pred("eu", 2, 0),
      pred("a", 0, 1),
    ]);
    expect(hits).toBe(0);
  });

  it("quem errou não ganha nada, mesmo com a maioria errando", () => {
    const hits = countContramaoHits("eu", finished, [
      pred("eu", 0, 1),
      pred("a", 0, 2),
      pred("b", 1, 0),
    ]);
    expect(hits).toBe(0);
  });
});

describe("computeUserStats — escudos de streak (PLANO Fase 6)", () => {
  /** n jogos seguidos com palpite exato 1×0 (sempre pontua). */
  const scoringRun = (n: number, from = 1) =>
    Array.from({ length: n }, (_, i) => {
      const id = `m${String(from + i).padStart(2, "0")}`;
      return { match: matchAt(id, 1, 0), pred: [id, 1, 0] as [string, number, number] };
    });

  it("ganha escudo no 5º jogo pontuando e ele absorve um zero", () => {
    const run = scoringRun(5);
    const matches = [...run.map((r) => r.match), matchAt("m06", 0, 3)];
    const myPreds = preds([...run.map((r) => r.pred), ["m06", 2, 0]]); // dist 5 → 0 pts
    const stats = computeUserStats(matches, myPreds);
    expect(stats.shieldsUsed).toBe(1);
    expect(stats.shields).toBe(0);
    expect(stats.currentStreak).toBe(5); // sobreviveu, mas não cresceu
    expect(stats.history.at(-1)?.shielded).toBe(true);
  });

  it("sem escudo, o zero derruba a sequência", () => {
    const run = scoringRun(3);
    const matches = [...run.map((r) => r.match), matchAt("m04", 0, 3)];
    const stats = computeUserStats(
      matches,
      preds([...run.map((r) => r.pred), ["m04", 2, 0]]),
    );
    expect(stats.shields).toBe(0);
    expect(stats.currentStreak).toBe(0);
    expect(stats.history.at(-1)?.shielded).toBe(false);
  });

  it("escudo não protege jogo sem palpite", () => {
    const run = scoringRun(5);
    const matches = [...run.map((r) => r.match), matchAt("m06", 1, 0)];
    const stats = computeUserStats(matches, preds(run.map((r) => r.pred)));
    expect(stats.shields).toBe(1); // intacto…
    expect(stats.currentStreak).toBe(0); // …mas a sequência caiu
  });

  it("guarda no máximo 2 escudos e informa a distância do próximo", () => {
    const run = scoringRun(17); // 3 ciclos de 5 completos
    const stats = computeUserStats(
      run.map((r) => r.match),
      preds(run.map((r) => r.pred)),
    );
    expect(stats.shields).toBe(2);
    expect(stats.gamesToNextShield).toBe(0); // já está no teto
  });

  it("dobra do palpite dobra o total nas stats", () => {
    const stats = computeUserStats(
      [matchAt("m01", 1, 0)],
      new Map([["m01", { homeGoals: 1, awayGoals: 0, isDouble: true }]]),
    );
    expect(stats.total).toBe(20);
  });
});
