import type { ResolvedDuel } from "@/lib/duels";

/**
 * Duelos da rodada na aba do ranking: confrontos com placar ao vivo
 * (parcial enquanto a rodada corre, coroado quando fecha).
 */

export interface DuelListItem extends ResolvedDuel {
  nameA: string;
  nameB: string;
}

function Side({
  name,
  total,
  winner,
  complete,
  align,
}: {
  name: string;
  total: number;
  winner: boolean;
  complete: boolean;
  align: "left" | "right";
}) {
  return (
    <div
      className={`min-w-0 flex-1 ${align === "right" ? "text-right" : "text-left"}`}
    >
      <p
        className={`truncate text-[13px] font-semibold ${
          winner ? "text-gold" : "text-light"
        }`}
      >
        {winner && complete && <span className="bz-flame mr-1">👑</span>}
        {name}
      </p>
      <p
        className={`font-num tabular text-lg font-bold ${
          winner ? "text-gold" : "text-dim"
        }`}
      >
        {total}
      </p>
    </div>
  );
}

export function DuelList({
  round,
  duels,
}: {
  round: number;
  duels: DuelListItem[];
}) {
  if (duels.length === 0) return null;
  return (
    <section>
      <h2 className="font-display mb-3 text-sm font-bold tracking-wide text-light uppercase">
        🤺 Duelos da {round}ª rodada
      </h2>
      <ul className="space-y-1.5">
        {duels.map((d, i) => (
          <li
            key={`${d.userAId}:${d.userBId}`}
            className="bz-in flex items-center gap-3 rounded-xl border border-line bg-pitch px-3.5 py-2.5"
            style={{ animationDelay: `${i * 0.1}s` }}
          >
            <Side
              name={d.nameA}
              total={d.totalA}
              winner={d.winnerId === d.userAId}
              complete={d.complete}
              align="left"
            />
            <span className="font-display shrink-0 text-[11px] font-black tracking-widest text-dim uppercase">
              {d.complete && d.winnerId === null ? "empate" : "vs"}
            </span>
            <Side
              name={d.nameB}
              total={d.totalB}
              winner={d.winnerId === d.userBId}
              complete={d.complete}
              align="right"
            />
          </li>
        ))}
      </ul>
      {!duels[0].complete && (
        <p className="mt-1.5 text-[11px] text-dim">
          Placar parcial — o duelo fecha quando a rodada terminar.
        </p>
      )}
    </section>
  );
}
