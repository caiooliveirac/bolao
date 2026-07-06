import type { MatchRoast, RoastEntry } from "@/lib/roasts";
import { flag } from "@/lib/wc2026";

/**
 * "Cravou ou passou longe?" — quadro de zoeira do Geral: jogo a jogo das
 * últimas partidas, quem cravou o placar e quem chutou pra fora. Só desenha;
 * a régua vem de computeMatchRoasts.
 */

function nameList(entries: RoastEntry[], withScore: boolean, limit = 3): string {
  const shown = entries
    .slice(0, limit)
    .map((e) => (withScore ? `${e.name} (${e.homeGoals}–${e.awayGoals})` : e.name));
  const extra = entries.length - shown.length;
  return extra > 0 ? `${shown.join(", ")} +${extra}` : shown.join(", ");
}

export function RoastBoard({ roasts }: { roasts: MatchRoast[] }) {
  if (roasts.length === 0) return null;

  return (
    <section className="rounded-2xl border border-line bg-pitch px-4 py-3">
      <p className="text-[11px] font-semibold tracking-wide text-gold uppercase">
        🎭 Cravou ou passou longe?
      </p>
      <p className="mt-0.5 text-[12px] text-dim">
        as últimas {roasts.length} partidas, palpite por palpite
      </p>

      <div className="mt-3 space-y-2">
        {roasts.map((r) => (
          <div
            key={r.matchId}
            className="rounded-xl border border-line bg-night/35 px-3 py-2.5"
          >
            <p className="text-[12px] font-semibold text-light">
              {flag(r.homeTeam)} {r.homeTeam}{" "}
              <span className="font-num text-gold">
                {r.homeGoals}–{r.awayGoals}
              </span>{" "}
              {r.awayTeam} {flag(r.awayTeam)}
            </p>

            <div className="mt-1.5 grid gap-1 sm:grid-cols-2">
              <p className="text-[11px] text-dim">
                <span className="font-semibold text-success">🎯 Cravaram:</span>{" "}
                {r.cravaram.length > 0
                  ? nameList(r.cravaram, false)
                  : "ninguém dessa vez"}
              </p>
              <p className="text-[11px] text-dim">
                <span className="font-semibold text-danger">🧱 Passaram longe:</span>{" "}
                {r.passaramLonge.length > 0
                  ? nameList(r.passaramLonge, true)
                  : "todo mundo chegou perto"}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
