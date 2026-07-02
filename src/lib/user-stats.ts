import { resolveBracket, type BracketMatchInput } from "@/lib/bracket";
import { bracketPointsByUser } from "@/lib/bracket-scoring";
import {
  bonusPointsByUser,
  computeRoundBonuses,
  type RoundBonus,
} from "@/lib/bonuses";
import { db } from "@/lib/db";
import {
  duelRecordOf,
  ensureDuels,
  resolveDuel,
  type DuelRecord,
  type ResolvedDuel,
} from "@/lib/duels";
import {
  computeUserStats,
  countContramaoHits,
  earnedBadgeIds,
  type SocialBadgeInput,
  type UserStats,
} from "@/lib/gamification";
import { hasScoringResult, scoringResultOf } from "@/lib/match-result";
import {
  computeStandings,
  roundChampions,
  type StandingRow,
} from "@/lib/ranking";
import {
  tournamentPointsByUser,
  type TournamentResults,
} from "@/lib/tournament-bets";
import { assignTiers, type Tier } from "@/lib/tiers";

export interface UserGameContext {
  stats: UserStats;
  social: SocialBadgeInput;
  /** Bônus de rodada do usuário (missão/early bird de rodadas completas). */
  myBonuses: RoundBonus[];
  /** Rodada "em disputa": a menor com jogo ainda não encerrado (null = acabou tudo). */
  currentRound: number | null;
  /** Pontos de apostas de torneio já decididas a meu favor. */
  myTournamentPoints: number;
  /** Pontos do "Fure a Chave" já creditados a mim. */
  myBracketPoints: number;
  /** Total "oficial" (mesmo número do ranking geral): palpites + bônus + torneio. */
  myTotal: number;
  /** Meu duelo mais recente (parcial se a rodada está em andamento). */
  myDuel: (ResolvedDuel & { opponentName: string }) | null;
  /** Cartel de duelos resolvidos (V-E-D + sequência). */
  duelRecord: DuelRecord;
  /** Classificação geral (todos os usuários, todas as rodadas), já com bônus. */
  standings: StandingRow[];
  /** Elo por percentil de cada usuário (null = em posicionamento). */
  tiers: Map<string, Tier | null>;
  myRow: StandingRow | null;
  myTier: Tier | null;
  /** Quantos já pontuaram (entram na conta dos elos). */
  rankedCount: number;
}

/**
 * Visão completa do jogo para um usuário: stats próprios + classificação
 * geral + elos + insumos das badges sociais. Tudo derivado on-the-fly
 * (DECISIONS.md #21) — uma leitura, nenhuma escrita.
 */
