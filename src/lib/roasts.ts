import { type ScoreInput } from "@/lib/scoring";

/**
 * "Cravou ou passou longe?" — zoeira derivada, jogo a jogo, das últimas
 * partidas encerradas. Nada persistido (DECISIONS.md #13/#21): sai de
 * Prediction + resultado a cada leitura.
 *
 * A régua de "longe" é a MESMA distância do scoring (soma das diferenças de
 * gols), pra não inventar métrica nova: dist 0 = cravou o placar exato.
 */

export interface RoastMatch {
  id: string;
  homeTeam: string;
  awayTeam: string;
  kickoffAt: Date;
  /** Resultado que vale no bolão (tempo regulamentar). */
  homeGoals: number;
  awayGoals: number;
}

export interface RoastPrediction extends ScoreInput {
  userId: string;
  matchId: string;
}

export interface RoastEntry {
  userId: string;
  name: string;
  homeGoals: number;
  awayGoals: number;
  /** Distância até o placar real (0 = cravou). */
  dist: number;
}

export interface MatchRoast {
  matchId: string;
  homeTeam: string;
  awayTeam: string;
  homeGoals: number;
  awayGoals: number;
  /** Quantos palpitaram esse jogo (entre os visíveis). */
  predictions: number;
  /** Cravaram o placar exato. */
  cravaram: RoastEntry[];
  /** Empataram na pior distância — só quando alguém errou (worstDist > 0). */
  passaramLonge: RoastEntry[];
  worstDist: number;
}

const distOf = (p: ScoreInput, r: ScoreInput) =>
  Math.abs(p.homeGoals - r.homeGoals) + Math.abs(p.awayGoals - r.awayGoals);

const byName = (a: RoastEntry, b: RoastEntry) =>
  a.name.localeCompare(b.name, "pt-BR");

/**
 * Quadro de gracinhas das `limit` partidas mais recentes (por kickoff).
 * `predictions` já deve vir filtrado pelos usuários visíveis (invariante #15);
 * jogos sem nenhum palpite ficam de fora (não rendem zoeira).
 */
export function computeMatchRoasts(
  users: Array<{ id: string; name: string }>,
  matches: RoastMatch[],
  predictions: RoastPrediction[],
  limit = 4,
): MatchRoast[] {
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  const byMatch = Map.groupBy(predictions, (p) => p.matchId);

  const recent = [...matches]
    .sort((a, b) => b.kickoffAt.getTime() - a.kickoffAt.getTime())
    .slice(0, limit);

  const roasts: MatchRoast[] = [];
  for (const m of recent) {
    const preds = (byMatch.get(m.id) ?? []).filter((p) => nameOf.has(p.userId));
    if (preds.length === 0) continue;

    const entries: RoastEntry[] = preds.map((p) => ({
      userId: p.userId,
      name: nameOf.get(p.userId)!,
      homeGoals: p.homeGoals,
      awayGoals: p.awayGoals,
      dist: distOf(p, m),
    }));

    const worstDist = Math.max(...entries.map((e) => e.dist));
    const cravaram = entries.filter((e) => e.dist === 0).sort(byName);
    const passaramLonge =
      worstDist > 0
        ? entries.filter((e) => e.dist === worstDist).sort(byName)
        : [];

    roasts.push({
      matchId: m.id,
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      homeGoals: m.homeGoals,
      awayGoals: m.awayGoals,
      predictions: preds.length,
      cravaram,
      passaramLonge,
      worstDist,
    });
  }
  return roasts;
}
