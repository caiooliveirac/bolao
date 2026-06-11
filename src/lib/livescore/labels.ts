/**
 * Tradução dos status da fonte que merecem texto no lugar do relógio.
 * Status desconhecido cai no relógio ("63'") — nunca quebra a UI.
 */
const STATUS_LABELS: Record<string, string> = {
  STATUS_HALFTIME: "Intervalo",
  STATUS_DELAYED: "Atrasado",
  STATUS_RAIN_DELAY: "Atrasado",
  STATUS_SUSPENDED: "Suspenso",
  STATUS_ABANDONED: "Suspenso",
  STATUS_END_OF_REGULATION: "Vai para prorrogação",
  STATUS_OVERTIME: "Prorrogação",
  STATUS_HALFTIME_ET: "Intervalo da prorrogação",
  STATUS_END_OF_EXTRATIME: "Vai para pênaltis",
  STATUS_SHOOTOUT: "Pênaltis",
};

/** O que mostrar ao lado do placar de um jogo LIVE. */
export function liveStatusLabel(
  statusName: string | null,
  clock: string | null,
): string | null {
  if (statusName && STATUS_LABELS[statusName]) return STATUS_LABELS[statusName];
  return clock;
}
