"use client";

import { useFormStatus } from "react-dom";

import type { ActionState } from "@/lib/actions/auth";

export function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold tracking-wide text-dim uppercase">
        {label}
      </span>
      <input
        {...props}
        className="w-full rounded-xl border border-line bg-night px-4 py-3 text-sm text-light placeholder:text-dim/60 focus:border-gold"
      />
    </label>
  );
}

export function SubmitButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="font-display w-full rounded-xl bg-gold px-4 py-3 text-base font-bold tracking-wider text-night uppercase transition-opacity hover:opacity-90 disabled:opacity-50"
    >
      {pending ? "Aguarde…" : children}
    </button>
  );
}

export function FormFeedback({ state }: { state: ActionState }) {
  if (state.error) {
    return (
      <p role="alert" className="text-sm text-danger">
        {state.error}
      </p>
    );
  }
  if (state.success) {
    return (
      <p role="status" className="text-sm text-success">
        {state.success}
      </p>
    );
  }
  return null;
}
