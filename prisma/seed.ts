/**
 * Seed idempotente: 72 jogos da fase de grupos (ids estáveis wc01..wc72),
 * 16 das oitavas/mata-mata (wc73..wc88) e o catálogo de badges. Rode com
 * `pnpm db:seed`. Nunca sobrescreve resultado/status já lançado (#6).
 */
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { buildGroupStageMatches, buildRoundOf32Matches } from "../src/lib/wc2026";
import { PrismaClient } from "../src/generated/prisma/client";
import type { BadgeRarity } from "../src/generated/prisma/client";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const BADGES: Array<{
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: BadgeRarity;
}> = [
  {
    id: "mao-de-ouro",
    name: "Mão de Ouro",
    description: "Acertou um placar exato",
    icon: "🥇",
    rarity: "COMUM",
  },
  {
    id: "em-chamas",
    name: "Em Chamas",
    description: "3+ jogos pontuando em sequência",
    icon: "🔥",
    rarity: "COMUM",
  },
  {
    id: "consistente",
    name: "Consistente",
    description: "80%+ de vencedores certos",
    icon: "📈",
    rarity: "RARA",
  },
  {
    id: "artilheiro",
    name: "Artilheiro",
    description: "5+ placares exatos",
    icon: "🎯",
    rarity: "EPICA",
  },
  {
    id: "cacador-de-zebras",
    name: "Caçador de Zebras",
    description: "2+ bônus de zebra de +3 ou mais",
    icon: "🦓",
    rarity: "EPICA",
  },
  {
    id: "na-contramao",
    name: "Na Contramão",
    description: "Acertou o resultado quando a maioria errou",
    icon: "🧭",
    rarity: "RARA",
  },
  {
    id: "campeao-da-rodada",
    name: "Campeão da Rodada",
    description: "Fechou uma rodada inteira em 1º lugar",
    icon: "🏅",
    rarity: "EPICA",
  },
  {
    id: "duelista",
    name: "Duelista",
    description: "Venceu 3 duelos de rodada seguidos",
    icon: "🤺",
    rarity: "EPICA",
  },
  {
    id: "oraculo",
    name: "Oráculo",
    description: "Cravou um placar que tinha menos de 5% de chance",
    icon: "🔮",
    rarity: "LENDARIA",
  },
];

async function main() {
  const matches = [...buildGroupStageMatches(), ...buildRoundOf32Matches()];

  for (const m of matches) {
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
      // Atualiza apenas dados de tabela; nunca sobrescreve resultado/status.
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

  for (const b of BADGES) {
    await db.badge.upsert({
      where: { id: b.id },
      create: b,
      update: { name: b.name, description: b.description, icon: b.icon, rarity: b.rarity },
    });
  }

  const total = await db.match.count();
  console.log(`Seed concluído: ${matches.length} jogos processados, ${total} no banco; ${BADGES.length} badges.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
