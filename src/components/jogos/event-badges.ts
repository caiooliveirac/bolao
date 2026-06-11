import type { MatchEventView } from "./types";

/** Ícone e sufixo de cada lance da timeline (compartilhado card/ticker). */
export const EVENT_BADGES: Record<
  MatchEventView["type"],
  { icon: string; suffix: string }
> = {
  GOAL: { icon: "⚽", suffix: "" },
  OWN_GOAL: { icon: "⚽", suffix: " (contra)" },
  PENALTY_GOAL: { icon: "⚽", suffix: " (pênalti)" },
  YELLOW_CARD: { icon: "🟨", suffix: "" },
  RED_CARD: { icon: "🟥", suffix: "" },
};

export const isGoalEvent = (type: MatchEventView["type"]) =>
  type === "GOAL" || type === "OWN_GOAL" || type === "PENALTY_GOAL";
