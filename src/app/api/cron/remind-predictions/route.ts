import { NextResponse, type NextRequest } from "next/server";

import { appBaseUrl, env } from "@/env";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { flag } from "@/lib/wc2026";

export const dynamic = "force-dynamic";

const fmtKickoff = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * Lembrete de palpites faltando: jogos das próximas 24h sem palpite do
 * usuário (systemd timer bolao-remind, 1x/dia — cada jogo cai em
 * exatamente uma janela). Motivação dupla: não perder pontos e não
 * zerar a streak — jogo encerrado sem palpite zera (DECISIONS.md #22).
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
  const until = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const matches = await db.match.findMany({
    where: { status: "SCHEDULED", kickoffAt: { gt: now, lte: until } },
    orderBy: { kickoffAt: "asc" },
  });
  if (matches.length === 0) {
    return NextResponse.json({ ok: true, matchesInWindow: 0, reminded: 0 });
  }

  const [users, predictions] = await Promise.all([
    db.user.findMany({ select: { id: true, name: true, email: true } }),
    db.prediction.findMany({
      where: { matchId: { in: matches.map((m) => m.id) } },
      select: { userId: true, matchId: true },
    }),
  ]);
  const predicted = new Set(predictions.map((p) => `${p.userId}:${p.matchId}`));

  let reminded = 0;
  let failed = 0;
  for (const user of users) {
    const missing = matches.filter(
      (m) => !predicted.has(`${user.id}:${m.id}`),
    );
    if (missing.length === 0) continue;

    const lines = missing.map(
      (m) =>
        `  ${flag(m.homeTeam)} ${m.homeTeam} × ${m.awayTeam} ${flag(m.awayTeam)} — ${fmtKickoff.format(m.kickoffAt)} (Brasília)`,
    );
    try {
      await sendMail({
        to: user.email,
        subject: `⚽ ${missing.length === 1 ? "1 jogo sem palpite" : `${missing.length} jogos sem palpite`} nas próximas 24h`,
        text: [
          `Fala, ${user.name}!`,
          "",
          "Esses jogos travam em breve e ainda estão sem o seu palpite:",
          "",
          ...lines,
          "",
          "Jogo sem palpite zera a sua sequência 🔥 — não deixa passar.",
          `Palpite agora: ${appBaseUrl()}/jogos`,
        ].join("\n"),
      });
      reminded += 1;
    } catch {
      failed += 1; // SMTP indisponível não derruba o cron
    }
  }

  return NextResponse.json({
    ok: true,
    matchesInWindow: matches.length,
    reminded,
    failed,
    at: now.toISOString(),
  });
}
