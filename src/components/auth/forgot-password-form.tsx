"use client";

import { useActionState } from "react";

import { Field, FormFeedback, SubmitButton } from "@/components/ui/form";
import { forgotPasswordAction, type ActionState } from "@/lib/actions/auth";

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(
    forgotPasswordAction,
    {},
  );

  return (
    <form action={formAction} className="space-y-4">
      <Field
        label="Email da conta"
        name="email"
        type="email"
        autoComplete="email"
        required
      />
      <FormFeedback state={state} />
      {!state.success && <SubmitButton>Enviar link</SubmitButton>}
    </form>
  );
}
