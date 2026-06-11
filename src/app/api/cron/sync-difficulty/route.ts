import { NextResponse, type NextRequest } from "next/server";

import { env } from "@/env";
import {
  refreshUnlockedSnapshots,
  syncTeamRatings,
  type EloSyncResult,
} from "@/lib/difficulty/elo-sync";

export const dynamic = "force-dynamic";

/**
 * Cron de dificuldade: baixa os ratings do eloratings.net, atualiza
 * TeamRating e re-resolve os snapshots não travados/não manuais dos
 * jogos futuros (systemd timer bolao-sync-difficulty, 2x/dia). O
 * congelamento no kickoff continua por conta do bolao-cron.
 */
export async function POST(req: NextRequest) {
  if (!env.CRON_SECRET) {
    return NextResponse.json({ error: "CRON_SECRET ausente" }, { status: 503 });
  }
  const got = req.headers.get("authorization");
  if (got !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }

  const now = new Date();

  // Feed fora do ar não derruba o cron: segue com os ratings já salvos.
  let ratings: EloSyncResult | { error: string };
  try {
    ratings = await syncTeamRatings();
  } catch (err) {
    ratings = { error: err instanceof Error ? err.message : String(err) };
  }

  const snapshotsRefreshed = await refreshUnlockedSnapshots(now);

  return NextResponse.json({
    ok: true,
    ratings,
    snapshotsRefreshed,
    at: now.toISOString(),
  });
}
