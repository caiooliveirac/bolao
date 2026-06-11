"use client";

import { useState, useTransition } from "react";

import {
  addMatchAction,
  restoreOfficialTableAction,
} from "@/lib/actions/admin";

const inputClass =
  "rounded-lg border border-line bg-night px-3 py-2 text-xs text-light placeholder:text-dim/60";

export function ManageMatches() {
  const [homeTeam, setHomeTeam] = useState("");
  const [awayTeam, setAwayTeam] = useState("");
  const [kickoffAt, setKickoffAt] = useState("");
  const [venue, setVenue] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [pending, startTransition] = useTransition();

  const run = (fn: () => Promise<{ ok?: boolean; error?: string }>) =>
    startTransition(async () => {
      setFeedback(null);
      const result = await fn();
      setIsError(!!result.error);
      setFeedback(result.error ?? "Feito ✓");
    });

  return (
    <div className="rounded-2xl border border-line bg-pitch p-4">
      <h3 className="font-display mb-3 text-xs font-bold tracking-wide text-gold uppercase">
        Novo jogo
      </h3>
      <div className="flex flex-wrap gap-2">
        <input
          className={`${inputClass} min-w-28 flex-1`}
          placeholder="Mandante"
          value={homeTeam}
          onChange={(e) => setHomeTeam(e.target.value)}
        />
        <input
          className={`${inputClass} min-w-28 flex-1`}
          placeholder="Visitante"
          value={awayTeam}
          onChange={(e) => setAwayTeam(e.target.value)}
        />
        <input
          className={`${inputClass} [color-scheme:dark]`}
          type="datetime-local"
          value={kickoffAt}
          onChange={(e) => setKickoffAt(e.target.value)}
        />
        <input
          className={`${inputClass} min-w-28 flex-1`}
          placeholder="Sede (opcional)"
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
        />
        <button
          type="button"
          disabled={pending || !homeTeam || !awayTeam || !kickoffAt}
          onClick={() =>
            run(() =>
              addMatchAction({
                homeTeam,
                awayTeam,
                kickoffAt,
                venue: venue || undefined,
              }),
            )
          }
          className="min-h-11 rounded-lg bg-gold px-4 py-2 text-xs font-bold text-night hover:opacity-90 disabled:opacity-40"
        >
          Adicionar
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a
          href="/admin/export"
          className="min-h-11 rounded-lg border border-line px-3.5 py-2.5 text-xs font-semibold text-dim hover:text-light"
        >
          ⬇ Exportar CSV de palpites
        </a>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (
              confirm(
                "Restaurar a tabela oficial da Copa 2026? Times, horários e sedes dos 72 jogos serão reaplicados (resultados e palpites são preservados).",
              )
            ) {
              run(() => restoreOfficialTableAction());
            }
          }}
          className="min-h-11 rounded-lg border border-line px-3.5 py-2.5 text-xs font-semibold text-dim hover:text-light"
        >
          ⚽ Restaurar tabela oficial
        </button>
      </div>
      {feedback && (
        <p
          className={`mt-2 text-xs ${isError ? "text-danger" : "text-success"}`}
        >
          {feedback}
        </p>
      )}
    </div>
  );
}
