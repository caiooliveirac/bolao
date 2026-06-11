import type { Metadata } from "next";

import { db } from "@/lib/db";
import { flag } from "@/lib/wc2026";

export const metadata: Metadata = { title: "Jogos — Bolão da Copa 2026" };

const fmtKickoff = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** Placeholder da Fase 2 — palpites chegam na Fase 3. */
export default async function JogosPage() {
  const upcoming = await db.match.findMany({
    where: { status: "SCHEDULED" },
    orderBy: { kickoffAt: "asc" },
    take: 5,
  });

  return (
    <main className="space-y-4">
      <h1 className="font-display text-lg font-bold tracking-wide text-light uppercase">
        Próximos jogos
      </h1>
      <p className="text-[13px] text-dim">
        Os palpites abrem na próxima fase do projeto. Por enquanto, a tabela
        oficial já está em campo:
      </p>
      <ul className="space-y-3">
        {upcoming.map((m) => (
          <li
            key={m.id}
            className="rounded-2xl border border-line bg-pitch p-4"
          >
            <div className="flex items-center justify-between text-[11px] tracking-wide text-dim uppercase">
              <span>
                Grupo {m.group} · {fmtKickoff.format(m.kickoffAt)}
              </span>
              <span>📍 {m.venue}</span>
            </div>
            <div className="font-display mt-2 flex items-center justify-center gap-3 text-lg font-bold text-light uppercase">
              <span>
                {flag(m.homeTeam)} {m.homeTeam}
              </span>
              <span className="font-num text-dim">×</span>
              <span>
                {m.awayTeam} {flag(m.awayTeam)}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
