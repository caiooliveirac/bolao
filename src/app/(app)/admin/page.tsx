import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Admin — Bolão da Copa 2026" };

export default async function AdminPage() {
  // O proxy já barra, mas a autorização de verdade é aqui, perto dos dados.
  const session = await auth();
  if (session?.user?.role !== "ADMIN") redirect("/jogos");

  const [users, matches] = await Promise.all([
    db.user.count(),
    db.match.count(),
  ]);

  return (
    <main className="space-y-4">
      <h1 className="font-display text-lg font-bold tracking-wide text-gold uppercase">
        Painel do organizador
      </h1>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-line bg-pitch p-4 text-center">
          <p className="font-num tabular text-3xl font-bold text-light">
            {users}
          </p>
          <p className="text-[11px] tracking-wide text-dim uppercase">
            Participantes
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-pitch p-4 text-center">
          <p className="font-num tabular text-3xl font-bold text-light">
            {matches}
          </p>
          <p className="text-[11px] tracking-wide text-dim uppercase">
            Jogos na tabela
          </p>
        </div>
      </div>
      <p className="text-[13px] text-dim">
        CRUD de jogos, resultados, dificuldade e audit log chegam nas Fases 3
        e 4.
      </p>
    </main>
  );
}
