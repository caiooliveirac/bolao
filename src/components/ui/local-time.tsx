"use client";

import { useSyncExternalStore } from "react";

const fmt = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const fmtBrasilia = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * Horário no fuso do usuário (SPEC §6). SSR renderiza em Brasília;
 * após hidratar, troca para o fuso do navegador.
 */
const subscribeNoop = () => () => {};

export function LocalTime({ iso }: { iso: string }) {
  // true só após a hidratação — SSR e primeiro paint usam Brasília.
  const client = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const d = new Date(iso);
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {client ? fmt.format(d) : fmtBrasilia.format(d)}
    </time>
  );
}
