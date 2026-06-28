/**
 * Auto-avanço do chaveamento (Fase 10b). Quando uma fase real termina, as
 * linhas `Match` da fase seguinte (`wc89..wc104`) nascem/recebem os times
 * classificados — sem trabalho manual. Idempotente e seguro como o seed
 * (#6): NUNCA toca placar/status; só preenche os times de jogos ainda
 * `SCHEDULED`. Tudo deriva de `resolveBracket` + `KNOCKOUT_SCHEDULE`.
 */
import {
  BRACKET,
  KNOCKOUT_SCHEDULE,
  resolveBracket,
  type BracketMatchInput,
  type ResolvedSlot,
} from "@/lib/bracket";
import { db } from "@/lib/db";

export interface AdvanceRow {
  id: string;
  homeTeam: string;
  awayTeam: string;
  kickoffAt: Date;
  venue: string;
}

/**
 * Linhas a criar/preencher: todo nó pós-16-avos cujos DOIS lados já estão
 * definidos (vencedores/perdedores conhecidos) e que tem horário na tabela.
 * Puro — sem banco, testável.
 */
export function computeAdvancements(
  resolved: Map<string, ResolvedSlot>,
  schedule: Record<string, { kickoffAt: string; venue: string }> = KNOCKOUT_SCHEDULE,
): AdvanceRow[] {
  const rows: AdvanceRow[] = [];
  for (const node of BRACKET) {
    if (node.round === "R32") continue; // 16-avos já vêm do seed
    const slot = resolved.get(node.id);
    if (!slot || !slot.homeTeam || !slot.awayTeam) continue;
    const sched = schedule[node.id];
    if (!sched) continue;
    rows.push({
      id: node.id,
      homeTeam: slot.homeTeam,
      awayTeam: slot.awayTeam,
      kickoffAt: new Date(sched.kickoffAt),
      venue: sched.venue,
    });
  }
  return rows;
}

export interface AdvanceResult {
  created: number;
  updated: number;
}

/**
 * Roda o auto-avanço contra o banco. Lê os jogos do mata-mata, resolve a
 * árvore e cria/atualiza as fases seguintes. Update só em jogo `SCHEDULED`
 * (correção de resultado a montante reanima o slot enquanto não começou;
 * jogo já LIVE/FINISHED é intocável). Pensado para o cron de 10 min.
 */
export async function advanceBracket(): Promise<AdvanceResult> {
  const matches = await db.match.findMany({
    where: { round: null },
    select: {
      id: true,
      homeTeam: true,
      awayTeam: true,
      homeScore: true,
      awayScore: true,
      status: true,
      advancedSide: true,
    },
  });

  const inputs: BracketMatchInput[] = matches.map((m) => ({
    id: m.id,
    homeTeam: m.homeTeam,
    awayTeam: m.awayTeam,
    homeScore: m.homeScore,
    awayScore: m.awayScore,
    status: m.status,
    advancedSide: m.advancedSide,
  }));

  const resolved = resolveBracket(inputs);
  const rows = computeAdvancements(resolved);
  const existing = new Map(matches.map((m) => [m.id, m]));

  let created = 0;
  let updated = 0;
  for (const row of rows) {
    const cur = existing.get(row.id);
    if (!cur) {
      await db.match.create({
        data: {
          id: row.id,
          homeTeam: row.homeTeam,
          awayTeam: row.awayTeam,
          venue: row.venue,
          kickoffAt: row.kickoffAt,
          dataSource: "MANUAL",
        },
      });
      created++;
      continue;
    }
    // Já existe: só ajusta times se ainda não começou e algo mudou.
    if (
      cur.status === "SCHEDULED" &&
      (cur.homeTeam !== row.homeTeam || cur.awayTeam !== row.awayTeam)
    ) {
      await db.match.update({
        where: { id: row.id },
        data: { homeTeam: row.homeTeam, awayTeam: row.awayTeam },
      });
      updated++;
    }
  }

  return { created, updated };
}
