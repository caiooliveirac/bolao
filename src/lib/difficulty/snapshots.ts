import type { Match, MatchDifficultySnapshot } from "@/generated/prisma/client";
import { db } from "@/lib/db";

import { resolveDifficulty } from "./resolve";

/**
 * Travamento (SPEC §5), estratégia 1 — lazy lock: qualquer leitura de
 * dificuldade após o kickoff sem lockedAt persiste o snapshot com
 * lockedAt = kickoffAt. A estratégia 2 (cron) chama esta mesma função.
 */
export async function ensureSnapshotLock(
  match: Match,
  now: Date = new Date(),
): Promise<MatchDifficultySnapshot | null> {
  const started = match.kickoffAt.getTime() <= now.getTime();
  const existing = await db.matchDifficultySnapshot.findUnique({
    where: { matchId: match.id },
  });

  if (!started) return existing;
  if (existing?.lockedAt) return existing;

  if (existing) {
    return db.matchDifficultySnapshot.update({
      where: { matchId: match.id },
      data: { lockedAt: match.kickoffAt },
    });
  }

  // Sem snapshot: resolve pela cadeia (nunca falha) e congela.
  const resolved = await resolveDifficulty(match);
  try {
    return await db.matchDifficultySnapshot.create({
      data: {
        matchId: match.id,
        homeWinProbability: resolved.homeWinProbability,
        drawProbability: resolved.drawProbability,
        awayWinProbability: resolved.awayWinProbability,
        source: resolved.source,
        confidence: resolved.confidence,
        notes: resolved.notes,
        lockedAt: match.kickoffAt,
      },
    });
  } catch {
    // corrida com outra requisição/cron: o snapshot já existe — relê.
    return db.matchDifficultySnapshot.findUnique({
      where: { matchId: match.id },
    });
  }
}

/**
 * Trava em lote tudo que está devendo: jogos já iniciados sem snapshot
 * ou com snapshot destravado. Usado nas leituras (lazy) e no cron.
 */
export async function lockDueSnapshots(now: Date = new Date()): Promise<number> {
  const due = await db.match.findMany({
    where: {
      kickoffAt: { lte: now },
      OR: [{ difficulty: null }, { difficulty: { lockedAt: null } }],
    },
  });
  for (const match of due) {
    await ensureSnapshotLock(match, now);
  }
  return due.length;
}
