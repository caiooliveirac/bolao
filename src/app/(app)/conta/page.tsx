import type { Metadata } from "next";

import { auth } from "@/auth";
import { ChangePasswordForm } from "@/components/auth/change-password-form";

export const metadata: Metadata = { title: "Conta — Bolão da Copa 2026" };

export default async function ContaPage() {
  const session = await auth();

  return (
    <main className="space-y-6">
      <section className="rounded-2xl border border-line bg-pitch p-5">
        <h1 className="font-display mb-1 text-lg font-bold tracking-wide text-light uppercase">
          Sua conta
        </h1>
        <p className="text-[13px] text-dim">
          {session?.user?.name} · {session?.user?.email}
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-pitch p-5">
        <h2 className="font-display mb-4 text-sm font-bold tracking-wide text-gold uppercase">
          Alterar senha
        </h2>
        <ChangePasswordForm />
      </section>
    </main>
  );
}
