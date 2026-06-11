export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <p className="font-display text-[13px] font-bold tracking-[0.35em] text-gold uppercase">
        Copa 2026
      </p>
      <h1 className="font-display mt-2 text-6xl font-black tracking-tight text-light uppercase italic">
        Bolão<span className="text-gold">.</span>
      </h1>
      <p className="mt-3 max-w-xs text-sm text-dim">
        Chute o placar, some pontos, suba no ranking da firma.
      </p>
      <p className="font-num tabular mt-10 rounded-xl border border-line bg-pitch px-5 py-3 text-xs text-dim">
        Em pré-temporada — estreia em 11 de junho de 2026
      </p>
    </main>
  );
}
