"use client";

import { useState, useTransition } from "react";

import { LocalTime } from "@/components/ui/local-time";
import { Stepper } from "@/components/ui/stepper";
import { setResultAction } from "@/lib/actions/admin";

export interface AdminMatchView {
  id: string;
  label: string;
  kickoffISO: string;
  status: "SCHEDULED" | "LIVE" | "FINISHED";
  homeScore: number | null;
  awayScore: number | null;
  regulationHomeScore: number | null;
  regulationAwayScore: number | null;
  predictionsCount: number;
}

export function ResultForm({ match }: { match: AdminMatchView }) {
  const [editing, setEditing] = useState(false);
  const [home, setHome] = useState(match.homeScore ?? 0);
  const [away, setAway] = useState(match.awayScore ?? 0);
  const [regulationHome, setRegulationHome] = useState(
    match.regulationHomeScore ?? match.homeScore ?? 0,
  );
  const [regulationAway, setRegulationAway] = useState(
    match.regulationAwayScore ?? match.awayScore ?? 0,
  );
  // Opt-in explícito: parcial nunca vem ligado por default — confundir
  // parcial com final já travou o ranking inteiro uma vez.
  const [partial, setPartial] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      setError(null);
      const result = await setResultAction({
        matchId: match.id,
        homeScore: home,
        awayScore: away,
        regulationHomeScore: partial ? undefined : regulationHome,
        regulationAwayScore: partial ? undefined : regulationAway,
        partial,
      });
      if (result.error) setError(result.error);
      else setEditing(false);
    });

  return (
    <li className="rounded-xl border border-line bg-pitch p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-light">
            {match.label}
            {match.status === "FINISHED" && (
              <b className="font-num tabular ml-2 text-gold">
                {match.homeScore}–{match.awayScore}
              </b>
            )}
            {match.status === "LIVE" && match.homeScore !== null && (
              <b className="font-num tabular ml-2 text-danger">
                ⏱️ {match.homeScore}–{match.awayScore}
              </b>
            )}
          </p>
          <p className="text-[11.5px] text-dim">
            <LocalTime iso={match.kickoffISO} /> ·{" "}
            {match.predictionsCount} palpite(s)
            {match.status === "FINISHED" &&
              match.regulationHomeScore !== null &&
              match.regulationAwayScore !== null &&
              (match.regulationHomeScore !== match.homeScore ||
                match.regulationAwayScore !== match.awayScore) && (
                <span>
                  {" "}
                  · bolão {match.regulationHomeScore}–{match.regulationAwayScore}
                </span>
              )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="min-h-11 rounded-lg bg-gold px-3.5 py-2 text-xs font-bold text-night hover:opacity-90"
        >
          {match.status === "FINISHED" ? "Corrigir" : "Lançar resultado"}
        </button>
      </div>

      {editing && (
        <div className="mt-3 space-y-2.5">
          <div className="flex items-center justify-center gap-4">
            <Stepper value={home} onChange={setHome} label="do mandante" />
            <span className="font-num text-xl text-dim">×</span>
            <Stepper value={away} onChange={setAway} label="do visitante" />
            <button
              type="button"
              onClick={confirm}
              disabled={pending}
              className={`min-h-11 rounded-xl px-4 py-2.5 text-[13px] font-bold text-night hover:opacity-90 disabled:opacity-50 ${
                partial ? "bg-gold" : "bg-success"
              }`}
            >
              {pending
                ? "Salvando…"
                : partial
                  ? "Salvar parcial"
                  : "Encerrar e pontuar"}
            </button>
          </div>
          {!partial && (
            <div className="space-y-1">
              <p className="text-center text-[11px] font-semibold tracking-wide text-dim uppercase">
                Placar que vale no bolão (90 min + acréscimos)
              </p>
              <div className="flex items-center justify-center gap-4">
                <Stepper
                  value={regulationHome}
                  onChange={setRegulationHome}
                  label="90 min do mandante"
                />
                <span className="font-num text-xl text-dim">×</span>
                <Stepper
                  value={regulationAway}
                  onChange={setRegulationAway}
                  label="90 min do visitante"
                />
              </div>
            </div>
          )}
          <label className="flex items-center justify-center gap-2 text-[12px] text-dim">
            <input
              type="checkbox"
              checked={partial}
              onChange={(e) => setPartial(e.target.checked)}
              className="accent-gold"
            />
            ⏱️ Placar parcial — jogo ainda em andamento (NÃO pontua)
          </label>
          {partial && (
            <p className="text-center text-[11.5px] text-gold">
              Atenção: enquanto marcado como parcial, este jogo não conta
              para ranking, missões ou duelo.
            </p>
          )}
        </div>
      )}
      {error && <p className="mt-2 text-center text-xs text-danger">{error}</p>}
    </li>
  );
}
