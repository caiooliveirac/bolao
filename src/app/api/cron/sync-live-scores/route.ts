import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

import { env } from "@/env";
import { syncLiveScores, type LiveSyncResult } from "@/lib/livescore/espn-sync";

export const dynamic = "force-dynamic";

/**
 * Cron de placar ao vivo: durante jogos, puxa do scoreboard da ESPN o
 * parcial + eventos (gols/cartões) e encerra o jogo quando a fonte
 * encerra (systemd timer bolao-live-scores, a cada minuto — sem jogo em
 * andamento a rota sai cedo, sem tocar na rede). Form manual do admin
 * segue funcionando como fallback se o feed cair.
 */
export async function POST(req: NextRequest) {
  if (!env.CRON_SECRET) {
    return NextResponse.json({ error: "CRON_SECRET ausente" }, { status: 503 });
  }
  const got = req.headers.get("authorization");
  if (got !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: "não autorizado" }, { status: 401 });
  }
  if (!env.LIVE_SCORES_ENABLED) {
    return NextResponse.json({ ok: true, skipped: "LIVE_SCORES_ENABLED=0" });
  }

  const now = new Date();

  // Feed fora do ar não derruba o cron: admin lança na mão se precisar.
  let result: LiveSyncResult | { error: string };
  try {
    result = await syncLiveScores(now);
  } catch (err) {
    result = { error: err instanceof Error ? err.message : String(err) };
  }

  if ("updated" in result && result.updated > 0) {
    revalidatePath("/jogos");
    revalidatePath("/ranking");
    revalidatePath("/meu-jogo");
    revalidatePath("/admin");
  }

  return NextResponse.json({ ok: true, ...result, at: now.toISOString() });
}
