import type { Metadata } from "next";
import Link from "next/link";

import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Redefinir senha — Bolão da Copa 2026",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <p className="text-sm text-danger">
        Link incompleto. Abra o link exatamente como veio no email, ou peça um
        novo em{" "}
        <Link href="/esqueci-senha" className="text-gold">
          esqueci minha senha
        </Link>
        .
      </p>
    );
  }

  return <ResetPasswordForm token={token} />;
}
