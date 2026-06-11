import type { DuelRecord, ResolvedDuel } from "@/lib/duels";

/**
 * "Seu duelo da rodada" no Meu jogo: VS animado com placar parcial/final,
 * coroa pulsando em quem lidera e o cartel (V-E-D) embaixo.
 */
export function DuelCard({
  duel,
  record,
  myUserId,
  myName,
}: {
  duel: (ResolvedDuel & { opponentName: string }) | null;
  record: DuelRecord;
  myUserId: string;
  myName: string;
}) {
  if (!duel) return null;

  const iAmA = duel.userAId === myUserId;
  const myTotal = iAmA ? duel.totalA : duel.totalB;
  const theirTotal = iAmA ? duel.totalB : duel.totalA;
  const leading = myTotal > theirTotal;
  const trailing = myTotal < theirTotal;
  const finalWin = duel.complete && duel.winnerId === myUserId;
  const finalLoss =
    duel.complete && duel.winnerId !== null && duel.winnerId !== myUserId;

  return (
    <section
      className={`bz-in rounded-2xl border p-4 ${
        leading && !duel.complete
          ? "bz-zap border-gold/60"
          : "border-line"
      } bg-gradient-to-br from-pitch-2 to-night`}
    >
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-sm font-bold tracking-wide text-light uppercase">
          🤺 Duelo da {duel.round}ª rodada
        </h2>
        <p className="font-num text-[11px] text-dim">
          cartel {record.wins}V·{record.draws}E·{record.losses}D
          {record.winStreak >= 2 && (
            <span className="text-gold"> · {record.winStreak} seguidas 🔥</span>
          )}
        </p>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-[13px] font-semibold text-gold">
            {(leading || finalWin) && (
              <span className="bz-flame mr-1 inline-block">👑</span>
            )}
            {myName}
          </p>
          <p className="font-num tabular bz-pop text-3xl font-bold text-gold">
            {myTotal}
          </p>
        </div>
        <span className="font-display shrink-0 text-xs font-black tracking-widest text-dim uppercase">
          vs
        </span>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-[13px] font-semibold text-light">
            {(trailing || finalLoss) && (
              <span className="bz-flame mr-1 inline-block">👑</span>
            )}
            {duel.opponentName}
          </p>
          <p
            className="font-num tabular bz-pop text-3xl font-bold text-light"
            style={{ animationDelay: "0.15s" }}
          >
            {theirTotal}
          </p>
        </div>
      </div>

      <p className="mt-2 text-center text-[11.5px] text-dim">
        {duel.complete
          ? finalWin
            ? "Vitória! O cartel agradece. 🏆"
            : finalLoss
              ? "Derrota… a próxima rodada cobra revanche."
              : "Empate — ninguém abriu vantagem."
          : leading
            ? "Você lidera — segure a coroa até a rodada fechar!"
            : trailing
              ? `Faltam ${theirTotal - myTotal} pts para virar.`
              : "Tudo igual — qualquer palpite decide."}
      </p>
    </section>
  );
}
