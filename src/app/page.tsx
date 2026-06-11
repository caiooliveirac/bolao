import Link from "next/link";

import { auth } from "@/auth";

export default async function Home() {
  const session = await auth();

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
      {session?.user ? (
        <Link
          href="/jogos"
          className="font-display mt-10 rounded-xl bg-gold px-8 py-3 text-base font-bold tracking-wider text-night uppercase hover:opacity-90"
        >
          Ver os jogos
        </Link>
      ) : (
        <div className="mt-10 flex flex-col items-center gap-3">
          <Link
            href="/entrar"
            className="font-display rounded-xl bg-gold px-8 py-3 text-base font-bold tracking-wider text-night uppercase hover:opacity-90"
          >
            Entrar em campo
          </Link>
          <Link href="/cadastro" className="text-[13px] text-dim hover:text-light">
            Primeira vez? Criar conta
          </Link>
        </div>
      )}
      <p className="font-num tabular mt-12 rounded-xl border border-line bg-pitch px-5 py-3 text-xs text-dim">
        Estreia em 11 de junho de 2026
      </p>
    </main>
  );
}
