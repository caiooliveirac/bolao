import { db } from "@/lib/db";
import { hasScoringResult, scoringResultOf } from "@/lib/match-result";
import { computeStandings } from "@/lib/ranking";

/**
 * Duelo da rodada — PLANO Fase 3. Head-to-head dentro do grupo: vizinhos
 * de classificação se enfrentam por pontos da rodada. SÓ o pareamento é
 * persistido (precisa ser estável); resultado é derivado (DECISIONS.md #21).
 */

/** Pareia vizinhos (1º×2º, 3º×4º…); com nº ímpar, o último fica de bye. */
export function pairNeighbors(orderedIds: string[]): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  for (let i = 0; i + 1 < orderedIds.length; i += 2) {
    pairs.push([orderedIds[i], orderedIds[i + 1]]);
  }
  return pairs;
}

/** Id determinístico — rodar a geração duas vezes não duplica nada. */
export const duelId = (round: number, a: string, b: string) =>
  `r${round}:${a}:${b}`;

export interface DuelRecord {
  wins: number;
  draws: number;
  losses: number;
  /** Vitórias consecutivas até a rodada completa mais recente. */
  winStreak: number;
}

export interface ResolvedDuel {
  round: number;
  userAId: string;
  userBId: string;
  totalA: number;
  totalB: number;
  /** null = empate (ou rodada ainda em andamento). */
  winnerId: string | null;
  /** Rodada 100% encerrada → placar final. */
  complete: boolean;
}

export function resolveDuel(
  duel: { round: number; userAId: string; userBId: string },
  roundTotals: Map<string, number>,
  complete: boolean,
): ResolvedDuel {
  const totalA = roundTotals.get(duel.userAId) ?? 0;
  const totalB = roundTotals.get(duel.userBId) ?? 0;
  return {
    round: duel.round,
    userAId: duel.userAId,
    userBId: duel.userBId,
    totalA,
    totalB,
    winnerId:
      complete && totalA !== totalB
        ? totalA > totalB
          ? duel.userAId
          : duel.userBId
        : null,
    complete,
  };
}

/** Cartel (V-E-D + sequência de vitórias) de um usuário sobre duelos resolvidos. */
export function duelRecordOf(
  userId: string,
  resolvedInRoundOrder: ResolvedDuel[],
): DuelRecord {
  const record: DuelRecord = { wins: 0, draws: 0, losses: 0, winStreak: 0 };
  for (const d of resolvedInRoundOrder) {
    if (!d.complete || (d.userAId !== userId && d.userBId !== userId)) continue;
    if (d.winnerId === userId) {
      record.wins += 1;
      record.winStreak += 1;
    } else if (d.winnerId === null) {
      record.draws += 1;
      record.winStreak = 0;
    } else {
      record.losses += 1;
      record.winStreak = 0;
    }
  }
  return record;
}

/**
 * Gera (lazy, idempotente) os duelos de toda rodada cujo primeiro jogo já
 * travou. Pareamento: membros do grupo ordenados pela classificação geral
 * no momento do congelamento, vizinhos se enfrentam. Padrão de
 * `lockDueSnapshots`: chamado no topo das páginas que exibem duelos.
 */
export async function ensureDuels(now = new Date()): Promise<void> {
  const matches = await db.match.findMany({
    where: { round: { not: null } },
    include: { difficulty: true },
  });

  const byRound = Map.groupBy(matches, (m) => m.round as number);
  const dueRounds = [...byRound.entries()]
    .filter(([, ms]) =>
      ms.some((m) => m.status !== "SCHEDULED" || m.kickoffAt <= now),
    )
    .map(([round]) => round);
  if (dueRounds.length === 0) return;

  const existing = await db.duel.findMany({
    where: { round: { in: dueRounds } },
    select: { round: true, groupId: true },
  });
  const done = new Set(existing.map((d) => `${d.round}:${d.groupId}`));

  const groups = await db.group.findMany({
    include: { members: { select: { id: true, name: true } } },
  });
  const pending = dueRounds.flatMap((round) =>
    groups
      .filter((g) => g.members.length >= 2 && !done.has(`${round}:${g.id}`))
      .map((g) => ({ round, group: g })),
  );
  if (pending.length === 0) return;

  // Classificação geral no momento do congelamento define os confrontos.
  const finished = matches.filter(
    (m) => m.status === "FINISHED" && hasScoringResult(m),
  );
  const predictions = await db.prediction.findMany();
  const rankingMatches = finished.flatMap((m) => {
    const result = scoringResultOf(m);
    return result
      ? [{
          id: m.id,
          round: m.round,
          homeScore: m.homeScore!,
          awayScore: m.awayScore!,
          regulationHomeScore: result.homeGoals,
          regulationAwayScore: result.awayGoals,
          probabilities: m.difficulty,
        }]
      : [];
  });

  const data = pending.flatMap(({ round, group }) => {
    const standings = computeStandings(
      group.members,
      rankingMatches,
      predictions,
    );
    return pairNeighbors(standings.map((s) => s.userId)).map(([a, b]) => ({
      id: duelId(round, a, b),
      round,
      groupId: group.id,
      userAId: a,
      userBId: b,
    }));
  });

  if (data.length > 0) {
    await db.duel.createMany({ data, skipDuplicates: true });
  }
}
