"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { setResultSchema } from "@/lib/validation/predictions";

export interface AdminActionResult {
  ok?: boolean;
  error?: string;
}

async function requireAdmin() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return null;
  return session;
}

/**
 * Lança (ou corrige) o resultado de um jogo. Pontos e ranking são sempre
 * derivados on-the-fly, então corrigir um placar recalcula tudo sozinho.
 */
export async function setResultAction(input: {
  matchId: string;
  homeScore: number;
  awayScore: number;
}): Promise<AdminActionResult> {
  const session = await requireAdmin();
  if (!session) return { error: "Apenas o organizador pode lançar resultados." };

  const parsed = setResultSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Resultado inválido" };
  }
  const { matchId, homeScore, awayScore } = parsed.data;

  const match = await db.match.findUnique({ where: { id: matchId } });
  if (!match) return { error: "Jogo não encontrado." };
  if (match.kickoffAt.getTime() > Date.now()) {
    return { error: "Esse jogo ainda não começou." };
  }

  await db.match.update({
    where: { id: matchId },
    data: { homeScore, awayScore, status: "FINISHED" },
  });

  revalidatePath("/jogos");
  revalidatePath("/ranking");
  revalidatePath("/admin");
  return { ok: true };
}
