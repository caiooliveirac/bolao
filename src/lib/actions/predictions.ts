"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { isMatchLocked } from "@/lib/matches";
import { savePredictionSchema } from "@/lib/validation/predictions";

export interface PredictionResult {
  ok?: boolean;
  error?: string;
}

export async function savePredictionAction(input: {
  matchId: string;
  homeGoals: number;
  awayGoals: number;
}): Promise<PredictionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sessão expirada. Entre de novo." };

  const parsed = savePredictionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Palpite inválido" };
  }
  const { matchId, homeGoals, awayGoals } = parsed.data;

  const match = await db.match.findUnique({ where: { id: matchId } });
  if (!match) return { error: "Jogo não encontrado." };

  // Lock server-side: relógio do servidor, jamais o do client (SPEC §6).
  if (isMatchLocked(match)) {
    return { error: "Palpites travados — a bola já rolou nesse jogo." };
  }

  await db.prediction.upsert({
    where: { userId_matchId: { userId: session.user.id, matchId } },
    create: { userId: session.user.id, matchId, homeGoals, awayGoals },
    update: { homeGoals, awayGoals },
  });

  revalidatePath("/jogos");
  return { ok: true };
}
