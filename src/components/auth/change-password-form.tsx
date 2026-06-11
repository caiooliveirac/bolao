"use client";

import { useActionState } from "react";

import { Field, FormFeedback, SubmitButton } from "@/components/ui/form";
import { changePasswordAction, type ActionState } from "@/lib/actions/auth";

export function ChangePasswordForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(
    changePasswordAction,
    {},
  );

  return (
    <form action={formAction} className="space-y-4">
      <Field
        label="Senha atual"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        required
      />
      <Field
        label="Nova senha"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        placeholder="Mínimo 8 caracteres"
        required
      />
      <FormFeedback state={state} />
      <SubmitButton>Alterar senha</SubmitButton>
    </form>
  );
}
