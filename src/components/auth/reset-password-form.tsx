"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Field, FormFeedback, SubmitButton } from "@/components/ui/form";
import { resetPasswordAction, type ActionState } from "@/lib/actions/auth";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    resetPasswordAction,
    {},
  );

  if (state.success) {
    return (
      <div className="space-y-4">
        <FormFeedback state={state} />
        <Link
          href="/entrar"
          className="font-display block w-full rounded-xl bg-gold px-4 py-3 text-center text-base font-bold tracking-wider text-night uppercase"
        >
          Ir para o login
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field
        label="Nova senha"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="Mínimo 8 caracteres"
        required
      />
      <FormFeedback state={state} />
      <SubmitButton>Redefinir senha</SubmitButton>
    </form>
  );
}
