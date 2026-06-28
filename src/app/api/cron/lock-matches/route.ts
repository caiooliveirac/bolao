import { NextResponse, type NextRequest } from "next/server";

import { env } from "@/env";
import { advanceBracket } from "@/lib/bracket-advance";
import { db } from "@/lib/db";
import { lockDueSnapshots } from "@/lib/difficulty/snapshots";

export const dynamic = "force-dynamic";

/**
 * Cron de segurança (SPEC §5, estratégia 2): chamado pelo systemd timer
 * a cada 10 min. Marca como LIVE os jogos iniciados (cinto e suspensório
 * no travamento de palpites), congela os snapshots devidos e propaga o
 * mata-mata (cria/preenche as fases seguintes do chaveamento — Fase 10b).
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

  const wentLive = await db.match.updateMany({
    where: { status: "SCHEDULED", kickoffAt: { lte: now } },
    data: { status: "LIVE" },
  });

  const snapshotsLocked = await lockDueSnapshots(now);

  // Propaga o chaveamento: idempotente, só cria/preenche jogos SCHEDULED.
  const advanced = await advanceBracket();

  return NextResponse.json({
    ok: true,
    wentLive: wentLive.count,
    snapshotsLocked,
    bracketCreated: advanced.created,
    bracketUpdated: advanced.updated,
    at: now.toISOString(),
  });
}
