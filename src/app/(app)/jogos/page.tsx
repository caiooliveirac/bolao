import type { Metadata } from "next";

import { auth } from "@/auth";
import { LiveTicker } from "@/components/jogos/live-ticker";
import { MatchList } from "@/components/jogos/match-list";
import type { MatchView, OtherPredictionView } from "@/components/jogos/types";
import { LiveRefresh } from "@/components/ranking/live-refresh";
import { BonusTutorial } from "@/components/tutorial/bonus-tutorial";
import { db } from "@/lib/db";
import { difficultyLabel } from "@/lib/difficulty/presets";
import { lockDueSnapshots } from "@/lib/difficulty/snapshots";
import { liveStatusLabel } from "@/lib/livescore/labels";
import { regulationNote, scoringResultOf } from "@/lib/match-result";
import { isMatchLocked } from "@/lib/matches";
import { lambdasFromThreeWay } from "@/lib/probability";
import {
  breakdownParts,
  getRarityBonus,
  scorePrediction,
  type ThreeWayProbability,
} from "@/lib/scoring";
import { flag } from "@/lib/wc2026";

export const metadata: Metadata = { title: "Jogos — Bolão da Copa 2026" };

const pct = (v: number) => `${Math.round(v * 100)}%`;

function difficultyView(p: ThreeWayProbability) {
  const underdogProb = Math.min(
    p.homeWinProbability,
    p.drawProbability,
    p.awayWinProbability,
  );
  const maxBonus = getRarityBonus(underdogProb);
  return {
    label: difficultyLabel(p),
    zebraHint: maxBonus >= 2 ? `🦓 zebra pode render até +${maxBonus}` : null,
    tooltip: `Chances estimadas — mandante ${pct(p.homeWinProbability)} · empate ${pct(p.drawProbability)} · visitante ${pct(p.awayWinProbability)}`,
    probabilities: {
      home: p.homeWinProbability,
      draw: p.drawProbability,
      away: p.awayWinProbability,
    },
    lambdas: lambdasFromThreeWay(p),
  };
}

export default async function JogosPage() {
  const session = await auth();
  const userId = session!.user.id;
  const now = new Date();

  // Lazy lock (SPEC §5): leitura pós-kickoff congela snapshots devidos.
  await lockDueSnapshots(now);

  const [matches, myPredictions] = await Promise.all([
    db.match.findMany({
      orderBy: { kickoffAt: "asc" },
      include: {
        difficulty: true,
        events: { orderBy: [{ clockSeconds: "asc" }, { createdAt: "asc" }] },
      },
    }),
    db.prediction.findMany({ where: { userId } }),
  ]);

  const lockedIds = matches
    .filter((m) => isMatchLocked(m, now))
    .map((m) => m.id);

  // Palpites da galera saem do servidor SÓ para jogos travados (SPEC §6).
  const otherPredictions = lockedIds.length
    ? await db.prediction.findMany({
        where: { matchId: { in: lockedIds }, NOT: { userId } },
        include: { user: { select: { name: true } }, reactions: true },
        orderBy: { user: { name: "asc" } },
      })
    : [];

  const mine = new Map(myPredictions.map((p) => [p.matchId, p]));
  const othersByMatch = Map.groupBy(otherPredictions, (p) => p.matchId);
  const matchesById = new Map(matches.map((m) => [m.id, m]));

  // Minha dobra de cada rodada (máx. 1 — invariante da action).
  const myDoubleByRound = new Map(
    myPredictions
      .filter((p) => p.isDouble)
      .map((p) => [matchesById.get(p.matchId)?.round ?? null, p.matchId]),
  );

  const views: MatchView[] = matches.map((m) => {
    const locked = isMatchLocked(m, now);
    const finished = m.status === "FINISHED";
    const result = finished ? scoringResultOf(m) : null;
    const myPred = mine.get(m.id) ?? null;

    const myScore =
      result && myPred
        ? scorePrediction(myPred, result, m.difficulty, {
            double: myPred.isDouble,
          })
        : null;

    const others: OtherPredictionView[] = locked
      ? (othersByMatch.get(m.id) ?? []).map((p) => ({
          predictionId: p.id,
          name: p.user.name,
          homeGoals: p.homeGoals,
          awayGoals: p.awayGoals,
          isDouble: p.isDouble,
          total: result
            ? scorePrediction(p, result, m.difficulty, { double: p.isDouble })
                .total
            : null,
          reactions: [...Map.groupBy(p.reactions, (r) => r.emoji)]
            .map(([emoji, rs]) => ({ emoji, count: rs.length }))
            .sort((a, b) => b.count - a.count),
          myReaction:
            p.reactions.find((r) => r.userId === userId)?.emoji ?? null,
        }))
      : [];

    const doubleMatchId = myDoubleByRound.get(m.round ?? null);
    const doubleMatch =
      doubleMatchId && doubleMatchId !== m.id
        ? matchesById.get(doubleMatchId)
        : null;

    return {
      id: m.id,
      group: m.group,
      round: m.round,
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      homeFlag: flag(m.homeTeam),
      awayFlag: flag(m.awayTeam),
      venue: m.venue,
      kickoffISO: m.kickoffAt.toISOString(),
      status: m.status,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      liveClock:
        m.status === "LIVE" ? liveStatusLabel(m.liveStatus, m.liveClock) : null,
      events: m.events.map((e) => ({
        id: e.id,
        type: e.type,
        side: e.side,
        minute: e.minute,
        player: e.player,
      })),
      locked,
      myPrediction: myPred
        ? {
            homeGoals: myPred.homeGoals,
            awayGoals: myPred.awayGoals,
            isDouble: myPred.isDouble,
          }
        : null,
      myDoubleElsewhere: doubleMatch
        ? {
            label: `${doubleMatch.homeTeam} × ${doubleMatch.awayTeam}`,
            locked: isMatchLocked(doubleMatch, now),
          }
        : null,
      regulationNote: m.status === "FINISHED" ? regulationNote(m) : null,
      myBreakdown: myScore ? breakdownParts(myScore) : null,
      myTotal: myScore ? myScore.total : null,
      others,
      difficulty: m.difficulty ? difficultyView(m.difficulty) : null,
    };
  });

  const liveViews = views.filter((v) => v.status === "LIVE");

  return (
    <main>
      {/* Com jogo rolando, o placar/timeline se renova sozinho (30s). */}
      {liveViews.length > 0 && <LiveRefresh seconds={30} />}
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="font-display text-lg font-bold tracking-wide text-light uppercase">
          Jogos
        </h1>
        <BonusTutorial />
      </div>
      <LiveTicker matches={liveViews} />
      <MatchList matches={views} />
    </main>
  );
}
