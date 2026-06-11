"use client";

import { useState, useTransition } from "react";

import { deleteMatchAction } from "@/lib/actions/admin";
import { setDifficultyAction } from "@/lib/actions/difficulty";
import { DIFFICULTY_PRESETS } from "@/lib/difficulty/presets";

export interface AdminDifficultyView {
  matchId: string;
  label: string;
  round: number | null;
  group: string | null;
  locked: boolean;
  currentLabel: string | null;
  currentSource: string | null;
  currentProbs: string | null;
}

export function DifficultyForm({ view }: { view: AdminDifficultyView }) {
  const [presetId, setPresetId] = useState("");
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [pending, startTransition] = useTransition();

  const save = () =>
    startTransition(async () => {
      setFeedback(null);
      const result = await setDifficultyAction({
        matchId: view.matchId,
        presetId,
        reason: reason || undefined,
      });
      setIsError(!!result.error);
      setFeedback(result.error ?? "Dificuldade salva ✓");
      if (!result.error) setReason("");
    });

  return (
    <li className="rounded-xl border border-line bg-pitch p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-light">
            {view.label}
            {view.locked && (
              <span className="ml-2 text-[11px] text-danger">🔒 travado</span>
            )}
          </p>
          <p className="text-[11.5px] text-dim">
            {view.group && `Grupo ${view.group} · `}
            {view.currentLabel
              ? `${view.currentLabel} (${view.currentSource}) · ${view.currentProbs}`
              : "Dificuldade não definida"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={presetId}
            onChange={(e) => setPresetId(e.target.value)}
            aria-label={`Dificuldade de ${view.label}`}
            className="min-h-11 rounded-lg border border-line bg-night px-2.5 py-2 text-xs text-light"
          >
            <option value="">Escolher preset…</option>
            {DIFFICULTY_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={save}
            disabled={pending || !presetId}
            className="min-h-11 rounded-lg bg-gold px-3.5 py-2 text-xs font-bold text-night hover:opacity-90 disabled:opacity-40"
          >
            {pending ? "…" : "Salvar"}
          </button>
          <button
            type="button"
            disabled={pending}
            title="Excluir jogo"
            onClick={() => {
              if (
                confirm(
                  `Excluir ${view.label}? Palpites e dificuldade do jogo serão apagados.`,
                )
              ) {
                startTransition(async () => {
                  const result = await deleteMatchAction(view.matchId);
                  setIsError(!!result.error);
                  setFeedback(result.error ?? "Jogo excluído ✓");
                });
              }
            }}
            className="min-h-11 rounded-lg border border-danger/50 px-3 py-2 text-xs text-danger hover:bg-danger/10"
          >
            🗑
          </button>
        </div>
      </div>
      {view.locked && (
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Justificativa (obrigatória pós-kickoff — vai para o audit log)"
          className="mt-2 w-full rounded-lg border border-line bg-night px-3 py-2 text-xs text-light placeholder:text-dim/60"
        />
      )}
      {feedback && (
        <p
          className={`mt-2 text-xs ${isError ? "text-danger" : "text-success"}`}
        >
          {feedback}
        </p>
      )}
    </li>
  );
}
