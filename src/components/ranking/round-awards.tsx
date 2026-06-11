import type { RoundAward } from "@/lib/awards";

/**
 * Prêmios da rodada ("Oscars") — vitrine animada exibida na aba da rodada
 * quando ela fecha. O Craque ganha card grande com foil dourado; os demais
 * entram em grade com stagger.
 */

function winnersLine(a: RoundAward) {
  const names = a.winners.map((w) => w.name).join(" & ");
  const value = a.winners[0]?.value;
  return { names, value };
}

export function RoundAwards({
  round,
  awards,
}: {
  round: number;
  awards: RoundAward[];
}) {
  if (awards.length === 0) return null;
  const craque = awards.find((a) => a.id === "craque");
  const rest = awards.filter((a) => a !== craque);

  return (
    <section>
      <h2 className="font-display mb-3 text-sm font-bold tracking-wide text-light uppercase">
        🎬 Prêmios da {round}ª rodada
      </h2>

      {craque && (
        <div
          className="bz-pop bz-foil relative mb-3 overflow-hidden rounded-2xl border border-gold/60 p-4 text-center"
          style={{
            backgroundImage:
              "linear-gradient(110deg, rgba(240,194,75,0.10) 20%, rgba(240,194,75,0.28) 40%, rgba(240,194,75,0.10) 60%)",
          }}
        >
          <p className="bz-float text-3xl">{craque.icon}</p>
          <p className="font-display mt-1 text-base font-black tracking-wide text-gold uppercase italic">
            {craque.name}
          </p>
          <p className="mt-0.5 text-lg font-bold text-light">
            {winnersLine(craque).names}
          </p>
          <p className="font-num text-[12px] text-dim">
            {winnersLine(craque).value} {craque.unit} · {craque.blurb}
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {rest.map((a, i) => {
          const { names, value } = winnersLine(a);
          return (
            <div
              key={a.id}
              className="bz-pop rounded-xl border border-line bg-pitch p-3 text-center"
              style={{ animationDelay: `${0.15 + i * 0.12}s` }}
            >
              <p className="text-xl">{a.icon}</p>
              <p className="text-[11px] font-bold tracking-wider text-dim uppercase">
                {a.name}
              </p>
              <p className="mt-0.5 truncate text-[13px] font-semibold text-light">
                {names}
              </p>
              <p className="font-num text-[11px] text-dim">
                {value} {a.unit}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
