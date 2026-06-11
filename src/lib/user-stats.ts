import {
  bonusPointsByUser,
  computeRoundBonuses,
  type RoundBonus,
} from "@/lib/bonuses";
import { db } from "@/lib/db";
import {
  computeUserStats,
  countContramaoHits,
  earnedBadgeIds,
  type SocialBadgeInput,
  type UserStats,
} from "@/lib/gamification";
import {
  computeStandings,
  roundChampions,
  type StandingRow,
} from "@/lib/ranking";
import { assignTiers, type Tier } from "@/lib/tiers";

export interface UserGameContext {
  stats: UserStats;
  social: SocialBadgeInput;
  /** Bônus de rodada do usuário (missão/early bird de rodadas completas). */
  myBonuses: RoundBonus[];
  /** Rodada "em disputa": a menor com jogo ainda não encerrado (null = acabou tudo). */
  currentRound: number | null;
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
  const [users, allMatches, predictions] = await Promise.all([
    db.user.findMany({ select: { id: true, name: true } }),
    db.match.findMany({
      orderBy: { kickoffAt: "asc" },
      include: { difficulty: true },
    }),
    db.prediction.findMany(),
  ]);

  const finished = allMatches.filter(
    (m) =>
      m.status === "FINISHED" && m.homeScore !== null && m.awayScore !== null,
  );

  const finishedInputs = finished.map((m) => ({
    id: m.id,
    kickoffAt: m.kickoffAt,
    homeScore: m.homeScore!,
    awayScore: m.awayScore!,
    probabilities: m.difficulty,
  }));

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

  const rankingMatches = finished.map((m) => ({
    id: m.id,
    round: m.round,
    homeScore: m.homeScore!,
    awayScore: m.awayScore!,
    probabilities: m.difficulty,
  }));

  const bonuses = computeRoundBonuses(
    users.map((u) => u.id),
    allMatches.map((m) => ({
      id: m.id,
      round: m.round,
      kickoffAt: m.kickoffAt,
      finished: m.status === "FINISHED",
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      probabilities: m.difficulty,
    })),
    predictions,
  );

  const standings = computeStandings(
    users,
    rankingMatches,
    predictions,
    undefined,
    bonusPointsByUser(bonuses),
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

  const social: SocialBadgeInput = {
    contramaoHits: countContramaoHits(userId, finishedInputs, predictions),
    roundChampion: champions.has(userId),
  };

  const pendingRounds = allMatches
    .filter((m) => m.round !== null && m.status !== "FINISHED")
    .map((m) => m.round as number);

  return {
    stats,
    social,
    myBonuses: bonuses.get(userId) ?? [],
    currentRound: pendingRounds.length > 0 ? Math.min(...pendingRounds) : null,
    standings,
    tiers,
    myRow: standings.find((r) => r.userId === userId) ?? null,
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
