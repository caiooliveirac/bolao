import type { ThreeWayProbability } from "@/lib/scoring";

/**
 * Modelo de placares — Poisson independente. As probabilidades 1X2 do
 * snapshot são invertidas em gols esperados (λ mandante/visitante) e a
 * matriz de Poisson dá a chance de cada placar exato. É o modelo padrão
 * da literatura (Maher 1982; Dixon-Coles 1997 refina placares baixos);
 * aqui serve só para o hint informativo do palpite, então a versão
 * independente basta. Módulo puro — importável no client.
 */

export const MAX_GOALS = 12;

/** P(X = goals) para X ~ Poisson(lambda), sem fatorial (iterativo). */
export function poissonPmf(lambda: number, goals: number): number {
  let p = Math.exp(-lambda);
  for (let k = 1; k <= goals; k++) p = (p * lambda) / k;
  return p;
}

function pmfRow(lambda: number): number[] {
  const row = new Array<number>(MAX_GOALS + 1);
  let p = Math.exp(-lambda);
  row[0] = p;
  for (let k = 1; k <= MAX_GOALS; k++) {
    p = (p * lambda) / k;
    row[k] = p;
  }
  return row;
}

function threeWayFromRows(
  home: number[],
  away: number[],
): ThreeWayProbability {
  let h = 0;
  let d = 0;
  let a = 0;
  for (let i = 0; i <= MAX_GOALS; i++) {
    for (let j = 0; j <= MAX_GOALS; j++) {
      const p = home[i] * away[j];
      if (i > j) h += p;
      else if (i === j) d += p;
      else a += p;
    }
  }
  // normaliza o truncamento em MAX_GOALS
  const s = h + d + a;
  return {
    homeWinProbability: h / s,
    drawProbability: d / s,
    awayWinProbability: a / s,
  };
}

/** 1X2 implicado por um par de gols esperados. */
export function threeWayFromLambdas(
  lambdaHome: number,
  lambdaAway: number,
): ThreeWayProbability {
  return threeWayFromRows(pmfRow(lambdaHome), pmfRow(lambdaAway));
}

/** Chance do placar exato homeGoals×awayGoals sob o modelo. */
export function exactScoreProbability(
  lambdaHome: number,
  lambdaAway: number,
  homeGoals: number,
  awayGoals: number,
): number {
  return poissonPmf(lambdaHome, homeGoals) * poissonPmf(lambdaAway, awayGoals);
}

export interface ExpectedGoals {
  home: number;
  away: number;
}

const lambdasMemo = new Map<string, ExpectedGoals>();

/**
 * Inverte 1X2 → (λ mandante, λ visitante) por busca em grade (grossa →
 * fina), minimizando o erro quadrático em P(casa) e P(fora). O Poisson
 * independente nem sempre reproduz o empate exato do snapshot — o ajuste
 * é o melhor ponto da superfície do modelo, suficiente para o hint.
 */
export function lambdasFromThreeWay(p: ThreeWayProbability): ExpectedGoals {
  const key = `${p.homeWinProbability.toFixed(4)}:${p.awayWinProbability.toFixed(4)}`;
  const hit = lambdasMemo.get(key);
  if (hit) return hit;

  const rows = new Map<number, number[]>();
  const rowOf = (lambda: number): number[] => {
    let row = rows.get(lambda);
    if (!row) {
      row = pmfRow(lambda);
      rows.set(lambda, row);
    }
    return row;
  };

  const errorAt = (lh: number, la: number): number => {
    const q = threeWayFromRows(rowOf(lh), rowOf(la));
    const eh = q.homeWinProbability - p.homeWinProbability;
    const ea = q.awayWinProbability - p.awayWinProbability;
    return eh * eh + ea * ea;
  };

  let best: ExpectedGoals = { home: 1.2, away: 1.2 };
  let bestError = Infinity;
  const scan = (
    hMin: number,
    hMax: number,
    aMin: number,
    aMax: number,
    step: number,
  ) => {
    const hSteps = Math.round((hMax - hMin) / step);
    const aSteps = Math.round((aMax - aMin) / step);
    for (let i = 0; i <= hSteps; i++) {
      const lh = hMin + i * step;
      for (let j = 0; j <= aSteps; j++) {
        const la = aMin + j * step;
        const e = errorAt(lh, la);
        if (e < bestError) {
          bestError = e;
          best = { home: lh, away: la };
        }
      }
    }
  };

  scan(0.1, 4.0, 0.1, 4.0, 0.15);
  let { home, away } = best;
  scan(
    Math.max(0.05, home - 0.15),
    home + 0.15,
    Math.max(0.05, away - 0.15),
    away + 0.15,
    0.03,
  );
  ({ home, away } = best);
  scan(
    Math.max(0.05, home - 0.03),
    home + 0.03,
    Math.max(0.05, away - 0.03),
    away + 0.03,
    0.006,
  );

  const result: ExpectedGoals = {
    home: Number(best.home.toFixed(3)),
    away: Number(best.away.toFixed(3)),
  };
  lambdasMemo.set(key, result);
  return result;
}
