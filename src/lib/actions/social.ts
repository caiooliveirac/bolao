"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { isMatchLocked } from "@/lib/matches";
import { isReactionEmoji } from "@/lib/reactions";

/**
 * Ações sociais — Fase 4: rival declarado e reações a palpites.
 * Toda validação no servidor; o client só desenha.
 */

export interface SocialActionResult {
  ok?: boolean;
  error?: string;
}

/** Declara (ou troca/remove) o rival. Só gente do MESMO grupo, nunca você. */
export async function setRivalAction(
  rivalId: string | null,
): Promise<SocialActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sessão expirada. Entre de novo." };
  const userId = session.user.id;

  if (rivalId !== null) {
    if (rivalId === userId) {
      return { error: "Rivalizar consigo mesmo é problema pra terapia. 🙂" };
    }
    const [me, rival] = await Promise.all([
      db.user.findUnique({ where: { id: userId }, select: { groupId: true } }),
      db.user.findUnique({ where: { id: rivalId }, select: { groupId: true } }),
    ]);
    if (!rival) return { error: "Rival não encontrado." };
    if (!me?.groupId || rival.groupId !== me.groupId) {
      return { error: "Rival precisa ser do seu grupo." };
    }
  }

  await db.user.update({ where: { id: userId }, data: { rivalId } });
  revalidatePath("/meu-jogo");
  return { ok: true };
}

/** Wrapper para <form action>: select name="rivalId" ("" = remover). */
export async function setRivalFormAction(formData: FormData): Promise<void> {
  const raw = formData.get("rivalId");
  await setRivalAction(typeof raw === "string" && raw !== "" ? raw : null);
}

/**
 * Reage a um palpite alheio. Só após o kickoff (palpite público), 1 reação
 * por usuário por palpite; repetir o mesmo emoji remove (toggle).
 */
export async function reactToPredictionAction(input: {
  predictionId: string;
  emoji: string;
}): Promise<SocialActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sessão expirada. Entre de novo." };
  const userId = session.user.id;

  if (!isReactionEmoji(input.emoji)) {
    return { error: "Reação inválida." };
  }

  const prediction = await db.prediction.findUnique({
    where: { id: input.predictionId },
    include: { match: true },
  });
  if (!prediction) return { error: "Palpite não encontrado." };
  if (prediction.userId === userId) {
    return { error: "Reagir ao próprio palpite é meio 🤡, não?" };
  }
  // Mesma regra do lock de palpites: antes do kickoff o palpite é segredo.
  if (!isMatchLocked(prediction.match)) {
    return { error: "Reações abrem quando a bola rolar." };
  }

  const existing = await db.predictionReaction.findUnique({
    where: {
      predictionId_userId: { predictionId: input.predictionId, userId },
    },
  });

  if (existing?.emoji === input.emoji) {
    await db.predictionReaction.delete({ where: { id: existing.id } });
  } else {
    await db.predictionReaction.upsert({
      where: {
        predictionId_userId: { predictionId: input.predictionId, userId },
      },
      create: { predictionId: input.predictionId, userId, emoji: input.emoji },
      update: { emoji: input.emoji },
    });
  }

  revalidatePath("/jogos");
  return { ok: true };
}
