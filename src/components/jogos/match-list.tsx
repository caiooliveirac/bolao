"use client";

import { useMemo, useState } from "react";

import { MatchCard } from "./match-card";
import type { MatchView } from "./types";

const GROUPS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];

function Chip({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-9 shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
        active
          ? "border-gold bg-gold text-night"
          : "border-line bg-pitch text-dim hover:text-light"
      }`}
    >
      {children}
    </button>
  );
}

export function MatchList({ matches }: { matches: MatchView[] }) {
  const [round, setRound] = useState(0);
  const [group, setGroup] = useState("Todos");

  const filtered = useMemo(
    () =>
      matches.filter(
        (m) =>
          (round === 0 || m.round === round) &&
          (group === "Todos" || m.group === group),
      ),
    [matches, round, group],
  );

  const open = filtered.filter((m) => m.status !== "FINISHED");
  const done = filtered.filter((m) => m.status === "FINISHED");

  return (
    <div className="space-y-4">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <Chip active={round === 0} onClick={() => setRound(0)}>
          Todas as rodadas
        </Chip>
        {[1, 2, 3].map((r) => (
          <Chip key={r} active={round === r} onClick={() => setRound(r)}>
            {r}ª rodada
          </Chip>
        ))}
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <Chip active={group === "Todos"} onClick={() => setGroup("Todos")}>
          Todos
        </Chip>
        {GROUPS.map((g) => (
          <Chip key={g} active={group === g} onClick={() => setGroup(g)}>
            Grupo {g}
          </Chip>
        ))}
      </div>

      {open.length === 0 && done.length === 0 && (
        <p className="py-6 text-center text-sm text-dim">
          Nenhum jogo neste filtro.
        </p>
      )}

      <div className="space-y-3.5">
        {open.map((m) => (
          <MatchCard key={m.id} match={m} />
        ))}
      </div>

      {done.length > 0 && (
        <>
          <h3 className="font-display pt-2 text-center text-xs font-bold tracking-[0.18em] text-dim uppercase">
            — Encerrados —
          </h3>
          <div className="space-y-3.5">
            {done.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
