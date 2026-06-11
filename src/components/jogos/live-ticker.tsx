"use client";

import { EVENT_BADGES } from "./event-badges";
import type { MatchView } from "./types";

/**
 * Faixa "Ao vivo agora" no topo de /jogos: placar + relógio + último
 * lance de cada jogo em andamento, num scroll horizontal. Tocar num
 * jogo rola a página até o card dele (que tem a timeline completa).
 */
export function LiveTicker({ matches }: { matches: MatchView[] }) {
  if (matches.length === 0) return null;

  return (
    <section className="bz-in mb-4 rounded-2xl border border-danger/50 bg-gradient-to-r from-pitch-2 to-night p-3">
      <p className="mb-2 text-[10.5px] font-semibold tracking-wider text-danger uppercase">
        <span className="bz-blink mr-1 inline-block">●</span>
        Ao vivo agora
        <span className="ml-2 font-normal text-dim normal-case">
          toque para ir ao jogo
        </span>
      </p>
      <div className="flex gap-2.5 overflow-x-auto pb-1">
        {matches.map((m) => {
          const lastEvent = m.events[m.events.length - 1] ?? null;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() =>
                document
                  .getElementById(`match-${m.id}`)
                  ?.scrollIntoView({ behavior: "smooth", block: "center" })
              }
              className="min-w-44 shrink-0 rounded-xl border border-line bg-night/60 px-3 py-2 text-left transition-colors hover:border-gold/50"
            >
              <p className="font-num tabular text-[15px] font-bold text-light">
                {m.homeFlag} {m.homeScore}–{m.awayScore} {m.awayFlag}
                {m.liveClock && (
                  <span className="ml-1.5 align-middle text-[11px] font-semibold text-danger">
                    {m.liveClock}
                  </span>
                )}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-dim">
                {m.homeTeam} × {m.awayTeam}
              </p>
              {lastEvent && (
                <p
                  key={lastEvent.id}
                  className="bz-pop mt-0.5 truncate text-[11px] text-light"
                >
                  {lastEvent.minute} {EVENT_BADGES[lastEvent.type].icon}{" "}
                  {lastEvent.player ?? ""}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
