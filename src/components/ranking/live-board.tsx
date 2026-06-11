import { LiveRefresh } from "./live-refresh";

/**
 * Ranking ao vivo: "se os placares atuais se confirmarem, fica assim".
 * Reusa o motor normal de pontuação tratando o parcial como final —
 * zero lógica nova de pontos, só projeção + setas de movimento.
 */

export interface LiveMatchLabel {
  id: string;
  label: string; // "🇧🇷 Brasil 2–1 França 🇫🇷"
}

export interface LiveMove {
  userId: string;
  name: string;
  fromPosition: number;
  toPosition: number;
  projectedTotal: number;
  isMe: boolean;
}

export function LiveBoard({
  matches,
  moves,
}: {
  matches: LiveMatchLabel[];
  moves: LiveMove[];
}) {
  const moving = moves.filter((m) => m.fromPosition !== m.toPosition);

  return (
    <section className="bz-in rounded-2xl border border-danger/50 bg-gradient-to-br from-pitch-2 to-night p-4">
      <LiveRefresh seconds={60} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold tracking-wide text-light uppercase">
          <span className="bz-blink mr-1.5 inline-block text-danger">●</span>
          Ao vivo — se terminar assim…
        </h2>
        <p className="text-[10.5px] text-dim">atualiza a cada 60s</p>
      </div>

      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {matches.map((m) => (
          <li key={m.id} className="font-num text-[12.5px] text-light">
            ⏱️ {m.label}
          </li>
        ))}
      </ul>

      {moving.length === 0 ? (
        <p className="mt-2.5 text-[12px] text-dim">
          Por enquanto ninguém muda de posição.
        </p>
      ) : (
        <ul className="mt-2.5 space-y-1">
          {moving.map((m, i) => {
            const up = m.toPosition < m.fromPosition;
            return (
              <li
                key={m.userId}
                className={`bz-pop flex items-center justify-between rounded-lg px-3 py-1.5 text-[12.5px] ${
                  m.isMe ? "bg-gold/10 ring-1 ring-gold/40" : "bg-night/50"
                }`}
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <span className="font-semibold text-light">
                  {m.name}
                  {m.isMe && <span className="ml-1 text-[10px] text-gold">(você)</span>}
                </span>
                <span className="font-num tabular">
                  <span className="text-dim">{m.fromPosition}º</span>
                  <span className={`mx-1 ${up ? "text-success" : "text-danger"}`}>
                    {up ? "▲" : "▼"}
                  </span>
                  <b className={up ? "text-success" : "text-danger"}>
                    {m.toPosition}º
                  </b>
                  <span className="ml-2 text-dim">{m.projectedTotal} pts</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
