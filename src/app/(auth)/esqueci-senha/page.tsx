import type { Metadata } from "next";
import Link from "next/link";

import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Esqueci minha senha — Bolão da Copa 2026",
};

export default function ForgotPasswordPage() {
  return (
    <>
      <p className="mb-4 text-[13px] text-dim">
        Informe o email da sua conta e enviaremos um link para criar uma nova
        senha.
      </p>
      <ForgotPasswordForm />
      <p className="mt-5 text-center text-[13px]">
        <Link href="/entrar" className="text-dim hover:text-light">
          ← Voltar para o login
        </Link>
      </p>
    </>
  );
}
