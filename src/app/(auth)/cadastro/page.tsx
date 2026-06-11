import type { Metadata } from "next";
import Link from "next/link";

import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Criar conta — Bolão da Copa 2026",
};

export default function RegisterPage() {
  return (
    <>
      <RegisterForm />
      <p className="mt-5 text-center text-[13px] text-dim">
        Já tem conta?{" "}
        <Link href="/entrar" className="text-gold hover:opacity-80">
          Entrar
        </Link>
      </p>
    </>
  );
}
