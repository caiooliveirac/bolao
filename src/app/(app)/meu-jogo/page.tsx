import type { Metadata } from "next";

import { auth } from "@/auth";
import { BadgeCard } from "@/components/meu-jogo/badge-card";
import { BadgeCelebration } from "@/components/meu-jogo/badge-celebration";
import { db } from "@/lib/db";
import { lockDueSnapshots } from "@/lib/difficulty/snapshots";
import { breakdownParts } from "@/lib/scoring";
import { getUserStats, syncUserBadges } from "@/lib/user-stats";
import { flag } from "@/lib/wc2026";

export const metadata: Metadata = { title: "Meu jogo — Bolão da Copa 2026" };

export default async function MeuJogoPage() {
  const session = await auth();
  const userId = session!.user.id;

  await lockDueSnapshots();
  const stats = await getUserStats(userId);
  const [unnotified, catalog, myBadges, matches] = await Promise.all([
    syncUserBadges(userId, stats),
    db.badge.findMany(),
    db.userBadge.findMany({ where: { userId } }),
    db.match.findMany({
      where: { id: { in: stats.history.map((h) => h.matchId) } },
    }),
  ]);

  const unlockedIds = new Set(myBadges.map((b) => b.badgeId));
  const matchById = new Map(matches.map((m) => [m.id, m]));
  const rarityOrder = { LENDARIA: 0, EPICA: 1, RARA: 2, COMUM: 3 } as const;
  const sortedCatalog = [...catalog].sort(
    (a, b) => rarityOrder[a.rarity] - rarityOrder[b.rarity],
  );

  const statBoxes = [
    ["Pontos", stats.total, "🏆"],
    ["Exatos", stats.exacts, "🎯"],
    ["Sequência", stats.currentStreak, "🔥"],
    ["Recorde", stats.bestStreak, "📈"],
  ] as const;

  return (
    <main className="space-y-5">
      <BadgeCelebration
        badges={unnotified.map((u) => ({
          badgeId: u.badgeId,
          icon: u.badge.icon,
          name: u.badge.name,
          description: u.badge.description,
        }))}
      />

      <section className="bz-in rounded-2xl border border-line bg-gradient-to-br from-pitch-2 to-night p-5">
        <div className="flex items-baseline justify-between">
          <h1 className="font-display text-2xl font-black tracking-wide text-gold uppercase italic">
            {stats.level.name}
          </h1>
          <p className="font-num tabular text-[13px] text-dim">
            {stats.total} / {stats.level.next} pts
          </p>
        </div>
        <div className="mt-2.5 h-2 rounded-full border border-line bg-night">
          <div
            className="bz-grow h-full rounded-full bg-gradient-to-r from-gold-deep to-gold"
            style={{ width: `${stats.level.percent}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-dim">
          Níveis a cada 25 pts: Estreante · Reserva · Titular · Capitão ·
          Craque · Lenda
        </p>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {statBoxes.map(([label, value, icon]) => (
          <div
            key={label}
            className="rounded-2xl border border-line bg-pitch p-3.5 text-center"
          >
            <p className="text-base">{icon}</p>
            <p className="font-num tabular text-2xl font-bold text-light">
              {value}
            </p>
            <p className="text-[10.5px] tracking-wider text-dim uppercase">
              {label}
            </p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="font-display mb-3 text-sm font-bold tracking-wide text-light uppercase">
          Conquistas
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {sortedCatalog.map((b) => (
            <BadgeCard
              key={b.id}
              icon={b.icon}
              name={b.name}
              description={b.description}
              rarity={b.rarity}
              unlocked={unlockedIds.has(b.id)}
            />
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display mb-3 text-sm font-bold tracking-wide text-light uppercase">
          Histórico
        </h2>
        {stats.history.length === 0 ? (
          <p className="text-[13px] text-dim">
            Seus resultados aparecem aqui quando os jogos que você palpitou
            terminarem.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {[...stats.history].reverse().map((row) => {
              const m = matchById.get(row.matchId);
              if (!m) return null;
              return (
                <li
                  key={row.matchId}
                  className="rounded-xl border border-line bg-pitch px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-[13px] text-light">
                      {row.breakdown.total > 0 ? "✅" : "❌"}{" "}
                      {flag(m.homeTeam)} {m.homeTeam} {m.homeScore}–
                      {m.awayScore} {m.awayTeam} {flag(m.awayTeam)}
                    </p>
                    <p
                      className={`font-num tabular text-base font-bold ${
                        row.breakdown.total > 0 ? "text-gold" : "text-danger"
                      }`}
                    >
                      +{row.breakdown.total}
                    </p>
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-dim">
                    palpite {row.prediction.homeGoals}×
                    {row.prediction.awayGoals} ·{" "}
                    {breakdownParts(row.breakdown).slice(0, -1).join(" · ")}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
