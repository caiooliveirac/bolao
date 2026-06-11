import { db } from "@/lib/db";
import {
  computeUserStats,
  earnedBadgeIds,
  type UserStats,
} from "@/lib/gamification";

/** Estatísticas completas do usuário a partir dos jogos encerrados. */
export async function getUserStats(userId: string): Promise<UserStats> {
  const [finished, predictions] = await Promise.all([
    db.match.findMany({
      where: { status: "FINISHED", homeScore: { not: null } },
      orderBy: { kickoffAt: "asc" },
      include: { difficulty: true },
    }),
    db.prediction.findMany({ where: { userId } }),
  ]);

  return computeUserStats(
    finished.map((m) => ({
      id: m.id,
      kickoffAt: m.kickoffAt,
      homeScore: m.homeScore!,
      awayScore: m.awayScore!,
      probabilities: m.difficulty,
    })),
    new Map(
      predictions.map((p) => [
        p.matchId,
        { homeGoals: p.homeGoals, awayGoals: p.awayGoals },
      ]),
    ),
  );
}

/**
 * Persiste badges recém-conquistadas (unlockedAt) e devolve as que ainda
 * não foram notificadas — quem exibir marca via markBadgesNotifiedAction,
 * garantindo notificação única (SPEC §3).
 */
export async function syncUserBadges(userId: string, stats: UserStats) {
  const earned = earnedBadgeIds(stats);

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
