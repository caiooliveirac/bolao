import type { Metadata } from "next";

import { auth } from "@/auth";
import { MatchList } from "@/components/jogos/match-list";
import type { MatchView, OtherPredictionView } from "@/components/jogos/types";
import { db } from "@/lib/db";
import { difficultyLabel } from "@/lib/difficulty/presets";
import { lockDueSnapshots } from "@/lib/difficulty/snapshots";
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
      include: { difficulty: true },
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
        include: { user: { select: { name: true } } },
        orderBy: { user: { name: "asc" } },
      })
    : [];

  const mine = new Map(myPredictions.map((p) => [p.matchId, p]));
  const othersByMatch = Map.groupBy(otherPredictions, (p) => p.matchId);

  const views: MatchView[] = matches.map((m) => {
    const locked = isMatchLocked(m, now);
    const finished =
      m.status === "FINISHED" && m.homeScore !== null && m.awayScore !== null;
    const result = finished
      ? { homeGoals: m.homeScore!, awayGoals: m.awayScore! }
      : null;
    const myPred = mine.get(m.id) ?? null;

    const myScore =
      result && myPred
        ? scorePrediction(myPred, result, m.difficulty)
        : null;

    const others: OtherPredictionView[] = locked
      ? (othersByMatch.get(m.id) ?? []).map((p) => ({
          name: p.user.name,
          homeGoals: p.homeGoals,
          awayGoals: p.awayGoals,
          total: result
            ? scorePrediction(p, result, m.difficulty).total
            : null,
        }))
      : [];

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
      locked,
      myPrediction: myPred
        ? { homeGoals: myPred.homeGoals, awayGoals: myPred.awayGoals }
        : null,
      myBreakdown: myScore ? breakdownParts(myScore) : null,
      myTotal: myScore ? myScore.total : null,
      others,
      difficulty: m.difficulty ? difficultyView(m.difficulty) : null,
    };
  });

  return (
    <main>
      <h1 className="font-display mb-4 text-lg font-bold tracking-wide text-light uppercase">
        Jogos
      </h1>
      <MatchList matches={views} />
    </main>
  );
}
