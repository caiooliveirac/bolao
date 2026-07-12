"use client";

import { useState, useTransition } from "react";

import { LocalTime } from "@/components/ui/local-time";
import { Stepper } from "@/components/ui/stepper";
import { savePredictionAction } from "@/lib/actions/predictions";
import { reactToPredictionAction } from "@/lib/actions/social";
import { exactScoreProbability } from "@/lib/probability";
import { REACTION_EMOJIS } from "@/lib/reactions";
import { getRarityBonus, outcomeOf } from "@/lib/scoring";

import { EVENT_BADGES, isGoalEvent } from "./event-badges";
import type { MatchView, OtherPredictionView } from "./types";

const pct = (v: number) => (v < 0.01 ? "<1%" : `${Math.round(v * 100)}%`);

/**
 * Hint reativo do palpite (SPEC §4): a zebra só pontua se o 1X2 do
 * palpite acontecer, então o aviso usa a probabilidade do resultado
 * apontado (do snapshot) + a chance do placar exato via Poisson.
 */
function predictionHint(
  match: MatchView,
  homeGoals: number,
  awayGoals: number,
) {
  if (match.locked || !match.difficulty) return null;
  const { probabilities, lambdas } = match.difficulty;
  const outcome = outcomeOf({ homeGoals, awayGoals });
  const prob =
    outcome === "HOME"
      ? probabilities.home
      : outcome === "DRAW"
        ? probabilities.draw
        : probabilities.away;
  const phrase =
    outcome === "HOME"
      ? `vitória de ${match.homeTeam}`
      : outcome === "DRAW"
        ? "empate"
        : `vitória de ${match.awayTeam}`;
  return {
    bonus: getRarityBonus(prob),
    prob,
    phrase,
    exact: exactScoreProbability(lambdas.home, lambdas.away, homeGoals, awayGoals),
  };
}

/**
 * Timeline dos lances do feed ao vivo: mandante à esquerda, visitante à
 * direita, minuto no centro. Gols em destaque com o placar progressivo
 * (gol contra pontua para o lado oposto ao do jogador) e o último lance
 * de um jogo em andamento entra animado.
 */
