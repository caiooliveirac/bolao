"use client";

import { useMemo, useState } from "react";

import {
  resolveBracket,
  ROUND_LABELS,
  ROUND_ORDER,
  teamPath,
  type BracketMatchInput,
  type ResolvedSlot,
  type SlotSide,
} from "@/lib/bracket";
import { flag } from "@/lib/wc2026";

interface Props {
  inputs: BracketMatchInput[];
  champion: string | null;
  liveById: Record<string, string | null>;
}

/** Um jogo real encerrado e decidido não pode ser projetado por cima. */
function isRealDecided(m: BracketMatchInput | undefined): boolean {
  if (!m || m.status !== "FINISHED") return false;
  if (m.homeScore == null || m.awayScore == null) return false;
  return m.homeScore !== m.awayScore || m.advancedSide != null;
}

export function BracketBoard({ inputs, champion, liveById }: Props) {
  const [picks, setPicks] = useState<Record<string, SlotSide>>({});

  const inputById = useMemo(
    () => new Map(inputs.map((m) => [m.id, m])),
    [inputs],
  );

  // Projeção "E se?": cada palpite vira um resultado sintético (empate +
  // advancedSide) que reusa a MESMA resolveBracket testada do servidor.
  const resolved = useMemo(() => {
    const augmented = inputs.map((m) => ({ ...m }));
    const byId = new Map(augmented.map((m) => [m.id, m]));
    for (const [slotId, side] of Object.entries(picks)) {
      const existing = byId.get(slotId);
      if (isRealDecided(existing)) continue;
      const synthetic: BracketMatchInput = {
        id: slotId,
        homeTeam: existing?.homeTeam ?? null,
        awayTeam: existing?.awayTeam ?? null,
        homeScore: 1,
        awayScore: 1,
        status: "FINISHED",
        advancedSide: side,
      };
      if (existing) Object.assign(existing, synthetic);
      else augmented.push(synthetic);
    }
    return resolveBracket(augmented);
  }, [inputs, picks]);

  const pathIds = useMemo(() => {
    if (!champion) return new Set<string>();
    return new Set(teamPath(resolved, champion).map((s) => s.id));
  }, [resolved, champion]);

  const hasPicks = Object.keys(picks).length > 0;

  const onPick = (slot: ResolvedSlot, side: SlotSide) => {
    if (isRealDecided(inputById.get(slot.id))) return;
    const team = side === "HOME" ? slot.homeTeam : slot.awayTeam;
    if (!team) return;
    setPicks((prev) => {
      const next = { ...prev };
      if (next[slot.id] === side) delete next[slot.id];
      else next[slot.id] = side;
      return next;
    });
  };

  const championPath = champion
    ? teamPath(resolved, champion)
    : [];

  return (
    <div className="space-y-5">
      {champion && (
        <section className="rounded-2xl border border-gold/40 bg-gradient-to-br from-pitch-2 to-night p-4">
          <p className="mb-2 text-[13px] font-semibold text-light">
            🏆 Caminho do seu campeão ·{" "}
            <span className="text-gold">
              {flag(champion)} {champion}
            </span>
          </p>
          {championPath.length === 0 ? (
            <p className="text-[12px] text-dim">
              Seu campeão ainda não entrou no mata-mata.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {championPath.map((slot, i) => {
                const won = slot.winnerTeam === champion;
                const out =
                  slot.winnerTeam != null && slot.winnerTeam !== champion;
                return (
                  <span key={slot.id} className="flex items-center gap-1.5">
                    {i > 0 && <span className="text-dim">›</span>}
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11.5px] ${
                        out
                          ? "bg-danger/15 text-danger line-through"
                          : won
                            ? "bg-gold/15 text-gold"
                            : "border border-line bg-night text-dim"
                      }`}
                    >
                      {ROUND_LABELS[slot.round].replace(" de final", "")}
                    </span>
                  </span>
                );
              })}
            </div>
          )}
        </section>
      )}

      <div className="flex items-center justify-between">
        <p className="text-[12px] text-dim">
          Toque num time para simular quem avança.
        </p>
        {hasPicks && (
          <button
            onClick={() => setPicks({})}
            className="rounded-lg border border-line px-2.5 py-1 text-[11.5px] font-semibold text-dim hover:text-light"
          >
            Limpar simulação
          </button>
        )}
      </div>

      {ROUND_ORDER.map((round) => {
        const slots = [...resolved.values()]
          .filter((s) => s.round === round)
          .sort((a, b) => a.matchNumber - b.matchNumber);
        return (
          <section key={round}>
            <h2 className="font-display mb-2 text-[12px] font-bold tracking-wider text-dim uppercase">
              {ROUND_LABELS[round]}
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {slots.map((slot) => (
                <SlotCard
                  key={slot.id}
                  slot={slot}
                  live={liveById[slot.id] ?? null}
                  picked={picks[slot.id] ?? null}
                  locked={isRealDecided(inputById.get(slot.id))}
                  onPitch={pathIds.has(slot.id)}
                  champion={champion}
                  onPick={onPick}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

interface SlotCardProps {
  slot: ResolvedSlot;
  live: string | null;
  picked: SlotSide | null;
  locked: boolean;
  onPitch: boolean;
  champion: string | null;
  onPick: (slot: ResolvedSlot, side: SlotSide) => void;
}

function SlotCard({
  slot,
  live,
  picked,
  locked,
  onPitch,
  champion,
  onPick,
}: SlotCardProps) {
  const isLive = live != null;
  return (
    <div
      className={`rounded-xl border bg-pitch ${
        onPitch ? "border-gold/50" : "border-line"
      } ${isLive ? "ring-1 ring-danger/40" : ""}`}
    >
      <div className="flex items-center justify-between px-3 pt-2">
        <span className="text-[10px] tracking-wider text-dim uppercase">
          M{slot.matchNumber}
        </span>
        {isLive && (
          <span className="flex items-center gap-1 text-[10px] font-semibold text-danger">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-danger" />
            {live}
          </span>
        )}
      </div>
      <TeamRow
        slot={slot}
        side="HOME"
        picked={picked === "HOME"}
        locked={locked}
        champion={champion}
        onPick={onPick}
      />
      <div className="mx-3 h-px bg-line" />
      <TeamRow
        slot={slot}
        side="AWAY"
        picked={picked === "AWAY"}
        locked={locked}
        champion={champion}
        onPick={onPick}
      />
    </div>
  );
}

interface TeamRowProps {
  slot: ResolvedSlot;
  side: SlotSide;
  picked: boolean;
  locked: boolean;
  champion: string | null;
  onPick: (slot: ResolvedSlot, side: SlotSide) => void;
}

function TeamRow({ slot, side, picked, locked, champion, onPick }: TeamRowProps) {
  const team = side === "HOME" ? slot.homeTeam : slot.awayTeam;
  const source = side === "HOME" ? slot.homeSource : slot.awaySource;
  const score = side === "HOME" ? slot.homeScore : slot.awayScore;
  const isWinner = slot.winner === side;
  const isLoser = slot.winner != null && slot.winner !== side;
  const isChampion = team != null && team === champion;
  const clickable = team != null && !locked;

  return (
    <button
      type="button"
      disabled={!clickable}
      onClick={() => onPick(slot, side)}
      className={`flex w-full items-center justify-between px-3 py-2 text-left ${
        clickable ? "cursor-pointer hover:bg-pitch-2" : "cursor-default"
      } ${picked ? "bg-gold/10" : ""}`}
    >
      <span className="flex min-w-0 items-center gap-2">
        {team ? (
          <>
            <span className="shrink-0">{flag(team)}</span>
            <span
              className={`truncate text-[13px] ${
                isWinner
                  ? "font-semibold text-gold"
                  : isLoser
                    ? "text-dim line-through"
                    : isChampion
                      ? "text-gold"
                      : "text-light"
              }`}
            >
              {team}
            </span>
          </>
        ) : (
          <span className="truncate text-[12px] text-dim italic">{source}</span>
        )}
      </span>
      <span className="ml-2 flex shrink-0 items-center gap-2">
        {picked && !locked && (
          <span className="text-[10px] font-semibold text-gold">simulado</span>
        )}
        {score != null && (
          <span
            className={`font-num tabular text-[13px] ${
              isWinner ? "font-bold text-gold" : "text-light"
            }`}
          >
            {score}
          </span>
        )}
      </span>
    </button>
  );
}
