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
  isDouble?: boolean;
}): Promise<PredictionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sessão expirada. Entre de novo." };
  const userId = session.user.id;

  const parsed = savePredictionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Palpite inválido" };
  }
  const { matchId, homeGoals, awayGoals, isDouble } = parsed.data;

  const match = await db.match.findUnique({ where: { id: matchId } });
  if (!match) return { error: "Jogo não encontrado." };

  // Lock server-side: relógio do servidor, jamais o do client (SPEC §6).
  if (isMatchLocked(match)) {
    return { error: "Palpites travados — a bola já rolou nesse jogo." };
  }

  // Dobra: máx. 1 por rodada. Ao dobrar este jogo, a dobra anterior da
  // rodada é removida — exceto se já travou (a bola rolou com ela).
  if (isDouble) {
    const otherDouble = await db.prediction.findFirst({
      where: {
        userId,
        isDouble: true,
        matchId: { not: matchId },
        match: { round: match.round },
      },
      include: { match: true },
    });
    if (otherDouble && isMatchLocked(otherDouble.match)) {
      return {
        error: `Sua dobra desta rodada já travou em ${otherDouble.match.homeTeam} × ${otherDouble.match.awayTeam}.`,
      };
    }
    await db.$transaction([
      ...(otherDouble
        ? [
            db.prediction.update({
              where: { id: otherDouble.id },
              data: { isDouble: false },
            }),
          ]
        : []),
      db.prediction.upsert({
        where: { userId_matchId: { userId, matchId } },
        create: { userId, matchId, homeGoals, awayGoals, isDouble: true },
        update: { homeGoals, awayGoals, isDouble: true },
      }),
    ]);
  } else {
    await db.prediction.upsert({
      where: { userId_matchId: { userId, matchId } },
      create: { userId, matchId, homeGoals, awayGoals },
      update: { homeGoals, awayGoals, isDouble: false },
    });
  }

  revalidatePath("/jogos");
  return { ok: true };
}
