"use client";

import { useMemo, useState, useTransition } from "react";

import { saveBracketPickAction } from "@/lib/actions/bracket";
import {
  decideOutcome,
  resolveBracket,
  ROUND_LABELS,
  ROUND_ORDER,
  teamPath,
  type BracketMatchInput,
  type ResolvedSlot,
  type SlotSide,
} from "@/lib/bracket";
import { BRACKET_POINTS, pickOutcome } from "@/lib/bracket-scoring";
import { flag } from "@/lib/wc2026";

interface Props {
  inputs: BracketMatchInput[];
  champion: string | null;
  liveById: Record<string, string | null>;
  lockedById: Record<string, boolean>;
  /** Palpites salvos do usuário: matchId → time cravado. */
  initialPicks: Record<string, string>;
}

/** Um jogo real encerrado e decidido — reality manda, palpite não projeta. */
function isRealDecided(m: BracketMatchInput | undefined): boolean {
  if (!m || m.status !== "FINISHED") return false;
  if (m.homeScore == null || m.awayScore == null) return false;
  return m.homeScore !== m.awayScore || m.advancedSide != null;
}

export function BracketBoard({
  inputs,
  champion,
  liveById,
  lockedById,
  initialPicks,
}: Props) {
  const [picks, setPicks] = useState<Record<string, string>>(initialPicks);
  const [, startSave] = useTransition();

  const inputById = useMemo(
    () => new Map(inputs.map((m) => [m.id, m])),
    [inputs],
  );

  // Reality: a árvore só com os resultados oficiais (gold + pontuação).
  const real = useMemo(() => resolveBracket(inputs), [inputs]);

  // Projeção: meus palpites viram resultado sintético e preenchem os slots
  // adiante (meu bracket), reusando a MESMA resolveBracket testada.
  const projected = useMemo(() => {
    const augmented = inputs.map((m) => ({ ...m }));
    const byId = new Map(augmented.map((m) => [m.id, m]));
    for (const [matchId, team] of Object.entries(picks)) {
      const row = byId.get(matchId);
      if (!row || isRealDecided(row)) continue;
      const side: SlotSide | null =
        team === row.homeTeam ? "HOME" : team === row.awayTeam ? "AWAY" : null;
      if (!side) continue;
      row.status = "FINISHED";
      row.homeScore = 1;
      row.awayScore = 1;
      row.advancedSide = side;
    }
    return resolveBracket(augmented);
  }, [inputs, picks]);

  const pathIds = useMemo(() => {
    if (!champion) return new Set<string>();
    return new Set(teamPath(projected, champion).map((s) => s.id));
  }, [projected, champion]);

  // Pode cravar: jogo real, ambos os times definidos, ainda não travado.
  const canPick = (id: string): boolean => {
    const m = inputById.get(id);
    if (!m || lockedById[id] || isRealDecided(m)) return false;
    return m.homeTeam != null && m.awayTeam != null;
  };

  const onPick = (id: string, team: string | null) => {
    if (!team || !canPick(id)) return;
    const prev = picks;
    setPicks({ ...picks, [id]: team });
    startSave(async () => {
      const res = await saveBracketPickAction({ matchId: id, advancingTeam: team });
      if (res?.error) setPicks(prev); // trava venceu a corrida → reverte
    });
  };

  // Placar do Fure a Chave: o que já caiu e o que ainda está em jogo.
  const { earned, inPlay } = useMemo(() => {
    let earned = 0;
    let inPlay = 0;
    for (const [matchId, advancingTeam] of Object.entries(picks)) {
      const o = pickOutcome({ userId: "me", matchId, advancingTeam }, real);
      if (o.status === "HIT") earned += o.points;
      else if (o.status === "PENDING") {
        inPlay += BRACKET_POINTS[real.get(matchId)?.round ?? "THIRD"];
      }
    }
    return { earned, inPlay };
  }, [picks, real]);

  const championPath = champion ? teamPath(projected, champion) : [];

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-gold/40 bg-gradient-to-br from-pitch-2 to-night p-4">
        <div className="flex items-baseline justify-between">
          <p className="text-[13px] font-semibold text-light">🔮 Fure a Chave</p>
          <p className="font-num tabular text-[13px] text-gold">
            {earned} pts
            {inPlay > 0 && (
              <span className="ml-1 text-[11px] text-dim">+{inPlay} a caminho</span>
            )}
          </p>
        </div>
        <p className="mt-1 text-[11.5px] text-dim">
          Crave quem avança em cada confronto: 16-avos +1 · oitavas +2 ·
          quartas +4 · semi +6 · final +10.
        </p>
        {champion && (
          <div className="mt-3 border-t border-line pt-3">
            <p className="mb-1.5 text-[12px] text-light">
              🏆 Caminho do seu campeão ·{" "}
              <span className="text-gold">
                {flag(champion)} {champion}
              </span>
            </p>
            {championPath.length === 0 ? (
              <p className="text-[11.5px] text-dim">
                Seu campeão ainda não entrou no mata-mata.
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {championPath.map((slot, i) => {
                  const realWinner = real.get(slot.id)?.winnerTeam ?? null;
                  const out = realWinner != null && realWinner !== champion;
                  const won = realWinner === champion;
                  return (
                    <span key={slot.id} className="flex items-center gap-1.5">
                      {i > 0 && <span className="text-dim">›</span>}
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] ${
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
          </div>
        )}
      </section>

      {ROUND_ORDER.map((round) => {
        const slots = [...projected.values()]
          .filter((s) => s.round === round)
          .sort((a, b) => a.matchNumber - b.matchNumber);
        return (
          <section key={round}>
            <h2 className="font-display mb-2 text-[12px] font-bold tracking-wider text-dim uppercase">
              {ROUND_LABELS[round]}
              {round !== "THIRD" && (
                <span className="ml-1.5 text-gold">+{BRACKET_POINTS[round]}</span>
              )}
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {slots.map((slot) => (
                <SlotCard
                  key={slot.id}
                  slot={slot}
                  realSlot={real.get(slot.id) ?? null}
                  input={inputById.get(slot.id)}
                  live={liveById[slot.id] ?? null}
                  myPick={picks[slot.id] ?? null}
                  canPick={canPick(slot.id)}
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
  realSlot: ResolvedSlot | null;
  input: BracketMatchInput | undefined;
  live: string | null;
  myPick: string | null;
  canPick: boolean;
  onPitch: boolean;
  champion: string | null;
  onPick: (id: string, team: string | null) => void;
}

function SlotCard({
  slot,
  realSlot,
  input,
  live,
  myPick,
  canPick,
  onPitch,
  champion,
  onPick,
}: SlotCardProps) {
  const isLive = live != null;
  // Vencedor REAL (gold) vem só dos resultados oficiais, nunca da projeção.
  const realWinner = input ? decideOutcome(input) : null;
  const realWinnerTeam =
    realWinner && realSlot
      ? realWinner.winner === "HOME"
        ? realSlot.homeTeam
        : realSlot.awayTeam
      : null;

  // Desfecho do meu palpite, se já decidido de verdade.
  const pickHit =
    myPick != null && realWinnerTeam != null ? realWinnerTeam === myPick : null;
  const value = BRACKET_POINTS[slot.round];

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
        id={slot.id}
        side="HOME"
        team={slot.homeTeam}
        source={slot.homeSource}
        score={input?.homeScore ?? null}
        isRealWinner={realWinnerTeam != null && realWinnerTeam === slot.homeTeam}
        isRealLoser={realWinnerTeam != null && realWinnerTeam !== slot.homeTeam}
        isMyPick={myPick != null && myPick === slot.homeTeam}
        isChampion={slot.homeTeam != null && slot.homeTeam === champion}
        canPick={canPick}
        onPick={onPick}
      />
      <div className="mx-3 h-px bg-line" />
      <TeamRow
        id={slot.id}
        side="AWAY"
        team={slot.awayTeam}
        source={slot.awaySource}
        score={input?.awayScore ?? null}
        isRealWinner={realWinnerTeam != null && realWinnerTeam === slot.awayTeam}
        isRealLoser={realWinnerTeam != null && realWinnerTeam !== slot.awayTeam}
        isMyPick={myPick != null && myPick === slot.awayTeam}
        isChampion={slot.awayTeam != null && slot.awayTeam === champion}
        canPick={canPick}
        onPick={onPick}
      />
      {(myPick != null || (canPick && value > 0)) && (
        <div className="flex items-center justify-between px-3 py-1.5 text-[10.5px]">
          {myPick == null ? (
            <span className="text-dim">toque pra cravar quem avança</span>
          ) : pickHit === true ? (
            <span className="font-semibold text-success">
              ✓ cravou {myPick} · +{value}
            </span>
          ) : pickHit === false ? (
            <span className="text-danger">✗ você cravou {myPick}</span>
          ) : (
            <span className="text-gold">
              🔮 cravado: {myPick}
              {canPick && <span className="text-dim"> · pode trocar</span>}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

interface TeamRowProps {
  id: string;
  side: SlotSide;
  team: string | null;
  source: string;
  score: number | null;
  isRealWinner: boolean;
  isRealLoser: boolean;
  isMyPick: boolean;
  isChampion: boolean;
  canPick: boolean;
  onPick: (id: string, team: string | null) => void;
}

function TeamRow({
  id,
  team,
  source,
  score,
  isRealWinner,
  isRealLoser,
  isMyPick,
  isChampion,
  canPick,
  onPick,
}: TeamRowProps) {
  const clickable = team != null && canPick;
  return (
    <button
      type="button"
      disabled={!clickable}
      onClick={() => onPick(id, team)}
      className={`flex w-full items-center justify-between px-3 py-2 text-left ${
        clickable ? "cursor-pointer hover:bg-pitch-2" : "cursor-default"
      } ${isMyPick ? "bg-gold/10" : ""}`}
    >
      <span className="flex min-w-0 items-center gap-2">
        {team ? (
          <>
            <span className="shrink-0">{flag(team)}</span>
            <span
              className={`truncate text-[13px] ${
                isRealWinner
                  ? "font-semibold text-gold"
                  : isRealLoser
                    ? "text-dim line-through"
                    : isChampion
                      ? "text-gold"
                      : "text-light"
              }`}
            >
              {team}
            </span>
            {isMyPick && <span className="shrink-0 text-[11px] text-gold">🔮</span>}
          </>
        ) : (
          <span className="truncate text-[12px] text-dim italic">{source}</span>
        )}
      </span>
      {score != null && (
        <span
          className={`font-num tabular text-[13px] ${
            isRealWinner ? "font-bold text-gold" : "text-light"
          }`}
        >
          {score}
        </span>
      )}
    </button>
  );
}
