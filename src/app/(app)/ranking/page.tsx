import type { Metadata } from "next";
import Link from "next/link";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { lockDueSnapshots } from "@/lib/difficulty/snapshots";
import { levelInfo } from "@/lib/gamification";
import { computeStandings } from "@/lib/ranking";

export const metadata: Metadata = { title: "Ranking — Bolão da Copa 2026" };

const MEDAL_STYLES = [
  "border-gold/70 text-gold",
  "border-[#B8C4BD]/70 text-[#B8C4BD]",
  "border-[#B07A4A]/70 text-[#B07A4A]",
];

export default async function RankingPage({
  searchParams,
}: {
  searchParams: Promise<{ rodada?: string }>;
}) {
  const session = await auth();
  const { rodada } = await searchParams;
  const round = ["1", "2", "3"].includes(rodada ?? "")
    ? Number(rodada)
    : undefined;

  // Pontuação lê do snapshot travado — garante o lazy lock antes.
  await lockDueSnapshots();

  const [users, finished, predictions, userBadges] = await Promise.all([
    db.user.findMany({ select: { id: true, name: true } }),
    db.match.findMany({
      where: { status: "FINISHED", homeScore: { not: null } },
      include: { difficulty: true },
    }),
    db.prediction.findMany(),
    db.userBadge.findMany({ include: { badge: { select: { icon: true } } } }),
  ]);

  const badgesByUser = Map.groupBy(userBadges, (ub) => ub.userId);

  const standings = computeStandings(
    users,
    finished.map((m) => ({
      id: m.id,
      round: m.round,
      homeScore: m.homeScore!,
      awayScore: m.awayScore!,
      probabilities: m.difficulty,
    })),
    predictions,
    round,
  );

  const podium = standings.filter((r) => r.played > 0).slice(0, 3);
  const rest = standings.filter((r) => !podium.includes(r));

  return (
    <main className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-lg font-bold tracking-wide text-light uppercase">
          Ranking
        </h1>
        <nav className="flex gap-1.5">
          {[
            { label: "Geral", href: "/ranking", active: round === undefined },
            ...[1, 2, 3].map((r) => ({
              label: `${r}ª`,
              href: `/ranking?rodada=${r}`,
              active: round === r,
            })),
          ].map((t) => (
            <Link
              key={t.label}
              href={t.href}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                t.active
                  ? "border-gold bg-gold text-night"
                  : "border-line text-dim hover:text-light"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </div>

      {podium.length > 0 && (
        <div className="flex items-end justify-center gap-3">
          {[1, 0, 2].map((idx) => {
            const row = podium[idx];
            if (!row) return null;
            const heights = ["h-28", "h-21", "h-16"];
            return (
              <div key={row.userId} className="w-26 text-center">
                <p
                  className={`mb-1.5 truncate text-[12.5px] font-semibold ${
                    row.userId === session?.user.id ? "text-gold" : "text-light"
                  }`}
                >
                  {row.name}
                </p>
                <div
                  className={`flex ${heights[idx]} flex-col items-center justify-center gap-0.5 rounded-t-xl border border-b-0 bg-gradient-to-b from-pitch-2 to-pitch ${MEDAL_STYLES[idx]}`}
                >
                  <span className="font-num tabular text-2xl font-bold">
                    {row.total}
                  </span>
                  <span className="text-[10px] text-dim">
                    {row.position}º lugar
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ol className="space-y-1.5">
        {rest.map((row) => (
          <li
            key={row.userId}
            className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 ${
              row.userId === session?.user.id
                ? "border-gold/50 bg-gold/10"
                : "border-line bg-pitch"
            }`}
          >
            <span className="font-num tabular w-7 text-sm text-dim">
              {row.position}º
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-light">
                {row.name}
              </p>
              <p className="text-[11.5px] text-dim">
                <span className="text-gold/80">
                  {levelInfo(row.total).name}
                </span>{" "}
                · {row.exacts} exatos · {row.winners} vencedores{" "}
                {(badgesByUser.get(row.userId) ?? [])
                  .map((ub) => ub.badge.icon)
                  .join(" ")}
              </p>
            </div>
            <span className="font-num tabular text-lg font-bold text-light">
              {row.total}
            </span>
          </li>
        ))}
      </ol>

      {standings.every((r) => r.played === 0) && (
        <p className="py-6 text-center text-sm text-dim">
          Ninguém pontuou ainda. O placar abre quando o primeiro jogo
          terminar.
        </p>
      )}
    </main>
  );
}
