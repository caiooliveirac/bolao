"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { setResultSchema } from "@/lib/validation/predictions";
import { buildGroupStageMatches } from "@/lib/wc2026";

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
 * Com `partial`, o placar é de jogo EM ANDAMENTO: status fica LIVE e o
 * ranking projetado ("se terminar assim…") usa esse parcial.
 */
export async function setResultAction(input: {
  matchId: string;
  homeScore: number;
  awayScore: number;
  regulationHomeScore?: number;
  regulationAwayScore?: number;
  partial?: boolean;
}): Promise<AdminActionResult> {
  const session = await requireAdmin();
  if (!session) return { error: "Apenas o organizador pode lançar resultados." };

  const parsed = setResultSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Resultado inválido" };
  }
  const {
    matchId,
    homeScore,
    awayScore,
    regulationHomeScore,
    regulationAwayScore,
    partial,
  } = parsed.data;

  const match = await db.match.findUnique({ where: { id: matchId } });
  if (!match) return { error: "Jogo não encontrado." };
  if (match.kickoffAt.getTime() > Date.now()) {
    return { error: "Esse jogo ainda não começou." };
  }

  await db.match.update({
    where: { id: matchId },
    data: {
      homeScore,
      awayScore,
      regulationHomeScore: partial
        ? null
        : (regulationHomeScore ?? homeScore),
      regulationAwayScore: partial
        ? null
        : (regulationAwayScore ?? awayScore),
      status: partial ? "LIVE" : "FINISHED",
    },
  });

  revalidateAll();
  return { ok: true };
}

function revalidateAll() {
  revalidatePath("/jogos");
  revalidatePath("/ranking");
  revalidatePath("/meu-jogo");
  revalidatePath("/admin");
}

const addMatchSchema = z.object({
  homeTeam: z.string().trim().min(2).max(40),
  awayTeam: z.string().trim().min(2).max(40),
  kickoffAt: z.iso.datetime({ local: true }).or(z.iso.datetime()),
  venue: z.string().trim().max(60).optional(),
  group: z.string().trim().max(2).optional(),
  round: z.coerce.number().int().min(1).max(10).optional(),
});

/** CRUD de jogos (SPEC §6) — criação manual além da tabela oficial. */
export async function addMatchAction(input: {
  homeTeam: string;
  awayTeam: string;
  kickoffAt: string;
  venue?: string;
  group?: string;
  round?: number;
}): Promise<AdminActionResult> {
  const session = await requireAdmin();
  if (!session) return { error: "Apenas o organizador pode criar jogos." };

  const parsed = addMatchSchema.safeParse(input);
  if (!parsed.success) return { error: "Dados do jogo inválidos." };

  await db.match.create({
    data: {
      ...parsed.data,
      group: parsed.data.group || null,
      venue: parsed.data.venue || null,
      kickoffAt: new Date(parsed.data.kickoffAt),
      dataSource: "MANUAL",
    },
  });

  revalidateAll();
  return { ok: true };
}

export async function deleteMatchAction(
  matchId: string,
): Promise<AdminActionResult> {
  const session = await requireAdmin();
  if (!session) return { error: "Apenas o organizador pode excluir jogos." };

  const match = await db.match.findUnique({ where: { id: matchId } });
  if (!match) return { error: "Jogo não encontrado." };

  // Cascata remove palpites, snapshot e audit log do jogo.
  await db.match.delete({ where: { id: matchId } });

  revalidateAll();
  return { ok: true };
}

/**
 * Restaura a tabela oficial (SPEC §6): reaplica dados dos 72 jogos da
 * fase de grupos por upsert de ids estáveis. Diferente do protótipo, NÃO
 * apaga resultados lançados nem palpites — só restaura times/horários.
 */
export async function restoreOfficialTableAction(): Promise<AdminActionResult> {
  const session = await requireAdmin();
  if (!session) return { error: "Apenas o organizador pode restaurar." };

  for (const m of buildGroupStageMatches()) {
    await db.match.upsert({
      where: { id: m.id },
      create: {
        id: m.id,
        round: m.round,
        group: m.group,
        homeTeam: m.homeTeam,
        awayTeam: m.awayTeam,
        venue: m.venue,
        kickoffAt: m.kickoffAt,
        dataSource: "MANUAL",
      },
      update: {
        round: m.round,
        group: m.group,
        homeTeam: m.homeTeam,
        awayTeam: m.awayTeam,
        venue: m.venue,
        kickoffAt: m.kickoffAt,
      },
    });
  }

  revalidateAll();
  return { ok: true };
}
