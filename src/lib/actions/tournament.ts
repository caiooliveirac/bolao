"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { db } from "@/lib/db";
import { betWindowBoundaries, isTournamentLocked } from "@/lib/tournament-bets";

/**
 * Apostas de longo prazo (Fase 5 + decisão #40). Editáveis até o último
 * kickoff da fase de grupos, com multiplicador de antecedência derivado
 * do updatedAt da aposta — validação inteira no servidor.
 */

const BET_TYPES = ["CHAMPION", "TOP_SCORER", "BEST_DEFENSE"] as const;
const RESULT_TYPES = [
  "CHAMPION",
  "RUNNER_UP",
  "TOP_SCORER",
  "BEST_DEFENSE",
] as const;

/** Form do usuário: selects CHAMPION/BEST_DEFENSE + texto TOP_SCORER. */
export async function saveTournamentBetsAction(
  formData: FormData,
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;
  const userId = session.user.id;

  const matches = await db.match.findMany({
    select: { round: true, kickoffAt: true, homeTeam: true, awayTeam: true },
  });
  if (isTournamentLocked(betWindowBoundaries(matches).lockAt)) return;

  const teams = new Set(matches.flatMap((m) => [m.homeTeam, m.awayTeam]));
  const existing = new Map(
    (await db.tournamentBet.findMany({ where: { userId } })).map((b) => [
      b.type as (typeof BET_TYPES)[number],
      b.value,
    ]),
  );

  for (const type of BET_TYPES) {
    const raw = formData.get(type.toLowerCase());
    if (typeof raw !== "string") continue;
    const value = raw.trim().slice(0, 60);

    if (value === "") {
      await db.tournamentBet.deleteMany({ where: { userId, type } });
      continue;
    }
    // Times vêm de select — valor fora da tabela é client adulterado.
    if (type !== "TOP_SCORER" && !teams.has(value)) continue;
    // Salvar sem mudar nada não toca updatedAt (não rebaixa o multiplicador).
    if (existing.get(type) === value) continue;

    await db.tournamentBet.upsert({
      where: { userId_type: { userId, type } },
      create: { userId, type, value },
      update: { value },
    });
  }

  revalidatePath("/meu-jogo");
  revalidatePath("/ranking");
}

/** Form do admin: resultados oficiais (campo vazio remove o resultado). */
export async function saveTournamentResultsAction(
  formData: FormData,
): Promise<void> {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return;

  for (const type of RESULT_TYPES) {
    const raw = formData.get(type.toLowerCase());
    if (typeof raw !== "string") continue;
    const value = raw.trim().slice(0, 60);

    if (value === "") {
      await db.tournamentResult.deleteMany({ where: { type } });
    } else {
      await db.tournamentResult.upsert({
        where: { type },
        create: { type, value },
        update: { value, decidedAt: new Date() },
      });
    }
  }

  revalidatePath("/admin");
  revalidatePath("/ranking");
  revalidatePath("/meu-jogo");
}
