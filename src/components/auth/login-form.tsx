"use client";

import { useActionState } from "react";

import { Field, FormFeedback, SubmitButton } from "@/components/ui/form";
import { loginAction, type ActionState } from "@/lib/actions/auth";

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(
    loginAction,
    {},
  );

  return (
    <form action={formAction} className="space-y-4">
      {callbackUrl && (
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
      )}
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
        autoComplete="current-password"
        required
      />
      <FormFeedback state={state} />
      <SubmitButton>Entrar em campo</SubmitButton>
    </form>
  );
}