export async function getUserGameContext(
  userId: string,
): Promise<UserGameContext> {
  // Lazy: congela os duelos de rodadas que já começaram (idempotente).
  await ensureDuels();

  const [users, allMatches, predictions, duels, tBets, tResults, bracketPicks] =
    await Promise.all([
      db.user.findMany({ select: { id: true, name: true } }),
      db.match.findMany({
        orderBy: { kickoffAt: "asc" },
        include: { difficulty: true },
      }),
      db.prediction.findMany(),
      db.duel.findMany({ orderBy: { round: "asc" } }),
      db.tournamentBet.findMany(),
      db.tournamentResult.findMany(),
      db.bracketPick.findMany({
        select: { userId: true, matchId: true, advancingTeam: true },
      }),
    ]);

  const finished = allMatches.filter(
    (m) => m.status === "FINISHED" && hasScoringResult(m),
  );

  const finishedInputs = finished.flatMap((m) => {
    const result = scoringResultOf(m);
    return result
      ? [{
          id: m.id,
          kickoffAt: m.kickoffAt,
          homeScore: result.homeGoals,
          awayScore: result.awayGoals,
          probabilities: m.difficulty,
        }]
      : [];
  });

  const stats = computeUserStats(
    finishedInputs,
    new Map(
      predictions
        .filter((p) => p.userId === userId)
        .map((p) => [
          p.matchId,
          {
            homeGoals: p.homeGoals,
            awayGoals: p.awayGoals,
            isDouble: p.isDouble,
          },
        ]),
    ),
  );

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

  const bonuses = computeRoundBonuses(
    users.map((u) => u.id),
    allMatches.map((m) => ({
      id: m.id,
      round: m.round,
      kickoffAt: m.kickoffAt,
      finished: m.status === "FINISHED",
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      regulationHomeScore: m.regulationHomeScore,
      regulationAwayScore: m.regulationAwayScore,
      probabilities: m.difficulty,
    })),
    predictions,
  );

  // Geral soma palpites + bônus de rodada + apostas de torneio + Fure a Chave.
  const tournamentPoints = tournamentPointsByUser(
    tBets,
    Object.fromEntries(
      tResults.map((r) => [r.type, r.value]),
    ) as TournamentResults,
  );

  // Fure a Chave (Fase 10d): pontos derivados da árvore resolvida.
  const knockoutInputs: BracketMatchInput[] = allMatches
    .filter((m) => m.round === null)
    .map((m) => ({
      id: m.id,
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      status: m.status,
      advancedSide: m.advancedSide,
    }));
  const bracketResolved = resolveBracket(knockoutInputs);
  const bracketPoints = bracketPointsByUser(bracketPicks, bracketResolved);

  const extraPoints = bonusPointsByUser(bonuses);
  for (const [uid, pts] of tournamentPoints) {
    extraPoints.set(uid, (extraPoints.get(uid) ?? 0) + pts);
  }
  for (const [uid, pts] of bracketPoints) {
    extraPoints.set(uid, (extraPoints.get(uid) ?? 0) + pts);
  }

  const standings = computeStandings(
    users,
    rankingMatches,
    predictions,
    undefined,
    extraPoints,
  );
  const tiers = assignTiers(standings);

  const matchCountByRound = new Map<number, number>();
  for (const m of allMatches) {
    if (m.round === null) continue;
    matchCountByRound.set(m.round, (matchCountByRound.get(m.round) ?? 0) + 1);
  }
  const champions = roundChampions(
    users,
    rankingMatches,
    predictions,
    matchCountByRound,
  );

  // Duelos resolvidos: pontos da rodada (mesmo número da aba do ranking,
  // bônus incluídos); placar final só com a rodada completa.
  const finishedByRound = Map.groupBy(finished, (m) => m.round);
  const resolvedDuels: ResolvedDuel[] = duels.map((d) => {
    const complete =
      (finishedByRound.get(d.round)?.length ?? 0) ===
      (matchCountByRound.get(d.round) ?? 0);
    const roundStandings = computeStandings(
      users,
      rankingMatches,
      predictions,
      d.round,
      bonusPointsByUser(bonuses, d.round),
    );
    return resolveDuel(
      d,
      new Map(roundStandings.map((r) => [r.userId, r.total])),
      complete,
    );
  });
  const myDuels = resolvedDuels.filter(
    (d) => d.userAId === userId || d.userBId === userId,
  );
  const latestDuel = myDuels.at(-1) ?? null;
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  const duelRecord = duelRecordOf(userId, resolvedDuels);

  const social: SocialBadgeInput = {
    contramaoHits: countContramaoHits(userId, finishedInputs, predictions),
    roundChampion: champions.has(userId),
    duelWinStreak: duelRecord.winStreak,
  };

  const pendingRounds = allMatches
    .filter((m) => m.round !== null && m.status !== "FINISHED")
    .map((m) => m.round as number);

  const myRow = standings.find((r) => r.userId === userId) ?? null;

  return {
    stats,
    social,
    myBonuses: bonuses.get(userId) ?? [],
    myTournamentPoints: tournamentPoints.get(userId) ?? 0,
    myBracketPoints: bracketPoints.get(userId) ?? 0,
    myTotal: myRow?.total ?? stats.total,
    currentRound: pendingRounds.length > 0 ? Math.min(...pendingRounds) : null,
    myDuel: latestDuel
      ? {
          ...latestDuel,
          opponentName:
            nameOf.get(
              latestDuel.userAId === userId
                ? latestDuel.userBId
                : latestDuel.userAId,
            ) ?? "—",
        }
      : null,
    duelRecord,
    standings,
    tiers,
    myRow,
    myTier: tiers.get(userId) ?? null,
    rankedCount: standings.filter((r) => r.played > 0).length,
  };
}

/**
 * Persiste badges recém-conquistadas (unlockedAt) e devolve as que ainda
 * não foram notificadas — quem exibir marca via markBadgesNotifiedAction,
 * garantindo notificação única (SPEC §3).
 */
export async function syncUserBadges(
  userId: string,
  stats: UserStats,
  social?: SocialBadgeInput,
) {
  const earned = earnedBadgeIds(stats, social);

  if (earned.length > 0) {
    await db.userBadge.createMany({
      data: earned.map((badgeId) => ({ userId, badgeId })),
      skipDuplicates: true,
    });
  }

  return db.userBadge.findMany({
    where: { userId, notifiedAt: null },
    include: { badge: true },
  });
}
