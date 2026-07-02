import { db } from "@/lib/db";

import {
  ESPN_SCOREBOARD_URL,
  deriveRegulationScore,
  findSnapshotForMatch,
  parseScoreboard,
} from "./espn";

/** Janela em que um jogo iniciado ainda pode estar rolando. */
const MATCH_MAX_DURATION_MS = 6 * 60 * 60 * 1000;

export interface LiveSyncResult {
  candidates: number;
  matched: number;
  updated: number;
  finished: number;
  /** Jogos cujo update falhou (ex.: espnId duplicado) — não derrubam os demais. */
  failed: number;
}

/**
 * Sincroniza placar parcial + eventos dos jogos em andamento a partir do
 * scoreboard da ESPN (um request cobre todos os jogos do dia). Regras:
 *
 * - Sem jogo possivelmente em andamento → retorna sem tocar na rede
 *   (o timer roda a cada minuto; quase sempre é este caminho).
 * - Jogo FINISHED nunca é tocado: resultado encerrado (pelo próprio sync
 *   ou pelo admin, inclusive correções) prevalece sobre o feed.
 * - Eventos são SUBSTITUÍDOS a cada sync — a timeline é derivada da
 *   fonte, então gol anulado pelo VAR desaparece sozinho.
 */
export async function syncLiveScores(
  now: Date = new Date(),
): Promise<LiveSyncResult> {
  const candidates = await db.match.findMany({
    where: {
      status: { not: "FINISHED" },
      kickoffAt: {
        lte: now,
        gte: new Date(now.getTime() - MATCH_MAX_DURATION_MS),
      },
    },
  });
  if (candidates.length === 0) {
    return { candidates: 0, matched: 0, updated: 0, finished: 0, failed: 0 };
  }

  const res = await fetch(ESPN_SCOREBOARD_URL, {
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`ESPN respondeu ${res.status}`);
  const snapshots = parseScoreboard(await res.json());

  let matched = 0;
  let updated = 0;
  let finished = 0;
  let failed = 0;

  for (const match of candidates) {
    const found = findSnapshotForMatch(match, snapshots);
    if (!found) continue;
    matched++;

    const { snapshot, flipped } = found;
    // Fonte ainda não abriu o jogo (atraso no estádio etc.) — espera.
    if (snapshot.state === "pre") continue;

    const homeScore = flipped ? snapshot.away.score : snapshot.home.score;
    const awayScore = flipped ? snapshot.home.score : snapshot.away.score;
    if (homeScore == null || awayScore == null) continue;

    const isFinal = snapshot.state === "post";
    const regulation = isFinal ? deriveRegulationScore(snapshot) : null;
    // Mata-mata empatado: o classificado vem do flag da fonte (pênaltis),
    // já reorientado pro nosso mando. Só importa no empate; senão, null.
    const homeWon = flipped ? snapshot.away.winner : snapshot.home.winner;
    const awayWon = flipped ? snapshot.home.winner : snapshot.away.winner;
    const advancedSide =
      isFinal && homeScore === awayScore
        ? homeWon
          ? ("HOME" as const)
          : awayWon
            ? ("AWAY" as const)
            : null
        : null;
    const events = snapshot.events.map((e) => ({
      matchId: match.id,
      type: e.type,
      side: flipped ? (e.side === "HOME" ? ("AWAY" as const) : ("HOME" as const)) : e.side,
      minute: e.minute,
      clockSeconds: e.clockSeconds,
      player: e.player,
    }));

    // Falha num jogo (ex.: espnId já usado por jogo duplicado criado à
    // mão) não pode derrubar o sync dos outros que estão rolando.
    try {
      await db.$transaction([
        db.match.update({
          where: { id: match.id },
          data: {
            homeScore,
            awayScore,
            regulationHomeScore: isFinal
              ? (flipped
                  ? (regulation?.awayGoals ?? awayScore)
                  : (regulation?.homeGoals ?? homeScore))
              : null,
            regulationAwayScore: isFinal
              ? (flipped
                  ? (regulation?.homeGoals ?? homeScore)
                  : (regulation?.awayGoals ?? awayScore))
              : null,
            advancedSide,
            status: isFinal ? "FINISHED" : "LIVE",
            espnId: snapshot.espnId,
            liveClock: isFinal ? null : snapshot.displayClock,
            liveStatus: snapshot.statusName,
            dataSource: "ESPN",
          },
        }),
        db.matchEvent.deleteMany({ where: { matchId: match.id } }),
        db.matchEvent.createMany({ data: events }),
      ]);
    } catch (err) {
      failed++;
      console.error(`sync-live-scores: falha em ${match.id}`, err);
      continue;
    }
    updated++;
    if (isFinal) finished++;
  }

  return { candidates: candidates.length, matched, updated, finished, failed };
}
