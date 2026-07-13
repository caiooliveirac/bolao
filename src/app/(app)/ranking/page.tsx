import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { DuelList, type DuelListItem } from "@/components/ranking/duel-list";
import { LiveBoard } from "@/components/ranking/live-board";
import { RoastBoard } from "@/components/ranking/roast-board";
import { RoundAwards } from "@/components/ranking/round-awards";
import { LocalTime } from "@/components/ui/local-time";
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
import { computeUserStats } from "@/lib/gamification";
import {
  buildRankingRoundSnapshots,
  computeStandings,
  parseRankingRoundKey,
  standingsDelta,
  type StandingRow,
} from "@/lib/ranking";
import { hasScoringResult, scoringResultOf } from "@/lib/match-result";
import { computeMatchRoasts } from "@/lib/roasts";
import { scorePrediction } from "@/lib/scoring";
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

const RECENT_MATCH_LIMIT = 30;

type RankingFilter =
  | "geral"
  | "ultimos-10"
  | "grupos"
  | "mata-mata"
  | "zebras"
  | "exatos";

interface SocialRadarEvent {
  id: string;
  scope: "agora" | "rodada";
  icon: string;
  title: string;
  body: string;
  chips: string[];
  score: number;
}

const FILTER_TABS: Array<{ id: RankingFilter; label: string }> = [
  { id: "geral", label: "Geral" },
  { id: "ultimos-10", label: "Últ. 10" },
  { id: "grupos", label: "Grupos" },
  { id: "mata-mata", label: "Mata-mata" },
  { id: "zebras", label: "Zebras" },
  { id: "exatos", label: "Exatos" },
];

function normalizeFilter(
  raw: string | undefined,
  round: number | undefined,
): RankingFilter {
  if (round !== undefined) return "geral";
  return FILTER_TABS.some((tab) => tab.id === raw)
    ? (raw as RankingFilter)
    : "geral";
}

function rerankRows(
  rows: StandingRow[],
  metricOf: (row: StandingRow) => number,
): StandingRow[] {
  const sorted = [...rows].sort(
    (a, b) =>
      metricOf(b) - metricOf(a) ||
      b.total - a.total ||
      b.exacts - a.exacts ||
      b.winners - a.winners ||
      a.name.localeCompare(b.name, "pt-BR"),
  );

  let lastKey = "";
  let lastPosition = 0;
  return sorted.map((row, index) => {
    const key = `${metricOf(row)}|${row.total}|${row.exacts}|${row.winners}`;
    const position = key === lastKey ? lastPosition : index + 1;
    lastKey = key;
    lastPosition = position;
    return { ...row, position };
  });
}

function summarizeNames(names: string[], limit = 2): string {
  if (names.length === 0) return "ninguém";
  if (names.length <= limit) return names.join(", ");
  return `${names.slice(0, limit).join(", ")} +${names.length - limit}`;
}

function unionIdsFromSnapshots(
  snapshots: Array<{ matchIds: string[] }>,
  endIndex: number,
): string[] {
  const ids = new Set<string>();
  for (let i = 0; i <= endIndex; i += 1) {
    for (const matchId of snapshots[i]?.matchIds ?? []) ids.add(matchId);
  }
  return [...ids];
}

