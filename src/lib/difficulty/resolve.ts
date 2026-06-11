import type { Match } from "@/generated/prisma/client";
import { env } from "@/env";

import { PRESET_EQUILIBRADO } from "./presets";
import { eloProvider } from "./providers/elo";
import { externalProvider } from "./providers/external";
import type { DifficultyProvider, ResolvedDifficulty } from "./types";

/**
 * Cadeia de fallback do SPEC §5: snapshot salvo → manual/admin →
 * externo (se configurado) → manual → preset "equilibrado".
 *
 * Mapeamento para o código: o "snapshot salvo" e o "manual/admin" são a
 * mesma persistência (a escolha do admin grava o snapshot na hora, em
 * setDifficultyAction) e são consultados pelo chamador ANTES desta
 * função (snapshots.ts). Aqui rodam os providers computáveis — Elo
 * quando ligado por flag, externo quando configurado — e o rabo da
 * cadeia, que é o preset equilibrado. A aplicação NUNCA quebra por
 * falha de provider: cada um é cercado por try/catch e qualquer erro
 * vira null.
 */
export function activeProviders(): DifficultyProvider[] {
  const providers: DifficultyProvider[] = [];
  if (env.DIFFICULTY_ELO_ENABLED) providers.push(eloProvider);
  if (env.EXTERNAL_PREDICTION_URL) providers.push(externalProvider);
  return providers;
}

export async function resolveDifficulty(
  match: Match,
  providers: DifficultyProvider[] = activeProviders(),
): Promise<ResolvedDifficulty> {
  for (const provider of providers) {
    try {
      const probabilities = await provider.getProbabilities(match);
      if (probabilities) {
        return {
          ...probabilities,
          source: provider.source,
          confidence: "MEDIUM",
          notes: null,
        };
      }
    } catch {
      // provider quebrado = inexistente; segue a cadeia
    }
  }

  return {
    ...PRESET_EQUILIBRADO.probabilities,
    source: "MANUAL",
    confidence: "LOW",
    notes: `Fallback automático: ${PRESET_EQUILIBRADO.label}`,
  };
}
