import type { Metadata } from "next";

import { auth } from "@/auth";
import { BadgeCard } from "@/components/meu-jogo/badge-card";
import { LocalTime } from "@/components/ui/local-time";
import { BadgeCelebration } from "@/components/meu-jogo/badge-celebration";
import { DuelCard } from "@/components/meu-jogo/duel-card";
import {
  EARLY_BIRD_POINTS,
  MISSION_POINTS,
  missionForRound,
} from "@/lib/bonuses";
import { setRivalFormAction } from "@/lib/actions/social";
import { saveTournamentBetsAction } from "@/lib/actions/tournament";
import { db } from "@/lib/db";
import { buildRankingRoundSnapshots } from "@/lib/ranking";
import {
  betMultiplier,
  betOutcome,
  betWindowBoundaries,
  isTournamentLocked,
  TOURNAMENT_BET_LABELS,
  TOURNAMENT_BET_POINTS,
  type TournamentBetType,
  type TournamentResults,
} from "@/lib/tournament-bets";
import { lockDueSnapshots } from "@/lib/difficulty/snapshots";
import { SHIELD_MAX } from "@/lib/gamification";
import { regulationNote } from "@/lib/match-result";
import { breakdownParts } from "@/lib/scoring";
import { TIERS } from "@/lib/tiers";
import { getUserGameContext, syncUserBadges } from "@/lib/user-stats";
import { flag } from "@/lib/wc2026";

export const metadata: Metadata = { title: "Meu jogo — Bolão da Copa 2026" };