export default async function RankingPage({
  searchParams,
}: {
  searchParams: Promise<{
    rodada?: string;
    jogador?: string;
    compare?: string;
    filtro?: string;
  }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/entrar");
  const { rodada, jogador, compare, filtro } = await searchParams;
  const roundKey = parseRankingRoundKey(rodada);
  const round = roundKey && ["1", "2", "3"].includes(roundKey)
    ? Number(roundKey)
    : undefined;
  const rankingFilter = normalizeFilter(filtro, round);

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
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  const matchById = new Map(allMatches.map((m) => [m.id, m]));
  const rankingRoundSnapshots = buildRankingRoundSnapshots(
    allMatches.map((m) => ({ id: m.id, round: m.round, status: m.status })),
  );
  const rankingRoundIndex = new Map(
    rankingRoundSnapshots.map((snapshot, index) => [snapshot.key, index]),
  );

  // Etapa selecionada nas abas. `round` (numérico) só cobre grupos 1/2/3; as
  // fases de mata-mata (r16/qf/sf…) viram "rodada" aqui via seus matchIds,
  // pra terem classificação própria em vez de cair na visão Geral.
  const selectedSnapshot =
    roundKey !== undefined
      ? rankingRoundSnapshots.find((s) => s.key === roundKey) ?? null
      : null;
  const isGeral = roundKey === undefined;
  const isKnockoutStage = selectedSnapshot?.kind === "knockout";
  const stageMatchIdSet =
    isKnockoutStage && selectedSnapshot
      ? new Set(selectedSnapshot.matchIds)
      : null;

  const finished = allMatches.filter(
    (m) => m.status === "FINISHED" && hasScoringResult(m),
  );

  const rankingMatches = finished.flatMap((m) => {
    const result = scoringResultOf(m);
    return result
      ? [{
          id: m.id,
          round: m.round,
          homeScore: m.homeScore!,
          awayScore: m.awayScore!,
          regulationHomeScore: result.homeGoals,
          regulationAwayScore: result.awayGoals,
          probabilities: m.difficulty,
        }]
      : [];
  });
  // Jogos que alimentam a classificação da visão atual: só os da etapa quando
  // uma fase de mata-mata está selecionada; senão, todos os encerrados.
  const stageRankingMatches =
    isKnockoutStage && stageMatchIdSet
      ? rankingMatches.filter((m) => stageMatchIdSet.has(m.id))
      : rankingMatches;
  const finishedInputs = finished.flatMap((m) => {
    const result = scoringResultOf(m);
    return result
      ? [{
          id: m.id,
          kickoffAt: m.kickoffAt,
          homeScore: result.homeGoals,
          awayScore: result.awayGoals,
          probabilities: m.difficulty,
        }]
      : [];
  });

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
      regulationHomeScore: m.regulationHomeScore,
      regulationAwayScore: m.regulationAwayScore,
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

  const stageProgressSnapshots = rankingRoundSnapshots.filter(
    (snapshot) => snapshot.complete,
  );
  const stageProgressByUser = new Map<
    string,
    Array<{ key: string; label: string; position: number; total: number }>
  >();
  for (const [snapshotIndex, snapshot] of stageProgressSnapshots.entries()) {
    const cumulativeIds = unionIdsFromSnapshots(
      rankingRoundSnapshots,
      rankingRoundIndex.get(snapshot.key) ?? snapshotIndex,
    );
    const cumulativeRankingMatches = finished
      .filter((match) => cumulativeIds.includes(match.id))
      .flatMap((m) => {
        const result = scoringResultOf(m);
        return result
          ? [{
              id: m.id,
              round: m.round,
              homeScore: m.homeScore!,
              awayScore: m.awayScore!,
              regulationHomeScore: result.homeGoals,
              regulationAwayScore: result.awayGoals,
              probabilities: m.difficulty,
            }]
          : [];
      });
    const cumulativeBonusPoints = new Map(
      users.map((u) => [
        u.id,
        (bonuses.get(u.id) ?? [])
          .filter((bonus) =>
            snapshot.kind === "group"
              ? bonus.round <= (snapshot.groupRound ?? 0)
              : bonus.round <= 3,
          )
          .reduce((sum, bonus) => sum + bonus.points, 0),
      ]),
    );
    const cumulativeBracketInputs = allMatches
      .filter(
        (match) =>
          match.round === null && cumulativeIds.includes(match.id),
      )
      .map((m) => ({
        id: m.id,
        homeTeam: m.homeTeam,
        awayTeam: m.awayTeam,
        homeScore: m.homeScore,
        awayScore: m.awayScore,
        status: m.status,
        advancedSide: m.advancedSide,
      }));
    const snapshotBracketPoints = bracketPointsByUser(
      bracketPicks,
      resolveBracket(cumulativeBracketInputs),
    );
    const snapshotTotals = withTournament(cumulativeBonusPoints);
    for (const [uid, pts] of snapshotBracketPoints) {
      snapshotTotals.set(uid, (snapshotTotals.get(uid) ?? 0) + pts);
    }
    const snapshotStandings = computeStandings(
      users,
      cumulativeRankingMatches,
      predictions,
      undefined,
      snapshotTotals,
    );
    for (const row of snapshotStandings) {
      const acc = stageProgressByUser.get(row.userId) ?? [];
      acc.push({
        key: snapshot.key,
        label: snapshot.tabLabel,
        position: row.position,
        total: row.total,
      });
      stageProgressByUser.set(row.userId, acc);
    }
  }

  const generalBonusPoints = withTournament(bonusPointsByUser(bonuses));
  const roundBonusPoints =
    round === undefined ? generalBonusPoints : bonusPointsByUser(bonuses, round);

  const baseStandings = isKnockoutStage
    ? computeStandings(users, stageRankingMatches, predictions, undefined)
    : computeStandings(
        users,
        rankingMatches,
        predictions,
        round,
        roundBonusPoints,
      );

  const recentTenMatchIds = new Set(
    finishedInputs
      .slice(-10)
      .map((m) => m.id),
  );

  const standings = (() => {
    if (round !== undefined) return baseStandings;
    if (isKnockoutStage) return baseStandings;

    switch (rankingFilter) {
      case "ultimos-10":
        return computeStandings(
          users,
          rankingMatches.filter((m) => recentTenMatchIds.has(m.id)),
          predictions,
          undefined,
        );
      case "grupos":
        return computeStandings(
          users,
          rankingMatches.filter((m) => m.round !== null),
          predictions,
          undefined,
          bonusPointsByUser(bonuses),
        );
      case "mata-mata":
        return computeStandings(
          users,
          rankingMatches.filter((m) => m.round === null),
          predictions,
          undefined,
        );
      case "zebras":
        return rerankRows(baseStandings, (row) => row.rarityPoints);
      case "exatos":
        return rerankRows(baseStandings, (row) => row.exacts);
      default:
        return baseStandings;
    }
  })();

  // Elo é sempre do ranking GERAL, mesmo olhando uma rodada/etapa isolada.
  const overall =
    isGeral
      ? baseStandings
      : computeStandings(
          users,
          rankingMatches,
          predictions,
          undefined,
          generalBonusPoints,
        );
  const tierByUser = assignTiers(overall);

  const completedRounds = [1, 2, 3].filter((r) => {
    const matches = allMatches.filter((m) => m.round === r);
    return (
      matches.length > 0 &&
      matches.every((m) => m.status === "FINISHED" && hasScoringResult(m))
    );
  });

  const roundProgressByUser = stageProgressByUser;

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
  // Ids visíveis para o Consenso do grupo (mesma régua, usada bem antes lá
  // embaixo em latestRoundConsensus — precisa existir antes do primeiro uso).
  const visibleIds = new Set(users.map((u) => u.id));

  // "Cravou ou passou longe?" — zoeira jogo a jogo das últimas 4 encerradas.
  const matchRoasts = computeMatchRoasts(
    users,
    finished.flatMap((m) => {
      const result = scoringResultOf(m);
      return result
        ? [{
            id: m.id,
            homeTeam: m.homeTeam,
            awayTeam: m.awayTeam,
            kickoffAt: m.kickoffAt,
            homeGoals: result.homeGoals,
            awayGoals: result.awayGoals,
          }]
        : [];
    }),
    predictions.filter((p) => visibleIds.has(p.userId)),
  );
  const betsByUser =
    betsPublic && isGeral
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
    isGeral && latestRound > 1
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
  const selectedUserId = users.some((u) => u.id === jogador) ? jogador! : null;
  const compareUserId =
    selectedUserId && compare && compare !== selectedUserId && users.some((u) => u.id === compare)
      ? compare
      : null;
  const selectedRow = selectedUserId
    ? standings.find((r) => r.userId === selectedUserId) ?? null
    : null;
  const selectedTier = selectedUserId
    ? tierByUser.get(selectedUserId) ?? null
    : null;
  const selectedStats = selectedUserId
    ? computeUserStats(
        finishedInputs,
        new Map(
          predictions
            .filter((p) => p.userId === selectedUserId)
            .map((p) => [
              p.matchId,
              {
                homeGoals: p.homeGoals,
                awayGoals: p.awayGoals,
                isDouble: p.isDouble,
              },
            ]),
        ),
      )
    : null;
  const compareRow = compareUserId
    ? standings.find((r) => r.userId === compareUserId) ?? null
    : null;
  const compareTier = compareUserId ? tierByUser.get(compareUserId) ?? null : null;
  const compareStats = compareUserId
    ? computeUserStats(
        finishedInputs,
        new Map(
          predictions
            .filter((p) => p.userId === compareUserId)
            .map((p) => [
              p.matchId,
              {
                homeGoals: p.homeGoals,
                awayGoals: p.awayGoals,
                isDouble: p.isDouble,
              },
            ]),
        ),
      )
    : null;
  const selectedRecentExact = selectedStats
    ? [...selectedStats.history]
        .reverse()
        .filter((h) => h.breakdown.exact)
        .slice(0, RECENT_MATCH_LIMIT)
    : [];
  const selectedRecentMisses = selectedStats
    ? [...selectedStats.history]
        .reverse()
        .filter((h) => h.breakdown.total === 0)
        .slice(0, RECENT_MATCH_LIMIT)
    : [];
  const selectedRecentForm = selectedStats
    ? [...selectedStats.history].reverse().slice(0, 12)
    : [];
  const selectedPredictionHeatmap = selectedUserId
    ? (() => {
        const counts = new Map<string, number>();
        for (const prediction of predictions.filter((p) => p.userId === selectedUserId)) {
          const key = `${Math.min(prediction.homeGoals, 4)}-${Math.min(prediction.awayGoals, 4)}`;
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        return counts;
      })()
    : new Map<string, number>();
  const selectedProgress = selectedUserId
    ? roundProgressByUser.get(selectedUserId) ?? []
    : [];
  const compareProgress = compareUserId
    ? roundProgressByUser.get(compareUserId) ?? []
    : [];

  const latestCompletedRound = completedRounds.at(-1) ?? null;
  const latestRoundMatches =
    latestCompletedRound == null
      ? []
      : allMatches.filter((m) => m.round === latestCompletedRound);
  const latestRoundAwards =
    latestCompletedRound == null
      ? []
      : computeRoundAwards(
          users,
          latestRoundMatches.flatMap((m) => {
            const result = scoringResultOf(m);
            return result
              ? [{
                  id: m.id,
                  homeScore: m.homeScore!,
                  awayScore: m.awayScore!,
                  regulationHomeScore: result.homeGoals,
                  regulationAwayScore: result.awayGoals,
                  probabilities: m.difficulty,
                }]
              : [];
          }),
          predictions.filter((p) => visibleForBets.has(p.userId)),
        );

  const previousGeneralPoints = new Map(
    users.map((u) => [
      u.id,
      (bonuses.get(u.id) ?? [])
        .filter((b) => b.round < latestRound)
        .reduce((sum, b) => sum + b.points, 0),
    ]),
  );
  const previousOverall =
    latestRound > 1
      ? computeStandings(
          users,
          rankingMatches.filter((m) => (m.round ?? 0) < latestRound),
          predictions,
          undefined,
          withTournament(previousGeneralPoints),
        )
      : null;
  const generalDeltas =
    latestRound > 1 && previousOverall ? standingsDelta(baseStandings, previousOverall) : null;

  const latestRoundStandings =
    latestCompletedRound == null
      ? []
      : computeStandings(
          users,
          rankingMatches,
          predictions,
          latestCompletedRound,
          bonusPointsByUser(bonuses, latestCompletedRound),
        );
  const latestRoundConsensus =
    latestCompletedRound == null
      ? null
      : computeConsensus(
          rankingMatches,
          predictions.filter((p) => visibleIds.has(p.userId)),
          latestCompletedRound,
        );

  const socialRadar = (() => {
    const events: SocialRadarEvent[] = [];
    const recentMatches = finished
      .slice()
      .sort((a, b) => b.kickoffAt.getTime() - a.kickoffAt.getTime())
      .slice(0, 3);

    for (const match of recentMatches) {
      const result = scoringResultOf(match);
      if (!result) continue;

      const rows = predictions
        .filter((p) => p.matchId === match.id && visibleForBets.has(p.userId))
        .map((p) => ({
          userId: p.userId,
          name: nameOf.get(p.userId) ?? "—",
          isDouble: p.isDouble,
          breakdown: scorePrediction(p, result, match.difficulty, {
            double: p.isDouble,
          }),
        }));
      if (rows.length === 0) continue;

      const label = `${flag(match.homeTeam)} ${match.homeTeam} ${result.homeGoals}–${result.awayGoals} ${match.awayTeam} ${flag(match.awayTeam)}`;
      const exactRows = rows.filter((r) => r.breakdown.exact);
      const zeroRows = rows.filter((r) => r.breakdown.total === 0);
      const zebraRows = rows.filter((r) => r.breakdown.rarityBonus >= 3);
      const doubleRows = rows.filter((r) => r.isDouble && r.breakdown.total > 0);
      const best = rows.toSorted((a, b) => b.breakdown.total - a.breakdown.total)[0];

      if (exactRows.length > 0) {
        events.push({
          id: `recent-exact:${match.id}`,
          scope: "agora",
          icon: exactRows.length === 1 ? "🎯" : "🎯",
          title:
            exactRows.length === 1
              ? `${exactRows[0].name} cravou sozinho`
              : `${exactRows.length} cravaram esse jogo`,
          body:
            exactRows.length === 1
              ? `${exactRows[0].name} foi o único a acertar ${label}.`
              : `${summarizeNames(exactRows.map((r) => r.name))} acertaram ${label}.`,
          chips: ["exato", `${exactRows.length} cravada(s)`],
          score: exactRows.length === 1 ? 96 : 80,
        });
      }

      if (zeroRows.length === rows.length) {
        events.push({
          id: `recent-collapse:${match.id}`,
          scope: "agora",
          icon: "💥",
          title: "Colapso coletivo",
          body: `Ninguém pontuou em ${label}. Foi o jogo mais cruel da janela curta.`,
          chips: ["todo mundo zerou", `${rows.length} cartelas`],
          score: 92,
        });
      } else if (zeroRows.length >= Math.ceil(rows.length * 0.6)) {
        events.push({
          id: `recent-zeroes:${match.id}`,
          scope: "agora",
          icon: "📉",
          title: "Jogo que puniu a maioria",
          body: `${zeroRows.length} de ${rows.length} pessoas zeraram em ${label}.`,
          chips: ["maioria zerou", `${zeroRows.length}/${rows.length}`],
          score: 72,
        });
      }

      if (zebraRows.length > 0) {
        events.push({
          id: `recent-zebra:${match.id}`,
          scope: "agora",
          icon: "🦓",
          title:
            zebraRows.length === 1
              ? "Zebra pescada em solitário"
              : "Zebra forte no radar",
          body:
            zebraRows.length === 1
              ? `${zebraRows[0].name} foi o único a encaixar zebra forte em ${label}.`
              : `${summarizeNames(zebraRows.map((r) => r.name))} acertaram zebra forte em ${label}.`,
          chips: ["zebra", `${zebraRows.length} acerto(s)`],
          score: zebraRows.length === 1 ? 90 : 78,
        });
      }

      if (doubleRows.length > 0) {
        const bestDouble = doubleRows.toSorted(
          (a, b) => b.breakdown.total - a.breakdown.total,
        )[0];
        events.push({
          id: `recent-double:${match.id}`,
          scope: "agora",
          icon: "⚡",
          title: "Dobra que mexeu no tabuleiro",
          body: `${bestDouble.name} converteu a dobra em ${bestDouble.breakdown.total} pts no ${label}.`,
          chips: ["dobra", `${doubleRows.length} ativa(s)`],
          score: 74,
        });
      }

      if (best.breakdown.total >= 10) {
        events.push({
          id: `recent-best:${match.id}`,
          scope: "agora",
          icon: "🏆",
          title: "Melhor cartela do jogo",
          body: `${best.name} puxou ${best.breakdown.total} pts em ${label}.`,
          chips: ["destaque", `${best.breakdown.total} pts`],
          score: 68,
        });
      }
    }

    if (latestCompletedRound != null) {
      const craque = latestRoundAwards.find((award) => award.id === "craque");
      if (craque?.winners.length) {
        events.push({
          id: `round-craque:${latestCompletedRound}`,
          scope: "rodada",
          icon: craque.icon,
          title: `Craque da ${latestCompletedRound}ª rodada`,
          body: `${summarizeNames(craque.winners.map((winner) => winner.name))} fecharam a rodada no topo.`,
          chips: ["rodada fechada", "pódio"],
          score: 95,
        });
      }

      if (generalDeltas) {
        const biggestRise = [...generalDeltas.entries()]
          .filter(([, delta]) => (delta ?? 0) > 0)
          .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0];
        if (biggestRise) {
          events.push({
            id: `round-rise:${latestCompletedRound}:${biggestRise[0]}`,
            scope: "rodada",
            icon: "🚀",
            title: "Maior arrancada da rodada",
            body: `${nameOf.get(biggestRise[0]) ?? "—"} subiu ${biggestRise[1]} posição(ões) no geral.`,
            chips: ["arrancada", `${biggestRise[1]} posição(ões)`],
            score: 88,
          });
        }

        const previousLeader = previousOverall?.[0];
        const currentLeader = baseStandings[0];
        if (
          previousLeader &&
          currentLeader &&
          previousLeader.userId !== currentLeader.userId
        ) {
          events.push({
            id: `round-leader:${latestCompletedRound}`,
            scope: "rodada",
            icon: "👑",
            title: "Troca de liderança",
            body: `${currentLeader.name} tomou o topo de ${previousLeader.name} após a ${latestCompletedRound}ª rodada.`,
            chips: ["liderança", "geral"],
            score: 99,
          });
        }
      }

      if (latestRoundConsensus) {
        const aheadOfConsensus = latestRoundStandings.filter(
          (row) => row.played > 0 && row.total > latestRoundConsensus.total,
        ).length;
        events.push({
          id: `round-consensus:${latestCompletedRound}`,
          scope: "rodada",
          icon: "🤖",
          title: "Como foi o consenso do grupo",
          body:
            aheadOfConsensus === 0
              ? `O consenso segurou a bronca e ninguém passou sua régua na ${latestCompletedRound}ª rodada.`
              : `${aheadOfConsensus} pessoa(s) bateram o consenso do grupo na ${latestCompletedRound}ª rodada.`,
          chips: ["consenso", `${latestRoundConsensus.total} pts`],
          score: 66,
        });
      }

      const cruelMatch = latestRoundMatches
        .flatMap((match) => {
          const result = scoringResultOf(match);
          if (!result) return [];
          const rows = predictions
            .filter((p) => p.matchId === match.id && visibleForBets.has(p.userId))
            .map((p) =>
              scorePrediction(p, result, match.difficulty, { double: p.isDouble }),
            );
          return rows.length > 0
            ? [{
                match,
                rows,
                zeroes: rows.filter((row) => row.total === 0).length,
              }]
            : [];
        })
        .sort((a, b) => b.zeroes - a.zeroes)[0];
      if (cruelMatch && cruelMatch.zeroes > 0) {
        const result = scoringResultOf(cruelMatch.match)!;
        events.push({
          id: `round-cruel:${latestCompletedRound}:${cruelMatch.match.id}`,
          scope: "rodada",
          icon: "☠️",
          title: "Jogo mais cruel da rodada",
          body: `${cruelMatch.zeroes} pessoa(s) zeraram em ${flag(cruelMatch.match.homeTeam)} ${cruelMatch.match.homeTeam} ${result.homeGoals}–${result.awayGoals} ${cruelMatch.match.awayTeam} ${flag(cruelMatch.match.awayTeam)}.`,
          chips: ["rodada fechada", `${cruelMatch.zeroes} zeros`],
          score: 77,
        });
      }
    }

    const recents = events
      .filter((event) => event.scope === "agora")
      .toSorted((a, b) => b.score - a.score)
      .slice(0, 5);
    const rounds = events
      .filter((event) => event.scope === "rodada")
      .toSorted((a, b) => b.score - a.score)
      .slice(0, 4);

    return { recents, rounds, all: [...recents, ...rounds] };
  })();

  const rankingHref = (
    userId?: string | null,
    compareId?: string | null,
    nextFilter?: string | null,
  ) => {
    const params = new URLSearchParams();
    if (roundKey !== undefined) params.set("rodada", roundKey);
    if (userId) params.set("jogador", userId);
    if (compareId) params.set("compare", compareId);
    if (nextFilter && nextFilter !== "geral") params.set("filtro", nextFilter);
    const query = params.toString();
    return query ? `/ranking?${query}` : "/ranking";
  };

  // Consenso do grupo: mediana dos palpites dos usuários visíveis. Régua,
  // não competidor — fora do pódio, dos elos e dos bônus. (visibleIds é
  // declarado no topo — ver latestRoundConsensus.)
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
      (isKnockoutStage
        ? stageMatchIdSet!.has(m.id)
        : round === undefined || m.round === round),
  );
  const liveBoard = liveMatches.length
    ? (() => {
        const projected = computeStandings(
          users,
          [
            ...stageRankingMatches,
            ...liveMatches.map((m) => ({
              id: m.id,
              round: m.round,
              homeScore: m.homeScore!,
              awayScore: m.awayScore!,
              probabilities: m.difficulty,
            })),
          ],
          predictions,
          isKnockoutStage ? undefined : round,
          isKnockoutStage
            ? undefined
            : round === undefined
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
      (m) => m.status === "FINISHED" && hasScoringResult(m),
    );

  const roundAwards = roundComplete
    ? computeRoundAwards(
        users,
        roundMatches.flatMap((m) => {
          const result = scoringResultOf(m);
          return result
            ? [{
                id: m.id,
                homeScore: m.homeScore!,
                awayScore: m.awayScore!,
                regulationHomeScore: result.homeGoals,
                regulationAwayScore: result.awayGoals,
                probabilities: m.difficulty,
              }]
            : [];
        }),
        predictions.filter((p) => visibleIds.has(p.userId)),
      )
    : [];

  const roundEditorial =
    round !== undefined
      ? (() => {
          const rows = predictions.filter((p) =>
            roundMatches.some((m) => m.id === p.matchId),
          );
          const completedScored = roundMatches.flatMap((m) => {
            const result = scoringResultOf(m);
            return result ? [{ match: m, result }] : [];
          });
          const exacts = completedScored.reduce(
            (sum, { match, result }) =>
              sum +
              rows.filter(
                (p) =>
                  p.matchId === match.id &&
                  p.homeGoals === result.homeGoals &&
                  p.awayGoals === result.awayGoals,
              ).length,
            0,
          );
          const toughest = completedScored
            .filter(({ match }) => match.difficulty)
            .toSorted((a, b) => {
              const pa = Math.min(
                a.match.difficulty!.homeWinProbability,
                a.match.difficulty!.drawProbability,
                a.match.difficulty!.awayWinProbability,
              );
              const pb = Math.min(
                b.match.difficulty!.homeWinProbability,
                b.match.difficulty!.drawProbability,
                b.match.difficulty!.awayWinProbability,
              );
              return pa - pb;
            })[0];
          return {
            exacts,
            toughest,
            cards: rows.length,
            awards: roundAwards.slice(0, 2),
          };
        })()
      : null;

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
            { label: "Geral", href: "/ranking", active: roundKey === undefined },
            ...rankingRoundSnapshots.map((snapshot) => ({
              label: snapshot.tabLabel,
              href: `/ranking?rodada=${snapshot.key}`,
              active: roundKey === snapshot.key,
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

      {isGeral && (
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {FILTER_TABS.map((tab) => (
            <Link
              key={tab.id}
              href={rankingHref(selectedUserId, compareUserId, tab.id)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${
                rankingFilter === tab.id
                  ? "border-gold bg-gold text-night"
                  : "border-line text-dim hover:text-light"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      )}

      {roundEditorial && (
        <section className="rounded-2xl border border-line bg-pitch px-4 py-3">
          <p className="text-[11px] font-semibold tracking-wide text-gold uppercase">
            Editorial da {round}ª rodada
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-line bg-night/35 px-3 py-2">
              <p className="text-[10px] tracking-wide text-dim uppercase">Cartelas lidas</p>
              <p className="font-num text-lg font-bold text-light">{roundEditorial.cards}</p>
            </div>
            <div className="rounded-xl border border-line bg-night/35 px-3 py-2">
              <p className="text-[10px] tracking-wide text-dim uppercase">Cravadas da rodada</p>
              <p className="font-num text-lg font-bold text-light">{roundEditorial.exacts}</p>
            </div>
            <div className="rounded-xl border border-line bg-night/35 px-3 py-2 sm:col-span-2">
              <p className="text-[10px] tracking-wide text-dim uppercase">Jogo mais espinhoso</p>
              <p className="text-[12px] font-semibold text-light">
                {roundEditorial.toughest
                  ? `${flag(roundEditorial.toughest.match.homeTeam)} ${roundEditorial.toughest.match.homeTeam} × ${roundEditorial.toughest.match.awayTeam} ${flag(roundEditorial.toughest.match.awayTeam)}`
                  : "Aguardando dificuldades travadas"}
              </p>
            </div>
          </div>
          {roundEditorial.awards.length > 0 && (
            <p className="mt-2 text-[11.5px] text-dim">
              {roundEditorial.awards.map((award) => `${award.icon} ${award.name}`).join(" · ")}
            </p>
          )}
        </section>
      )}

      {isGeral && latestCompletedRound !== null && latestRoundAwards.length > 0 && (
        <section className="rounded-2xl border border-line bg-pitch px-4 py-3">
          <p className="text-[11px] font-semibold tracking-wide text-gold uppercase">
            Destaques da última rodada
          </p>
          <p className="mt-0.5 text-[12px] text-dim">{latestCompletedRound}ª rodada fechada</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {latestRoundAwards.slice(0, 3).map((award) => (
              <div key={award.id} className="rounded-xl border border-line bg-night/35 px-3 py-2.5">
                <p className="text-[12px] font-semibold text-light">
                  {award.icon} {award.name}
                </p>
                <p className="mt-1 text-[11px] text-dim">
                  {award.winners.map((winner) => winner.name).join(", ") || "—"}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {isGeral && <RoastBoard roasts={matchRoasts} />}

      {roundKey && ["r32", "r16", "qf", "sf", "final"].includes(roundKey) && (
        <section className="rounded-2xl border border-line bg-pitch px-4 py-3">
          <p className="text-[11px] font-semibold tracking-wide text-gold uppercase">
            Etapa do mata-mata
          </p>
          <p className="mt-0.5 text-[12px] text-dim">
            {rankingRoundSnapshots.find((snapshot) => snapshot.key === roundKey)?.title ?? "—"}
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {rankingRoundSnapshots
              .filter((snapshot) => snapshot.kind === "knockout")
              .map((snapshot) => (
                <div
                  key={snapshot.key}
                  className={`rounded-xl border px-3 py-2 ${
                    roundKey === snapshot.key
                      ? "border-gold bg-gold/10"
                      : snapshot.complete
                        ? "border-line bg-night/35"
                        : "border-dashed border-line bg-night/20"
                  }`}
                >
                  <p className="text-[10px] tracking-wide text-dim uppercase">
                    {snapshot.tabLabel}
                  </p>
                  <p className="text-[12px] font-semibold text-light">
                    {snapshot.title}
                  </p>
                  <p className="text-[11px] text-dim">
                    {snapshot.complete ? "fechada" : `${snapshot.matchCount || snapshot.matchIds.length} jogo(s)`}
                  </p>
                </div>
              ))}
          </div>
        </section>
      )}

      {isGeral && socialRadar.all.length > 0 && (
        <section className="rounded-2xl border border-line bg-pitch px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-gold uppercase">
                Radar social
              </p>
              <p className="text-[12px] text-dim">
                recortes curtos mudam rápido · rodada fechada segura as narrativas maiores
              </p>
            </div>
            <span className="font-num text-sm text-dim">
              {socialRadar.all.length} sinais
            </span>
          </div>

          <div className="mt-3 grid gap-3 xl:grid-cols-2">
            {[
              {
                key: "agora",
                title: "Agora",
                subtitle: "últimos jogos encerrados",
                items: socialRadar.recents,
              },
              {
                key: "rodada",
                title: "Rodada fechada",
                subtitle: "sinais mais estáveis",
                items: socialRadar.rounds,
              },
            ].map((column) => (
              <div
                key={column.key}
                className="rounded-2xl border border-line bg-night/25 p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-light">
                      {column.title}
                    </p>
                    <p className="text-[11px] text-dim">{column.subtitle}</p>
                  </div>
                  <span className="font-num text-sm text-dim">
                    {column.items.length}
                  </span>
                </div>

                {column.items.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-line px-3 py-5 text-center text-[12px] text-dim">
                    Nenhum sinal relevante nesse recorte agora.
                  </p>
                ) : (
                  <div className="max-h-90 space-y-2 overflow-y-auto overscroll-contain pr-1">
                    {column.items.map((item) => (
                      <article
                        key={item.id}
                        className="rounded-xl border border-line bg-pitch px-3 py-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-[12.5px] font-semibold text-light">
                              {item.icon} {item.title}
                            </p>
                            <p className="mt-1 text-[11.5px] text-dim">
                              {item.body}
                            </p>
                          </div>
                          <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold text-dim">
                            {item.scope === "agora" ? "curto" : "rodada"}
                          </span>
                        </div>

                        {item.chips.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {item.chips.map((chip) => (
                              <span
                                key={`${item.id}:${chip}`}
                                className="rounded-full border border-line bg-night/35 px-2 py-0.5 text-[10px] text-dim"
                              >
                                {chip}
                              </span>
                            ))}
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {selectedUserId && selectedRow && selectedStats && (
        <section className="rounded-2xl border border-gold/40 bg-gradient-to-br from-pitch-2 to-night p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] tracking-wide text-dim uppercase">
                Destaque do ranking
              </p>
              <h2 className="text-lg font-bold text-light">
                {selectedTier?.icon} {selectedRow.name}
              </h2>
              <p className="text-[12px] text-dim">
                {selectedRow.position}º lugar · {selectedRow.total} pts ·{" "}
                {selectedTier?.name ?? "Sem elo"}
              </p>
              {selectedProgress.length > 0 && (
                <p className="mt-1 text-[11px] text-dim">
                  evolução: {selectedProgress.map((step) => `${step.label} ${step.position}º`).join(" · ")}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {compareUserId && (
                <Link
                  href={rankingHref(selectedUserId, null, rankingFilter)}
                  className="rounded-full border border-line px-3 py-1.5 text-[11px] font-semibold text-dim hover:border-gold/50 hover:text-gold"
                >
                  Limpar comparação
                </Link>
              )}
              <Link
                href={rankingHref(null, null, rankingFilter)}
                className="rounded-full border border-line px-3 py-1.5 text-[11px] font-semibold text-dim hover:border-gold/50 hover:text-gold"
              >
                Limpar destaque
              </Link>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            {[
              ["Exatos", selectedStats.exacts],
              ["Vencedores", selectedStats.winners],
              ["Sequência", selectedStats.currentStreak],
              ["Zebras fortes", selectedStats.bigZebraHits],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-xl border border-line bg-night/40 px-3 py-2"
              >
                <p className="font-num tabular text-xl font-bold text-light">
                  {value}
                </p>
                <p className="text-[10.5px] tracking-wide text-dim uppercase">
                  {label}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[12px] text-dim">
            {selectedStats.played} jogo(s) pontuados · {selectedStats.bestStreak} de melhor sequência · {selectedRow.rarityPoints} pts de zebra
          </p>

          <div className="mt-3 rounded-2xl border border-line bg-night/30 p-3">
            <p className="text-sm font-semibold text-light">Forma recente</p>
            <p className="mt-1 text-[11px] text-dim">últimos 12 jogos pontuados pelo histórico</p>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {selectedRecentForm.map((item) => {
                const match = matchById.get(item.matchId);
                const tone = item.breakdown.exact
                  ? "border-gold bg-gold/15 text-gold"
                  : item.breakdown.total > 0
                    ? "border-success/40 bg-success/10 text-success"
                    : "border-danger/40 bg-danger/10 text-danger";
                return (
                  <div
                    key={`form:${item.matchId}`}
                    className={`min-w-18 rounded-xl border px-2 py-2 text-center ${tone}`}
                  >
                    <p className="font-num text-base font-bold">{item.breakdown.total}</p>
                    <p className="truncate text-[10px]">
                      {match ? `${match.homeTeam.slice(0, 3)}×${match.awayTeam.slice(0, 3)}` : "Jogo"}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {(badgesByUser.get(selectedUserId) ?? []).length > 0 && (
            <div className="mt-3 rounded-2xl border border-line bg-night/30 p-3">
              <p className="text-sm font-semibold text-light">Coleção desbloqueada</p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[18px] text-gold">
                {(badgesByUser.get(selectedUserId) ?? [])
                  .slice(0, 10)
                  .map((ub) => (
                    <span key={ub.badgeId} className="rounded-full border border-line bg-pitch px-2 py-1">
                      {ub.badge.icon}
                    </span>
                  ))}
              </div>
            </div>
          )}

          {compareUserId && compareRow && compareStats && (
            <div className="mt-4 rounded-2xl border border-line bg-night/30 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-light">Comparar jogadores</p>
                  <p className="text-[11px] text-dim">
                    {selectedRow.name} versus {compareRow.name}
                  </p>
                </div>
                <p className="text-[11px] text-dim">comparativo lado a lado</p>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {[
                  {
                    name: selectedRow.name,
                    row: selectedRow,
                    stats: selectedStats,
                    tier: selectedTier,
                    progress: selectedProgress,
                  },
                  {
                    name: compareRow.name,
                    row: compareRow,
                    stats: compareStats,
                    tier: compareTier,
                    progress: compareProgress,
                  },
                ].map((player) => (
                  <div key={player.row.userId} className="rounded-xl border border-line bg-pitch px-3 py-2.5">
                    <p className="font-semibold text-light">
                      {player.tier?.icon} {player.name}
                    </p>
                    <p className="text-[11px] text-dim">
                      {player.row.position}º · {player.row.total} pts · {player.stats.exacts} exatos
                    </p>
                    {player.progress.length > 0 && (
                      <p className="mt-1 text-[11px] text-dim">
                        {player.progress.map((step) => `${step.label} ${step.position}º`).join(" · ")}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 grid gap-3 xl:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-2xl border border-line bg-night/30 p-3">
              <p className="text-sm font-semibold text-light">Mapa de palpites</p>
              <p className="mt-1 text-[11px] text-dim">até 4×4, agrupando 5+ no último quadrante</p>
              <div className="mt-3 overflow-x-auto">
                <div className="grid min-w-70 grid-cols-[auto_repeat(5,minmax(2.75rem,1fr))] gap-1 text-center text-[10px]">
                  <span />
                  {[0, 1, 2, 3, "4+"].map((away) => (
                    <span key={`away:${away}`} className="text-dim">{away}</span>
                  ))}
                  {[0, 1, 2, 3, "4+"].flatMap((home) => [
                    <span key={`home:${home}`} className="self-center text-dim">{home}</span>,
                    ...[0, 1, 2, 3, 4].map((away) => {
                      const count = selectedPredictionHeatmap.get(`${typeof home === "number" ? home : 4}-${away}`) ?? 0;
                      return (
                        <span
                          key={`cell:${home}:${away}`}
                          className={`rounded-lg border px-1 py-2 font-num ${
                            count > 0
                              ? count >= 3
                                ? "border-gold/60 bg-gold/15 text-gold"
                                : "border-line bg-pitch text-light"
                              : "border-line/60 bg-night/20 text-dim"
                          }`}
                        >
                          {count}
                        </span>
                      );
                    }),
                  ])}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-night/30 p-3">
              <p className="text-sm font-semibold text-light">Perfil público</p>
              <p className="mt-1 text-[12px] text-dim">
                {selectedStats.exacts >= 5
                  ? "Reputação de cirurgião de placares."
                  : selectedStats.bigZebraHits >= 2
                    ? "Especialista em palpites ousados."
                    : selectedStats.winners >= Math.max(1, Math.ceil(selectedStats.played * 0.7))
                      ? "Consistência alta no 1X2."
                      : "Jogador imprevisível, capaz de arrancadas rápidas."}
              </p>
              <p className="mt-2 text-[11px] text-dim">
                Melhor sequência: {selectedStats.bestStreak} · Escudos guardados: {selectedStats.shields} · Próximo escudo em {selectedStats.gamesToNextShield} jogo(s)
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {[
              {
                title: "Cravadas recentes",
                tone: "text-success",
                empty: "Nenhum placar exato ainda.",
                items: selectedRecentExact,
              },
              {
                title: "Errou tudo recentes",
                tone: "text-danger",
                empty: "Nenhum zero recente.",
                items: selectedRecentMisses,
              },
            ].map((section) => (
              <div
                key={section.title}
                className="rounded-2xl border border-line bg-night/35 p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <p className={`text-sm font-semibold ${section.tone}`}>
                      {section.title}
                    </p>
                    <p className="text-[11px] text-dim">
                      últimos {RECENT_MATCH_LIMIT} · arraste para ver mais
                    </p>
                  </div>
                  <span className="font-num tabular text-sm text-light">
                    {section.items.length}
                  </span>
                </div>

                {section.items.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-[12px] text-dim">
                    {section.empty}
                  </p>
                ) : (
                  <div className="max-h-84 space-y-2 overflow-y-auto overscroll-contain pr-1">
                    {section.items.map((item) => {
                      const match = matchById.get(item.matchId);
                      if (!match) return null;
                      const result = scoringResultOf(match);
                      if (!result) return null;

                      return (
                        <article
                          key={`${section.title}:${item.matchId}`}
                          className="rounded-xl border border-line bg-pitch px-3 py-2.5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[12.5px] font-semibold text-light">
                                {flag(match.homeTeam)} {match.homeTeam} × {match.awayTeam}{" "}
                                {flag(match.awayTeam)}
                              </p>
                              <p className="text-[10.5px] text-dim">
                                <LocalTime iso={match.kickoffAt.toISOString()} />
                                {match.round !== null && ` · ${match.round}ª rodada`}
                                {match.group && ` · grupo ${match.group}`}
                              </p>
                            </div>
                            <span
                              className={`font-num tabular text-sm font-bold ${
                                item.breakdown.total > 0 ? "text-success" : "text-danger"
                              }`}
                            >
                              {item.breakdown.total} pts
                            </span>
                          </div>

                          <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                            <div className="rounded-lg border border-line bg-night/40 px-2.5 py-2">
                              <p className="tracking-wide text-dim uppercase">Palpite</p>
                              <p className="font-num text-base font-bold text-light">
                                {item.prediction.homeGoals}–{item.prediction.awayGoals}
                              </p>
                            </div>
                            <div className="rounded-lg border border-line bg-night/40 px-2.5 py-2">
                              <p className="tracking-wide text-dim uppercase">Oficial 90 min</p>
                              <p className="font-num text-base font-bold text-light">
                                {result.homeGoals}–{result.awayGoals}
                              </p>
                            </div>
                          </div>

                          <p className="mt-2 text-[11px] text-dim">
                            {item.breakdown.exact
                              ? "🎯 Cravou o placar"
                              : item.shielded
                                ? "🛡️ Zerou, mas um escudo segurou a sequência"
                                : "💥 Errou tudo"}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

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
              <Link
                key={row.userId}
                href={rankingHref(row.userId)}
                className={`w-26 text-center ${selectedUserId === row.userId ? "scale-[1.02]" : "hover:opacity-90"}`}
              >
                <p
                  className={`mb-1 truncate text-[12.5px] font-semibold ${
                    row.userId === session?.user.id ? "text-gold" : "text-light"
                  }`}
                >
                  {tierByUser.get(row.userId)?.icon} {row.name}{" "}
                  {movement(row.userId)}
                </p>
                <p className="mb-1 text-[10px] text-dim">
                  {row.exacts} exatos · {row.winners} vencedores
                </p>
                <p className="mb-1 text-[10px] text-dim">
                  {(badgesByUser.get(row.userId) ?? [])
                    .slice(0, 2)
                    .map((ub) => ub.badge.icon)
                    .join(" ")}
                  {(badgesByUser.get(row.userId)?.length ?? 0) > 2
                    ? ` +${(badgesByUser.get(row.userId)?.length ?? 0) - 2}`
                    : ""}
                </p>
                <div
                  className={`flex ${heights[idx]} flex-col items-center justify-center gap-0.5 rounded-t-xl border border-b-0 bg-gradient-to-b from-pitch-2 to-pitch ${MEDAL_STYLES[idx]} ${selectedUserId === row.userId ? "ring-1 ring-gold/60" : ""}`}
                >
                  <span className="font-num tabular text-2xl font-bold">
                    {row.total}
                  </span>
                  <span className="text-[10px] text-dim">
                    {row.position}º lugar
                  </span>
                </div>
              </Link>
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

      {!isKnockoutStage && consensus && (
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
              row.userId === selectedUserId
                ? "border-gold bg-gold/10"
                : row.userId === session?.user.id
                ? "border-gold/50 bg-gold/10"
                : "border-line bg-pitch"
            }`}
          >
            <Link
              href={rankingHref(row.userId)}
              className="flex min-w-0 flex-1 items-center gap-3"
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
                    .slice(0, 3)
                    .map((ub) => ub.badge.icon)
                    .join(" ")}
                  {(badgesByUser.get(row.userId)?.length ?? 0) > 3 && (
                    <span> +{(badgesByUser.get(row.userId)?.length ?? 0) - 3}</span>
                  )}
                </p>
                {(roundProgressByUser.get(row.userId)?.length ?? 0) > 0 && (
                  <p className="mt-0.5 text-[10px] text-dim">
                    {(roundProgressByUser.get(row.userId) ?? [])
                      .map((step) => `${step.label} ${step.position}º`)
                      .join(" · ")}
                  </p>
                )}
              </div>
              <span className="font-num tabular text-lg font-bold text-light">
                {row.total}
              </span>
            </Link>
            {selectedUserId && row.userId !== selectedUserId && (
              <Link
                href={rankingHref(selectedUserId, row.userId, rankingFilter)}
                className="shrink-0 rounded-full border border-line px-2.5 py-1 text-[10px] font-semibold text-dim hover:border-gold/50 hover:text-gold"
              >
                comparar
              </Link>
            )}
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
