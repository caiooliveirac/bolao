import type { Metadata } from "next";
import Link from "next/link";

import { auth } from "@/auth";
import { DuelList, type DuelListItem } from "@/components/ranking/duel-list";
import { LiveBoard } from "@/components/ranking/live-board";
import { RoundAwards } from "@/components/ranking/round-awards";
import { computeRoundAwards } from "@/lib/awards";
import { resolveBracket } from "@/lib/bracket";
import { bracketPointsByUser } from "@/lib/bracket-scoring";
import {
  bonusPointsByUser,
  computeRoundBonuses,
  EARLY_BIRD_POINTS,
  MISSION_POINTS,
} from "@/lib/bonuses";
import { computeConsensus } from "@/lib/consensus";
import { db } from "@/lib/db";
import { liveStatusLabel } from "@/lib/livescore/labels";
import { lockDueSnapshots } from "@/lib/difficulty/snapshots";
import { ensureDuels, resolveDuel } from "@/lib/duels";
import { computeStandings, standingsDelta } from "@/lib/ranking";
import { assignTiers } from "@/lib/tiers";
import {
  betMultiplier,
  betWindowBoundaries,
  TOURNAMENT_BET_LABELS,
  tournamentPointsByUser,
  type TournamentBetType,
  type TournamentResults,
} from "@/lib/tournament-bets";
import { flag } from "@/lib/wc2026";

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
  // Duelos congelam quando o primeiro jogo da rodada trava (idempotente).
  await lockDueSnapshots();
  await ensureDuels();

  const isAdmin = session?.user?.role === "ADMIN";

  // Descobre o grupo do usuário para filtrar o ranking.
  const currentUser = isAdmin
    ? null
    : await db.user.findUnique({
        where: { id: session!.user.id },
        select: { groupId: true, group: { select: { name: true } } },
      });

  const usersWhere = isAdmin
    ? {}
    : currentUser?.groupId
      ? { groupId: currentUser.groupId }
      : { id: session!.user.id };

  const [users, allMatches, predictions, userBadges, tBets, tResults, bracketPicks] =
    await Promise.all([
      db.user.findMany({ where: usersWhere, select: { id: true, name: true } }),
      db.match.findMany({ include: { difficulty: true } }),
      db.prediction.findMany(),
      db.userBadge.findMany({ include: { badge: { select: { icon: true } } } }),
      db.tournamentBet.findMany(),
      db.tournamentResult.findMany(),
      db.bracketPick.findMany({
        select: { userId: true, matchId: true, advancingTeam: true },
      }),
    ]);

  const badgesByUser = Map.groupBy(userBadges, (ub) => ub.userId);

  const finished = allMatches.filter(
    (m) =>
      m.status === "FINISHED" && m.homeScore !== null && m.awayScore !== null,
  );

  const rankingMatches = finished.map((m) => ({
    id: m.id,
    round: m.round,
    homeScore: m.homeScore!,
    awayScore: m.awayScore!,
    probabilities: m.difficulty,
  }));

  // Bônus de rodada (missão/early bird) — só de rodadas completas.
  const bonuses = computeRoundBonuses(
    users.map((u) => u.id),
    allMatches.map((m) => ({
      id: m.id,
      round: m.round,
      kickoffAt: m.kickoffAt,
      finished: m.status === "FINISHED",
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      probabilities: m.difficulty,
    })),
    predictions,
  );

  // Apostas de torneio decididas entram SÓ no Geral (não pertencem a rodada).
  const results = Object.fromEntries(
    tResults.map((r) => [r.type, r.value]),
  ) as TournamentResults;
  const betBoundaries = betWindowBoundaries(allMatches);
  const tournamentPoints = tournamentPointsByUser(tBets, results, betBoundaries);
  const knockoutInputs = allMatches
    .filter((m) => m.round === null)
    .map((m) => ({
      id: m.id,
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      status: m.status,
      advancedSide: m.advancedSide,
    }));
  const bracketResolved = resolveBracket(knockoutInputs);
  const bracketPoints = bracketPointsByUser(bracketPicks, bracketResolved);
  const withTournament = (base: Map<string, number>) => {
    for (const [uid, pts] of tournamentPoints) {
      base.set(uid, (base.get(uid) ?? 0) + pts);
    }
    for (const [uid, pts] of bracketPoints) {
      base.set(uid, (base.get(uid) ?? 0) + pts);
    }
    return base;
  };

  const standings = computeStandings(
    users,
    rankingMatches,
    predictions,
    round,
    round === undefined
      ? withTournament(bonusPointsByUser(bonuses))
      : bonusPointsByUser(bonuses, round),
  );

  // Elo é sempre do ranking GERAL, mesmo olhando uma rodada isolada.
  const overall =
    round === undefined
      ? standings
      : computeStandings(
          users,
          rankingMatches,
          predictions,
          undefined,
          withTournament(bonusPointsByUser(bonuses)),
        );
  const tierByUser = assignTiers(overall);

  // Vitrine das apostas de torneio: pública desde o 1º kickoff do torneio
  // (copiar aposta alheia depois custa caro — o multiplicador já caiu).
  const firstKickoff = allMatches.length
    ? allMatches.reduce(
        (min, m) => (m.kickoffAt < min ? m.kickoffAt : min),
        allMatches[0].kickoffAt,
      )
    : null;
  const betsPublic = firstKickoff !== null && new Date() >= firstKickoff;
  const visibleForBets = new Set(users.map((u) => u.id));
  const betsByUser =
    betsPublic && round === undefined
      ? [...Map.groupBy(
          tBets.filter((b) => visibleForBets.has(b.userId)),
          (b) => b.userId,
        )]
      : [];

  // Selos da visão por rodada: missão cumprida / early bird.
  const roundBonusByUser =
    round === undefined
      ? null
      : new Map(
          users.map((u) => [
            u.id,
            (bonuses.get(u.id) ?? []).find((b) => b.round === round) ?? null,
          ]),
        );

  // Movimentação (geral): compara com a classificação antes da rodada
  // mais recente que já tem jogo encerrado.
  const latestRound = Math.max(
    0,
    ...rankingMatches.map((m) => m.round ?? 0),
  );
  const bonusesBeforeLatest = new Map(
    users.map((u) => [
      u.id,
      (bonuses.get(u.id) ?? [])
        .filter((b) => b.round < latestRound)
        .reduce((sum, b) => sum + b.points, 0),
    ]),
  );
  const deltas =
    round === undefined && latestRound > 1
      ? standingsDelta(
          standings,
          computeStandings(
            users,
            rankingMatches.filter((m) => (m.round ?? 0) < latestRound),
            predictions,
            undefined,
            bonusesBeforeLatest,
          ),
        )
      : null;

  const movement = (userId: string) => {
    const d = deltas?.get(userId);
    if (d == null || d === 0) return null;
    return d > 0 ? (
      <span className="text-[11px] font-semibold text-success">▲{d}</span>
    ) : (
      <span className="text-[11px] font-semibold text-danger">▼{-d}</span>
    );
  };

  const podium = standings.filter((r) => r.played > 0).slice(0, 3);
  const rest = standings.filter((r) => !podium.includes(r));

  // Consenso do grupo: mediana dos palpites dos usuários visíveis. Régua,
  // não competidor — fora do pódio, dos elos e dos bônus.
  const visibleIds = new Set(users.map((u) => u.id));
  const consensus = computeConsensus(
    rankingMatches,
    predictions.filter((p) => visibleIds.has(p.userId)),
    round,
  );
  const aboveConsensus = consensus
    ? standings.filter((r) => r.played > 0 && r.total > consensus.total).length
    : 0;
  const myRow = standings.find((r) => r.userId === session?.user.id);

  // Ranking ao vivo (Fase 8): parciais de jogos LIVE tratados como finais.
  // Reusa o motor normal — projeção é só computeStandings com mais jogos.
  const liveMatches = allMatches.filter(
    (m) =>
      m.status === "LIVE" &&
      m.homeScore !== null &&
      m.awayScore !== null &&
      (round === undefined || m.round === round),
  );
  const liveBoard = liveMatches.length
    ? (() => {
        const projected = computeStandings(
          users,
          [
            ...rankingMatches,
            ...liveMatches.map((m) => ({
              id: m.id,
              round: m.round,
              homeScore: m.homeScore!,
              awayScore: m.awayScore!,
              probabilities: m.difficulty,
            })),
          ],
          predictions,
          round,
          round === undefined
            ? withTournament(bonusPointsByUser(bonuses))
            : bonusPointsByUser(bonuses, round),
        );
        const current = new Map(standings.map((r) => [r.userId, r.position]));
        return {
          matches: liveMatches.map((m) => ({
            id: m.id,
            label: (() => {
              const status = liveStatusLabel(m.liveStatus, m.liveClock);
              return `${flag(m.homeTeam)} ${m.homeTeam} ${m.homeScore}–${m.awayScore} ${m.awayTeam} ${flag(m.awayTeam)}${status ? ` · ${status}` : ""}`;
            })(),
          })),
          moves: projected.map((p) => ({
            userId: p.userId,
            name: p.name,
            fromPosition: current.get(p.userId) ?? p.position,
            toPosition: p.position,
            projectedTotal: p.total,
            isMe: p.userId === session?.user.id,
          })),
        };
      })()
    : null;

  // Aba de rodada: prêmios (rodada completa) e duelos (placar parcial ou final).
  const roundMatches =
    round === undefined ? [] : allMatches.filter((m) => m.round === round);
  const roundComplete =
    roundMatches.length > 0 &&
    roundMatches.every(
      (m) => m.status === "FINISHED" && m.homeScore !== null && m.awayScore !== null,
    );

  const roundAwards = roundComplete
    ? computeRoundAwards(
        users,
        roundMatches.map((m) => ({
          id: m.id,
          homeScore: m.homeScore!,
          awayScore: m.awayScore!,
          probabilities: m.difficulty,
        })),
        predictions.filter((p) => visibleIds.has(p.userId)),
      )
    : [];

  const duelGroupWhere = isAdmin
    ? {}
    : currentUser?.groupId
      ? { groupId: currentUser.groupId }
      : null;
  const duelRows =
    round !== undefined && duelGroupWhere !== null
      ? await db.duel.findMany({
          where: { round, ...duelGroupWhere },
          orderBy: { id: "asc" },
        })
      : [];
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  const totalsByUser = new Map(standings.map((s) => [s.userId, s.total]));
  const duelItems: DuelListItem[] = duelRows.map((d) => ({
    ...resolveDuel(d, totalsByUser, roundComplete),
    nameA: nameOf.get(d.userAId) ?? "—",
    nameB: nameOf.get(d.userBId) ?? "—",
  }));

  const groupLabel = isAdmin
    ? null
    : currentUser?.group?.name ?? null;

  return (
    <main className="space-y-5">
      {!isAdmin && !currentUser?.groupId && (
        <p className="rounded-xl border border-line bg-pitch px-4 py-3 text-[12.5px] text-dim">
          Você ainda não foi adicionado a um grupo. Entre em contato com o
          organizador para aparecer no ranking completo.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-bold tracking-wide text-light uppercase">
            Ranking
          </h1>
          {groupLabel && (
            <p className="text-[11px] text-dim">{groupLabel}</p>
          )}
        </div>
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

      {liveBoard && (
        <LiveBoard matches={liveBoard.matches} moves={liveBoard.moves} />
      )}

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
                  {tierByUser.get(row.userId)?.icon} {row.name}{" "}
                  {movement(row.userId)}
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

      {round !== undefined && roundAwards.length > 0 && (
        <RoundAwards round={round} awards={roundAwards} />
      )}

      {round !== undefined && duelItems.length > 0 && (
        <DuelList round={round} duels={duelItems} />
      )}

      {consensus && (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-line bg-night/40 px-3.5 py-2.5">
          <span className="text-lg">🤖</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-light">
              Consenso do grupo
            </p>
            <p className="text-[11.5px] text-dim">
              mediana dos palpites · {consensus.exacts} exatos ·{" "}
              {consensus.winners} vencedores
              {myRow && myRow.played > 0 && (
                <span
                  className={
                    myRow.total > consensus.total
                      ? "text-success"
                      : myRow.total < consensus.total
                        ? "text-danger"
                        : "text-gold"
                  }
                >
                  {" "}
                  ·{" "}
                  {myRow.total > consensus.total
                    ? "você está na frente ✓"
                    : myRow.total < consensus.total
                      ? `você está ${consensus.total - myRow.total} pts atrás`
                      : "empatado com você"}
                </span>
              )}
              {aboveConsensus > 0 && ` · ${aboveConsensus} pessoa(s) acima`}
            </p>
          </div>
          <span className="font-num tabular text-lg font-bold text-dim">
            {consensus.total}
          </span>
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
                {row.name} {movement(row.userId)}
              </p>
              <p className="text-[11.5px] text-dim">
                {(() => {
                  const tier = tierByUser.get(row.userId);
                  return tier ? (
                    <span style={{ color: tier.color }}>
                      {tier.icon} {tier.name}
                    </span>
                  ) : (
                    <span>— sem elo</span>
                  );
                })()}{" "}
                · {row.exacts} exatos · {row.winners} vencedores{" "}
                {(() => {
                  const b = roundBonusByUser?.get(row.userId);
                  if (!b) return null;
                  return (
                    <span className="text-gold">
                      {b.missionDone &&
                        ` ${b.mission.icon} missão +${MISSION_POINTS}`}
                      {b.earlyBird && ` 🐦 early +${EARLY_BIRD_POINTS}`}
                    </span>
                  );
                })()}{" "}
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

      {betsByUser.length > 0 && (
        <details className="rounded-xl border border-line bg-pitch px-3.5 py-2.5">
          <summary className="cursor-pointer text-[12.5px] font-semibold text-dim hover:text-light">
            🔮 Apostas do torneio ({betsByUser.length})
          </summary>
          <ul className="mt-2 space-y-1.5">
            {betsByUser.map(([userId, bets], i) => (
              <li
                key={userId}
                className="bz-in flex flex-wrap items-baseline gap-x-2 text-[12px]"
                style={{ animationDelay: `${i * 0.06}s` }}
              >
                <span className="font-semibold text-light">
                  {nameOf.get(userId) ?? "—"}
                </span>
                {bets.map((b) => {
                  const meta = TOURNAMENT_BET_LABELS[b.type as TournamentBetType];
                  const mult = betMultiplier(b.updatedAt, betBoundaries);
                  return (
                    <span key={b.type} className="text-dim">
                      {meta.icon}{" "}
                      {b.type === "TOP_SCORER"
                        ? b.value
                        : `${flag(b.value)} ${b.value}`}
                      {mult < 1 && (
                        <span className="ml-0.5 text-[10px]">×{mult}</span>
                      )}
                    </span>
                  );
                })}
                {(tournamentPoints.get(userId) ?? 0) > 0 && (
                  <b className="font-num text-gold">
                    +{tournamentPoints.get(userId)}
                  </b>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      {standings.every((r) => r.played === 0) && (
        <p className="py-6 text-center text-sm text-dim">
          Ninguém pontuou ainda. O placar abre quando o primeiro jogo
          terminar.
        </p>
      )}
    </main>
  );
}
