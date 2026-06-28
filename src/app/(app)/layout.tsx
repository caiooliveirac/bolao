import Link from "next/link";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { logoutAction } from "@/lib/actions/auth";
import { getUserGameContext } from "@/lib/user-stats";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  if (!session?.user) redirect("/entrar");

  const { name, role } = session.user;
  const { stats, myTier, myTotal } = await getUserGameContext(
    session.user.id,
  );

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col px-4 pb-16">
      <header className="flex items-center justify-between py-5">
        <div>
          <Link
            href="/jogos"
            className="font-display text-2xl font-black tracking-tight text-light uppercase italic"
          >
            Bolão<span className="text-gold">.</span>
          </Link>
          <p className="text-[11.5px] text-dim">
            {name}
            {myTier && (
              <>
                {" "}
                ·{" "}
                <span style={{ color: myTier.color }}>
                  {myTier.icon} {myTier.name}
                </span>
              </>
            )}{" "}
            · <span className="font-num tabular">{myTotal} pts</span>
            {stats.currentStreak >= 3 && (
              <span className="text-danger">
                {" "}
                · <span className="bz-flame">🔥</span>
                {stats.currentStreak}
              </span>
            )}
          </p>
        </div>
        <nav className="flex items-center gap-2 text-[12.5px] font-semibold">
          <Link
            href="/jogos"
            className="rounded-lg border border-line px-3 py-2 text-dim hover:text-light"
          >
            Jogos
          </Link>
          <Link
            href="/ranking"
            className="rounded-lg border border-line px-3 py-2 text-dim hover:text-light"
          >
            Ranking
          </Link>
          <Link
            href="/chaveamento"
            className="rounded-lg border border-line px-3 py-2 text-dim hover:text-light"
          >
            Chave
          </Link>
          <Link
            href="/meu-jogo"
            className="rounded-lg border border-line px-3 py-2 text-dim hover:text-light"
          >
            Meu jogo
          </Link>
          <Link
            href="/conta"
            className="rounded-lg border border-line px-3 py-2 text-dim hover:text-light"
          >
            Conta
          </Link>
          {role === "ADMIN" && (
            <Link
              href="/admin"
              className="rounded-lg border border-gold/40 px-3 py-2 text-gold hover:opacity-80"
            >
              Admin
            </Link>
          )}
          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-lg border border-line px-3 py-2 text-dim hover:text-danger"
              title="Sair"
            >
              Sair
            </button>
          </form>
        </nav>
      </header>
      {children}
    </div>
  );
}
