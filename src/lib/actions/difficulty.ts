"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { presetById } from "@/lib/difficulty/presets";

export interface DifficultyActionResult {
  ok?: boolean;
  error?: string;
}

const setDifficultySchema = z.object({
  matchId: z.string().min(1),
  presetId: z.string().min(1),
  reason: z.string().trim().max(500).optional(),
});

/**
 * Define a dificuldade de um jogo via preset (Provider 1 — Manual).
 * Pós-kickoff (snapshot travado): só ADMIN, exige `reason`, grava
 * DifficultyAuditLog; o ranking se recalcula sozinho por ser derivado.
 */
export async function setDifficultyAction(input: {
  matchId: string;
  presetId: string;
  reason?: string;
}): Promise<DifficultyActionResult> {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") {
    return { error: "Apenas o organizador pode definir dificuldade." };
  }

  const parsed = setDifficultySchema.safeParse(input);
  if (!parsed.success) return { error: "Dados inválidos." };
  const { matchId, presetId, reason } = parsed.data;

  const preset = presetById(presetId);
  if (!preset) return { error: "Preset desconhecido." };

  const match = await db.match.findUnique({
    where: { id: matchId },
    include: { difficulty: true },
  });
  if (!match) return { error: "Jogo não encontrado." };

  const now = new Date();
  const started = match.kickoffAt.getTime() <= now.getTime();
  const locked = match.difficulty?.lockedAt != null || started;

  if (locked && !reason) {
    return {
      error:
        "Esse jogo já travou — alteração pós-kickoff exige justificativa.",
    };
  }

  const data = {
    homeWinProbability: preset.probabilities.homeWinProbability,
    drawProbability: preset.probabilities.drawProbability,
    awayWinProbability: preset.probabilities.awayWinProbability,
    source: "MANUAL" as const,
    confidence: "HIGH" as const,
    notes: preset.label,
    // Pós-kickoff o snapshot permanece travado; antes, segue destravado.
    lockedAt: locked ? (match.difficulty?.lockedAt ?? match.kickoffAt) : null,
  };

  const newSnapshot = await db.matchDifficultySnapshot.upsert({
    where: { matchId },
    create: { matchId, ...data },
    update: data,
  });

  if (locked) {
    await db.difficultyAuditLog.create({
      data: {
        matchId,
        changedBy: session.user.id,
        previousSnapshot: match.difficulty
          ? JSON.parse(JSON.stringify(match.difficulty))
          : { snapshot: null },
        newSnapshot: JSON.parse(JSON.stringify(newSnapshot)),
        reason,
      },
    });
  }

  revalidatePath("/jogos");
  revalidatePath("/ranking");
  revalidatePath("/admin");
  return { ok: true };
}