export default async function MeuJogoPage() {
  const session = await auth();
  const userId = session!.user.id;

  await lockDueSnapshots();
  const ctx = await getUserGameContext(userId);
  const { stats, myTier, myRow, rankedCount } = ctx;

  // Quem está logo acima na classificação — meta concreta de pontos.
  const above = myRow
    ? [...ctx.standings].reverse().find((r) => r.position < myRow.position)
    : null;

  const [unnotified, catalog, myBadges, matches, me] = await Promise.all([
    syncUserBadges(userId, stats, ctx.social),
    db.badge.findMany(),
    db.userBadge.findMany({ where: { userId } }),
    db.match.findMany({
      where: { id: { in: stats.history.map((h) => h.matchId) } },
    }),
    db.user.findUnique({
      where: { id: userId },
      select: { rivalId: true, groupId: true },
    }),
  ]);

  const stageRows = await db.match.findMany({
    select: { id: true, round: true, status: true },
  });
  const stageSnapshots = buildRankingRoundSnapshots(stageRows);

  const [myBets, tResults, teamRows] = await Promise.all([
    db.tournamentBet.findMany({ where: { userId } }),
    db.tournamentResult.findMany(),
    db.match.findMany({
      select: { homeTeam: true, awayTeam: true, round: true, kickoffAt: true },
    }),
  ]);
  const teams = [
    ...new Set(teamRows.flatMap((m) => [m.homeTeam, m.awayTeam])),
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));
  // Janelas de antecedência (decisão #40): cada rodada que começa derruba
  // o multiplicador; trava de vez no último kickoff da fase de grupos.
  const betBoundaries = betWindowBoundaries(teamRows);
  const betsLocked = isTournamentLocked(betBoundaries.lockAt);
  const now = new Date();
  const currentMultiplier = betMultiplier(now, betBoundaries);
  const nextDrop = betBoundaries.drops.find((d) => d > now) ?? null;
  const nextMultiplier = nextDrop
    ? betMultiplier(new Date(nextDrop.getTime() + 1), betBoundaries)
    : null;
  const tournamentResults = Object.fromEntries(
    tResults.map((r) => [r.type, r.value]),
  ) as TournamentResults;
  const betByType = new Map(myBets.map((b) => [b.type as TournamentBetType, b]));
  const BET_TYPES: TournamentBetType[] = [
    "CHAMPION",
    "TOP_SCORER",
    "BEST_DEFENSE",
  ];

  const groupMembers = me?.groupId
    ? await db.user.findMany({
        where: { groupId: me.groupId, NOT: { id: userId } },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      })
    : [];
  const rivalRow = me?.rivalId
    ? ctx.standings.find((r) => r.userId === me.rivalId) ?? null
    : null;
  const rivalDelta = rivalRow ? (myRow?.total ?? 0) - rivalRow.total : 0;

  const unlockedIds = new Set(myBadges.map((b) => b.badgeId));
  const matchById = new Map(matches.map((m) => [m.id, m]));
  const rarityOrder = { LENDARIA: 0, EPICA: 1, RARA: 2, COMUM: 3 } as const;
  const sortedCatalog = [...catalog].sort(
    (a, b) => rarityOrder[a.rarity] - rarityOrder[b.rarity],
  );

  const statBoxes = [
    ["Pontos", ctx.myTotal, "🏆"],
    ["Exatos", stats.exacts, "🎯"],
    ["Sequência", stats.currentStreak, "🔥"],
    ["Recorde", stats.bestStreak, "📈"],
  ] as const;

  const currentMission =
    ctx.currentRound !== null ? missionForRound(ctx.currentRound) : null;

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
          <h1
            className="font-display text-2xl font-black tracking-wide uppercase italic"
            style={{ color: myTier?.color ?? "var(--color-dim, #8a948e)" }}
          >
            {myTier ? `${myTier.icon} ${myTier.name}` : "Em posicionamento"}
          </h1>
          <p className="font-num tabular text-[13px] text-dim">
            {myTier && myRow
              ? `${myRow.position}º de ${rankedCount} · ${myRow.total} pts`
              : `${ctx.myTotal} pts`}
          </p>
        </div>
        {myTier && above && myRow && (
          <p className="mt-2 text-[12px] text-light">
            ⬆️ {Math.max(1, above.total - myRow.total)} pts para alcançar{" "}
            {above.name}
          </p>
        )}
        {myTier && !above && (
          <p className="mt-2 text-[12px] text-gold">
            🏆 Você lidera o bolão — defenda o trono!
          </p>
        )}
        {!myTier && (
          <p className="mt-2 text-[12px] text-dim">
            Seu elo entra no ladder quando o primeiro jogo que você palpitou
            terminar.
          </p>
        )}
        <p className="mt-1.5 text-[11px] text-dim">
          Elos por fatia do ranking —{" "}
          {TIERS.map((t) => `${t.icon} ${t.name}`).join(" · ")}
        </p>
      </section>

      <DuelCard
        duel={ctx.myDuel}
        record={ctx.duelRecord}
        myUserId={userId}
        myName={myRow?.name ?? "Você"}
      />

      <section className="bz-in rounded-2xl border border-line bg-pitch p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-bold tracking-wide text-light uppercase">
              🧭 Linha do bolão
            </h2>
            <p className="mt-0.5 text-[11px] text-dim">
              grupos e mata-mata na ordem real de disputa
            </p>
          </div>
          <p className="text-[11px] text-dim">
            {ctx.currentRound !== null ? `rodada ${ctx.currentRound} em disputa` : "mata-mata em destaque"}
          </p>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {stageSnapshots.map((stage) => {
            const active =
              stage.kind === "group"
                ? ctx.currentRound === stage.groupRound
                : stage.complete;
            return (
              <div
                key={stage.key}
                className={`rounded-xl border px-3 py-2.5 ${
                  active
                    ? "border-gold bg-gold/10"
                    : stage.complete
                      ? "border-line bg-night/35"
                      : "border-dashed border-line bg-night/20"
                }`}
              >
                <p className="text-[10px] tracking-wide text-dim uppercase">
                  {stage.tabLabel}
                </p>
                <p className="text-[12px] font-semibold text-light">
                  {stage.title}
                </p>
                <p className="text-[11px] text-dim">
                  {stage.kind === "group"
                    ? `rodada ${stage.groupRound}`
                    : stage.complete
                      ? "fechada"
                      : `${stage.matchCount || stage.matchIds.length} jogo(s)`}
                </p>
              </div>
            );
          })}
        </div>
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
              {label === "Sequência" && stats.shields > 0 && (
                <span className="ml-1 align-middle text-sm" title="Escudos: seguram sua sequência num jogo zerado">
                  {"🛡️".repeat(stats.shields)}
                </span>
              )}
            </p>
            <p className="text-[10.5px] tracking-wider text-dim uppercase">
              {label}
            </p>
          </div>
        ))}
      </section>

      {groupMembers.length > 0 && (
        <section className="bz-in rounded-2xl border border-line bg-pitch p-4">
          <h2 className="font-display mb-2.5 text-sm font-bold tracking-wide text-light uppercase">
            🎯 Rivalidade
          </h2>
          {rivalRow ? (
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-[13px] text-light">
                Perseguindo <b>{rivalRow.name}</b>
                <span className="ml-1 text-[11px] text-dim">
                  ({rivalRow.total} pts)
                </span>
              </p>
              <p
                className={`font-num tabular bz-pop text-base font-bold ${
                  rivalDelta > 0
                    ? "text-success"
                    : rivalDelta < 0
                      ? "text-danger"
                      : "text-gold"
                }`}
              >
                {rivalDelta > 0
                  ? `+${rivalDelta} na frente 😎`
                  : rivalDelta < 0
                    ? `${rivalDelta} atrás 😤`
                    : "empate 🤝"}
              </p>
            </div>
          ) : (
            <p className="mb-3 text-[12.5px] text-dim">
              Escolha alguém do grupo para perseguir — só você vê (ninguém é
              avisado 🤫).
            </p>
          )}
          <form action={setRivalFormAction} className="flex items-center gap-2">
            <select
              name="rivalId"
              key={me?.rivalId ?? "none"}
              defaultValue={me?.rivalId ?? ""}
              className="min-h-9 flex-1 rounded-xl border border-line bg-night px-3 text-[12.5px] text-light"
            >
              <option value="">— sem rival</option>
              {groupMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="min-h-9 rounded-xl border border-line px-3.5 text-[12px] font-semibold text-dim hover:border-gold/50 hover:text-gold"
            >
              {rivalRow ? "Trocar" : "Definir"}
            </button>
          </form>
        </section>
      )}

      <section className="bz-in rounded-2xl border border-line bg-pitch p-4">
        <h2 className="font-display mb-2.5 text-sm font-bold tracking-wide text-light uppercase">
          🔮 Apostas do torneio
        </h2>
        {betsLocked ? (
          <>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {BET_TYPES.map((type, i) => {
                const meta = TOURNAMENT_BET_LABELS[type];
                const bet = betByType.get(type);
                const mult = bet
                  ? betMultiplier(bet.updatedAt, betBoundaries)
                  : 1;
                const outcome = bet
                  ? betOutcome(
                      { type, value: bet.value },
                      tournamentResults,
                      mult,
                    )
                  : null;
                return (
                  <div
                    key={type}
                    className={`bz-pop rounded-xl border p-3 text-center ${
                      outcome?.hit
                        ? "border-gold/60 bg-gold/10"
                        : "border-line bg-night/50"
                    }`}
                    style={{ animationDelay: `${i * 0.12}s` }}
                  >
                    <p className="bz-float text-xl">{meta.icon}</p>
                    <p className="text-[10.5px] tracking-wider text-dim uppercase">
                      {meta.label}
                    </p>
                    <p className="mt-0.5 truncate text-[13px] font-semibold text-light">
                      {bet
                        ? type === "TOP_SCORER"
                          ? bet.value
                          : `${flag(bet.value)} ${bet.value}`
                        : "— sem aposta"}
                    </p>
                    <p className="font-num text-[11px]">
                      {outcome?.hit === "full" && (
                        <span className="text-gold">
                          acertou! +{outcome.points} 🎉
                        </span>
                      )}
                      {outcome?.hit === "vice" && (
                        <span className="text-gold">
                          pegou o vice +{outcome.points}
                        </span>
                      )}
                      {bet && !outcome?.hit && (
                        <span className="text-dim">
                          {tournamentResults[type] !== undefined ||
                          (type === "CHAMPION" &&
                            tournamentResults.RUNNER_UP !== undefined)
                            ? "não foi dessa vez"
                            : `vale +${Math.round(meta.points * mult)}${
                                mult < 1 ? ` (×${mult})` : ""
                              }`}
                        </span>
                      )}
                    </p>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-dim">
              Fase de grupos encerrada, apostas travadas — agora é torcer.
              As da galera estão no ranking.
            </p>
          </>
        ) : (
          <form
            action={saveTournamentBetsAction}
            className="space-y-2 text-[12.5px]"
          >
            <div className="rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-[12px] text-light">
              ⏳ <b>Quanto antes, mais vale.</b> Apostando agora, suas
              apostas valem{" "}
              <b className="font-num text-gold">×{currentMultiplier}</b>
              {nextDrop && nextMultiplier !== null && (
                <>
                  {" "}
                  — caem para <b className="font-num">×{nextMultiplier}</b>{" "}
                  em <LocalTime iso={nextDrop.toISOString()} />
                </>
              )}
              . Aposta feita não perde valor; <b>editar</b> rebaixa para o
              multiplicador do momento da edição.
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <label className="block">
                <span className="text-[10.5px] tracking-wider text-dim uppercase">
                  🏆 Campeão (+
                  {Math.round(TOURNAMENT_BET_POINTS.CHAMPION * currentMultiplier)}
                  , vice +
                  {Math.round(TOURNAMENT_BET_POINTS.RUNNER_UP * currentMultiplier)}
                  )
                </span>
                <select
                  name="champion"
                  defaultValue={betByType.get("CHAMPION")?.value ?? ""}
                  className="mt-1 min-h-9 w-full rounded-xl border border-line bg-night px-2.5 text-light"
                >
                  <option value="">— escolher</option>
                  {teams.map((t) => (
                    <option key={t} value={t}>
                      {flag(t)} {t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[10.5px] tracking-wider text-dim uppercase">
                  ⚽ Artilheiro (+
                  {Math.round(TOURNAMENT_BET_POINTS.TOP_SCORER * currentMultiplier)}
                  )
                </span>
                <input
                  name="top_scorer"
                  defaultValue={betByType.get("TOP_SCORER")?.value ?? ""}
                  placeholder="nome do craque"
                  maxLength={60}
                  className="mt-1 min-h-9 w-full rounded-xl border border-line bg-night px-2.5 text-light placeholder:text-dim"
                />
              </label>
              <label className="block">
                <span className="text-[10.5px] tracking-wider text-dim uppercase">
                  🛡️ Melhor defesa (+
                  {Math.round(TOURNAMENT_BET_POINTS.BEST_DEFENSE * currentMultiplier)}
                  )
                </span>
                <select
                  name="best_defense"
                  defaultValue={betByType.get("BEST_DEFENSE")?.value ?? ""}
                  className="mt-1 min-h-9 w-full rounded-xl border border-line bg-night px-2.5 text-light"
                >
                  <option value="">— escolher</option>
                  {teams.map((t) => (
                    <option key={t} value={t}>
                      {flag(t)} {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-dim">
                {myBets.length > 0 &&
                  myBets.some(
                    (b) =>
                      betMultiplier(b.updatedAt, betBoundaries) >
                      currentMultiplier,
                  ) && (
                    <>
                      Suas apostas atuais valem{" "}
                      {myBets
                        .map(
                          (b) =>
                            `${TOURNAMENT_BET_LABELS[b.type as TournamentBetType].icon} ×${betMultiplier(b.updatedAt, betBoundaries)}`,
                        )
                        .join(" · ")}
                      {" — "}só editar derruba.{" "}
                    </>
                  )}
                Trava de vez no último jogo da fase de grupos.
              </p>
              <button
                type="submit"
                className="min-h-9 rounded-xl bg-gold px-4 text-[12px] font-semibold text-night hover:opacity-90"
              >
                Salvar apostas
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-pitch p-4">
        <h2 className="font-display mb-2.5 text-sm font-bold tracking-wide text-light uppercase">
          Bônus da rodada
        </h2>
        <div className="space-y-2 text-[12.5px]">
          {currentMission && (
            <p className="text-light">
              <span className="mr-1">{currentMission.icon}</span>
              <b>Missão da {ctx.currentRound}ª rodada:</b>{" "}
              {currentMission.description}{" "}
              <span className="text-gold">+{MISSION_POINTS} pts</span>
              <span className="ml-1 text-dim">
                (vale ao fechar a rodada)
              </span>
            </p>
          )}
          <p className="text-light">
            🐦 <b>Early bird:</b> palpite todos os jogos da rodada com 24h+ de
            antecedência <span className="text-gold">+{EARLY_BIRD_POINTS} pt</span>
          </p>
          <p className="text-light">
            🛡️ <b>Escudo:</b> a cada 5 jogos pontuando você guarda um escudo
            (máx. {SHIELD_MAX}) que segura sua sequência num jogo zerado
            {stats.shields < SHIELD_MAX && stats.gamesToNextShield > 0 && (
              <span className="text-dim">
                {" "}
                — faltam {stats.gamesToNextShield} para o próximo
              </span>
            )}
          </p>
          {ctx.myBonuses.length > 0 && (
            <ul className="mt-1 space-y-1 border-t border-line pt-2">
              {ctx.myBonuses.map((b) => (
                <li key={b.round} className="text-dim">
                  {b.round}ª rodada:{" "}
                  {b.missionDone && (
                    <span className="text-gold">
                      {b.mission.icon} missão cumprida +{MISSION_POINTS}
                    </span>
                  )}
                  {b.missionDone && b.earlyBird && " · "}
                  {b.earlyBird && (
                    <span className="text-gold">
                      🐦 early bird +{EARLY_BIRD_POINTS}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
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
                      {row.breakdown.total > 0
                        ? "✅"
                        : row.shielded
                          ? "🛡️"
                          : "❌"}{" "}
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
                  {regulationNote(m) && (
                    <p className="mt-0.5 text-[11px] text-gold">
                      ⏱️ {regulationNote(m)}
                    </p>
                  )}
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
