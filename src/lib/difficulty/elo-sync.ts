import { db } from "@/lib/db";

import {
  ELO_RATINGS_URL,
  ELO_TEAM_CODES,
  parseWorldTsv,
  ratingsByTeamName,
} from "./elo-feed";
import { resolveDifficulty } from "./resolve";

/** Margem para não regravar snapshot por ruído de arredondamento. */
const EPSILON = 0.005;

export interface EloSyncResult {
  synced: number;
  missing: string[];
}

/** Baixa o World.tsv e materializa os ratings em TeamRating (provider 2). */
export async function syncTeamRatings(): Promise<EloSyncResult> {
  const res = await fetch(ELO_RATINGS_URL, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`eloratings.net respondeu ${res.status}`);
  const ratings = ratingsByTeamName(parseWorldTsv(await res.text()));

  const missing: string[] = [];
  let synced = 0;
  for (const teamName of Object.keys(ELO_TEAM_CODES)) {
    const elo = ratings.get(teamName);
    if (elo == null) {
      missing.push(teamName);
      continue;
    }
    await db.teamRating.upsert({
      where: { teamName },
      update: { elo },
      create: { teamName, elo },
    });
    synced++;
  }
  return { synced, missing };
}

/**
 * Re-resolve a dificuldade dos jogos futuros pelos providers computáveis
 * e materializa como snapshot — é o que dá probabilidade real ao hint de
 * palpite antes do kickoff. Nunca toca em snapshot travado (lockedAt)
 * nem em escolha do admin (source MANUAL); se a cadeia só devolveu o
 * preset de fallback (providers desligados/sem dado), não grava nada.
 */
export async function refreshUnlockedSnapshots(
  now: Date = new Date(),
): Promise<number> {
  const matches = await db.match.findMany({
    where: { status: "SCHEDULED", kickoffAt: { gt: now } },
    include: { difficulty: true },
  });

  let refreshed = 0;
  for (const match of matches) {
    const current = match.difficulty;
    if (current?.lockedAt || current?.source === "MANUAL") continue;

    const resolved = await resolveDifficulty(match);
    if (resolved.source === "MANUAL") continue;

    const unchanged =
      current &&
      current.source === resolved.source &&
      Math.abs(current.homeWinProbability - resolved.homeWinProbability) <=
        EPSILON &&
      Math.abs(current.drawProbability - resolved.drawProbability) <=
        EPSILON &&
      Math.abs(current.awayWinProbability - resolved.awayWinProbability) <=
        EPSILON;
    if (unchanged) continue;

    const data = {
      homeWinProbability: resolved.homeWinProbability,
      drawProbability: resolved.drawProbability,
      awayWinProbability: resolved.awayWinProbability,
      source: resolved.source,
      confidence: resolved.confidence,
      notes: `Sync automático (provider ${resolved.source})`,
    };
    await db.matchDifficultySnapshot.upsert({
      where: { matchId: match.id },
      update: data,
      create: { matchId: match.id, ...data },
    });
    refreshed++;
  }
  return refreshed;
}