function EventTimeline({ match }: { match: MatchView }) {
  let home = 0;
  let away = 0;
  const rows = match.events.map((e) => {
    const goal = isGoalEvent(e.type);
    if (goal) {
      const scoringSide =
        e.type === "OWN_GOAL" ? (e.side === "HOME" ? "AWAY" : "HOME") : e.side;
      if (scoringSide === "HOME") home++;
      else away++;
    }
    return { e, goal, score: goal ? `${home}–${away}` : null };
  });

  return (
    <ol className="mt-3 space-y-1.5 rounded-xl border border-line bg-night/60 px-3 py-2.5">
      {rows.map(({ e, goal, score }, i) => {
        const badge = EVENT_BADGES[e.type];
        const isLast = i === rows.length - 1 && match.status === "LIVE";
        const body = (
          <span className={goal ? "font-semibold text-gold" : "text-light"}>
            {badge.icon} {e.player ?? "—"}
            {badge.suffix}
            {score && (
              <b className="font-num tabular ml-1.5 text-[11px]">{score}</b>
            )}
          </span>
        );
        return (
          <li
            key={e.id}
            className={`grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 text-[12px] ${
              isLast ? "bz-pop" : ""
            }`}
          >
            <span className="text-right">{e.side === "HOME" && body}</span>
            <span className="font-num tabular w-12 text-center text-[11px] text-dim">
              {e.minute}
            </span>
            <span className="text-left">{e.side === "AWAY" && body}</span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Reações ao palpite alheio (pós-kickoff): contadores + paleta. Repetir o
 * próprio emoji desfaz (toggle) — regra espelhada no servidor.
 */
function ReactionRow({ other }: { other: OtherPredictionView }) {
  const [pending, startTransition] = useTransition();
  const react = (emoji: string) =>
    startTransition(async () => {
      await reactToPredictionAction({
        predictionId: other.predictionId,
        emoji,
      });
    });

  return (
    <span className="flex items-center gap-1">
      {REACTION_EMOJIS.map((emoji) => {
        const count =
          other.reactions.find((r) => r.emoji === emoji)?.count ?? 0;
        const mine = other.myReaction === emoji;
        return (
          <button
            key={emoji}
            type="button"
            disabled={pending}
            onClick={() => react(emoji)}
            aria-pressed={mine}
            title={mine ? "Tirar reação" : `Reagir com ${emoji}`}
            className={`min-h-7 rounded-full px-1.5 text-[13px] transition-transform hover:scale-125 ${
              mine
                ? "bz-pop bg-gold/20 ring-1 ring-gold/60"
                : count > 0
                  ? "bg-pitch"
                  : "opacity-35 grayscale hover:opacity-100 hover:grayscale-0"
            }`}
          >
            {emoji}
            {count > 0 && (
              <b
                key={count}
                className="bz-pop font-num ml-0.5 align-middle text-[10.5px] text-dim"
              >
                {count}
              </b>
            )}
          </button>
        );
      })}
    </span>
  );
}

export function MatchCard({ match }: { match: MatchView }) {
  const [home, setHome] = useState(match.myPrediction?.homeGoals ?? 0);
  const [away, setAway] = useState(match.myPrediction?.awayGoals ?? 0);
  const [double, setDouble] = useState(match.myPrediction?.isDouble ?? false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showOthers, setShowOthers] = useState(false);
  const [pending, startTransition] = useTransition();

  const dirty =
    !match.myPrediction ||
    match.myPrediction.homeGoals !== home ||
    match.myPrediction.awayGoals !== away ||
    match.myPrediction.isDouble !== double;

  const hint = predictionHint(match, home, away);
  // Dobra presa em outro jogo da rodada que já travou: aqui não dá mais.
  const doubleBlocked = match.myDoubleElsewhere?.locked === true;

  const save = () =>
    startTransition(async () => {
      setError(null);
      const result = await savePredictionAction({
        matchId: match.id,
        homeGoals: home,
        awayGoals: away,
        isDouble: double,
      });
      if (result.error) setError(result.error);
      else {
        setSaved(true);
        setTimeout(() => setSaved(false), 1800);
      }
    });

  return (
    <article
      id={`match-${match.id}`}
      className={`relative scroll-mt-24 overflow-hidden rounded-2xl border bg-gradient-to-br from-pitch to-night p-4 ${
        match.myBreakdown && match.myTotal !== null && match.myTotal >= 10
          ? "border-gold/60"
          : "border-line"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold tracking-wider uppercase">
        <span className="rounded-full border border-line px-2.5 py-1 text-dim">
          {match.group ? `Grupo ${match.group} · ` : ""}
          <LocalTime iso={match.kickoffISO} />
        </span>
        {match.status === "FINISHED" ? (
          <span className="rounded-full bg-gold px-2.5 py-1 text-night">
            Encerrado {match.homeScore}–{match.awayScore}
          </span>
        ) : match.status === "LIVE" && match.homeScore !== null ? (
          <span className="rounded-full border border-danger/60 bg-danger/10 px-2.5 py-1 text-danger">
            <span className="bz-blink mr-1 inline-block">●</span>
            Ao vivo {match.homeScore}–{match.awayScore}
            {match.liveClock && ` · ${match.liveClock}`}
          </span>
        ) : match.locked ? (
          <span className="rounded-full border border-danger/60 px-2.5 py-1 text-danger">
            🔒 Palpites travados
          </span>
        ) : (
          <span className="rounded-full border border-success/60 px-2.5 py-1 text-success">
            Aberto
          </span>
        )}
      </div>
      {match.regulationNote && (
        <p className="mt-1 text-[11px] text-gold">⏱️ {match.regulationNote}</p>
      )}
      {match.venue && (
        <p className="mt-1 text-[11px] text-dim">📍 {match.venue}</p>
      )}
      {match.difficulty && (
        <p
          className="mt-1 cursor-help text-[11px] text-dim"
          title={match.difficulty.tooltip}
        >
          ⚖️ {match.difficulty.label}
          {match.difficulty.zebraHint && (
            <span className="ml-2 text-gold">
              {match.difficulty.zebraHint}
            </span>
          )}
        </p>
      )}

      <div className="mt-3 grid grid-cols-[1fr_auto_auto_auto_1fr] items-center gap-2.5">
        <div className="text-right">
          <div className="text-3xl leading-tight">{match.homeFlag}</div>
          <div className="font-display text-base font-bold tracking-wide text-light uppercase">
            {match.homeTeam}
          </div>
        </div>
        <Stepper
          value={home}
          onChange={setHome}
          disabled={match.locked}
          label={`de ${match.homeTeam}`}
        />
        <span className="font-num px-0.5 text-xl text-dim">×</span>
        <Stepper
          value={away}
          onChange={setAway}
          disabled={match.locked}
          label={`de ${match.awayTeam}`}
        />
        <div>
          <div className="text-3xl leading-tight">{match.awayFlag}</div>
          <div className="font-display text-base font-bold tracking-wide text-light uppercase">
            {match.awayTeam}
          </div>
        </div>
      </div>

      {match.events.length > 0 && <EventTimeline match={match} />}

      {hint && (
        <p className="mt-2 text-center text-[11px] text-dim">
          Placar {home}×{away}: ~{pct(hint.exact)} de chance
          {hint.bonus > 0 && (
            <span className="ml-2 text-gold">
              🦓 Ousado: {hint.phrase} tem ~{pct(hint.prob)} — vale +
              {hint.bonus} de zebra se acertar
            </span>
          )}
        </p>
      )}

      {!match.locked && (
        <div className="mt-3 flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => !doubleBlocked && setDouble((v) => !v)}
            disabled={doubleBlocked}
            aria-pressed={double}
            title="Dobra: 1 por rodada, os pontos deste jogo valem ×2"
            className={`flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11.5px] font-semibold transition-all ${
              double
                ? "bz-zap border-gold bg-gold/15 text-gold"
                : doubleBlocked
                  ? "cursor-not-allowed border-line text-dim opacity-60"
                  : "border-line text-dim hover:border-gold/50 hover:text-gold"
            }`}
          >
            <span className={double ? "bz-zap-icon" : ""}>⚡</span>
            {double
              ? "Dobra ativa — vale ×2!"
              : doubleBlocked
                ? `Dobra travada em ${match.myDoubleElsewhere!.label}`
                : match.myDoubleElsewhere
                  ? `Mover dobra de ${match.myDoubleElsewhere.label} p/ cá`
                  : "Usar dobra da rodada aqui"}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={pending || (!dirty && !!match.myPrediction)}
            className={`min-h-11 rounded-xl px-6 py-2.5 text-[13px] font-semibold transition-colors ${
              dirty
                ? "bg-gold text-night hover:opacity-90"
                : "bg-pitch-2 text-dim"
            }`}
          >
            {pending
              ? "Salvando…"
              : saved
                ? "Palpite salvo ✓"
                : match.myPrediction
                  ? dirty
                    ? "Atualizar palpite"
                    : "Palpite registrado"
                  : "Confirmar palpite"}
          </button>
          {error && <p className="text-xs text-danger">{error}</p>}
        </div>
      )}

      {match.myBreakdown && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-night/60 px-3 py-2.5">
          <p className="text-[12.5px] text-dim">
            {match.myBreakdown.slice(0, -1).join(" · ")}
          </p>
          <p
            className={`font-num tabular text-lg font-bold ${
              (match.myTotal ?? 0) > 0 ? "text-gold" : "text-danger"
            }`}
          >
            +{match.myTotal}
          </p>
        </div>
      )}

      {match.locked && match.myPrediction?.isDouble && !match.myBreakdown && (
        <p className="mt-2 text-center text-[11.5px] font-semibold text-gold">
          ⚡ Sua dobra está neste jogo — pontos valem ×2
        </p>
      )}

      {match.locked && (
        <div className="mt-2.5">
          <button
            type="button"
            onClick={() => setShowOthers((v) => !v)}
            className="min-h-11 text-xs text-dim hover:text-light"
          >
            {showOthers ? "▴" : "▾"} Palpites da galera ({match.others.length})
          </button>
          {showOthers && (
            <ul className="mt-1.5 space-y-1.5">
              {match.others.length === 0 && (
                <li className="text-xs text-dim">
                  Ninguém mais palpitou neste jogo.
                </li>
              )}
              {match.others.map((o) => (
                <li
                  key={o.predictionId}
                  className="rounded-lg bg-pitch-2 px-3 py-1.5 text-[12.5px] text-light"
                >
                  <div className="flex items-center justify-between">
                    <span>
                      {o.name}
                      {o.isDouble && <span className="ml-1 text-gold">⚡</span>}
                    </span>
                    <span className="font-num tabular text-dim">
                      {o.homeGoals}×{o.awayGoals}
                      {o.total !== null && (
                        <b
                          className={`ml-2 ${o.total > 0 ? "text-gold" : "text-danger"}`}
                        >
                          +{o.total}
                        </b>
                      )}
                    </span>
                  </div>
                  <div className="mt-1">
                    <ReactionRow other={o} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}
