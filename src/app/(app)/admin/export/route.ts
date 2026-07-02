import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { scoringResultOf } from "@/lib/match-result";
import { scorePrediction } from "@/lib/scoring";

export const dynamic = "force-dynamic";

const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);

/** Export CSV de todos os palpites (SPEC §6) — só ADMIN. */
export async function GET() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "não autorizado" }, { status: 403 });
  }

  const predictions = await db.prediction.findMany({
    include: {
      user: { select: { name: true, email: true } },
      match: { include: { difficulty: true } },
    },
    orderBy: [{ match: { kickoffAt: "asc" } }, { user: { name: "asc" } }],
  });

  const lines = ["nome,email,jogo,grupo,rodada,palpite,resultado,pontos"];
  for (const p of predictions) {
    const m = p.match;
    const result = m.status === "FINISHED" ? scoringResultOf(m) : null;
    const score = result ? scorePrediction(p, result, m.difficulty).total : "";
    lines.push(
      [
        esc(p.user.name),
        p.user.email,
        esc(`${m.homeTeam} x ${m.awayTeam}`),
        m.group ?? "",
        m.round?.toString() ?? "",
        `${p.homeGoals}x${p.awayGoals}`,
        result ? `${result.homeGoals}x${result.awayGoals}` : "",
        String(score),
      ].join(","),
    );
  }

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="bolao-palpites.csv"',
    },
  });
}
