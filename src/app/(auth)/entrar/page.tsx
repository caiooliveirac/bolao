import type { Metadata } from "next";
import Link from "next/link";

import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Entrar — Bolão da Copa 2026" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;

  return (
    <>
      <LoginForm callbackUrl={callbackUrl} />
      <div className="mt-5 flex justify-between text-[13px]">
        <Link href="/esqueci-senha" className="text-dim hover:text-light">
          Esqueci minha senha
        </Link>
        <Link href="/cadastro" className="text-gold hover:opacity-80">
          Criar conta
        </Link>
      </div>
    </>
  );
}
