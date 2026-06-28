"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { BRACKET_BY_ID } from "@/lib/bracket";
import { db } from "@/lib/db";
import { isMatchLocked } from "@/lib/matches";

export interface BracketPickResult {
  ok?: boolean;
  error?: string;
}

/**
 * Crava (ou troca) quem o usuário acha que avança num confronto do mata-mata
 * — o "Fure a Chave" (Fase 10d). Trava server-side no kickoff do jogo (mesma
 * `isMatchLocked`, relógio do servidor). Só vale em confronto já definido: o
 * time precisa ser um dos dois lados reais do `Match`.
 */
export async function saveBracketPickAction(input: {
  matchId: string;
  advancingTeam: string;
}): Promise<BracketPickResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sessão expirada. Entre de novo." };
  const userId = session.user.id;

  const { matchId, advancingTeam } = input;
  if (!BRACKET_BY_ID.has(matchId)) {
    return { error: "Confronto inválido." };
  }

  const match = await db.match.findUnique({
    where: { id: matchId },
    select: { homeTeam: true, awayTeam: true, kickoffAt: true, status: true },
  });
  if (!match) return { error: "Confronto ainda não definido." };

  // Lock server-side: depois do kickoff o palpite congela (SPEC §6).
  if (isMatchLocked(match)) {
    return { error: "Confronto travado — a bola já rolou." };
  }
  if (advancingTeam !== match.homeTeam && advancingTeam !== match.awayTeam) {
    return { error: "Escolha um dos dois times do confronto." };
  }

  await db.bracketPick.upsert({
    where: { userId_matchId: { userId, matchId } },
    create: { userId, matchId, advancingTeam },
    update: { advancingTeam },
  });

  revalidatePath("/chaveamento");
  return { ok: true };
}
