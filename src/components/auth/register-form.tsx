"use client";

import { useActionState } from "react";

import { Field, FormFeedback, SubmitButton } from "@/components/ui/form";
import { registerAction, type ActionState } from "@/lib/actions/auth";

export function RegisterForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(
    registerAction,
    {},
  );

  return (
    <form action={formAction} className="space-y-4">
      <Field
        label="Nome"
        name="name"
        autoComplete="name"
        placeholder="Como aparece no ranking"
        required
      />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
      />
      <Field
        label="Senha"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="Mínimo 8 caracteres"
        required
      />
      <FormFeedback state={state} />
      <SubmitButton>Criar conta</SubmitButton>
    </form>
  );
}
