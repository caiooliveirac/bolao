import type { Metadata } from "next";

import { auth } from "@/auth";
import { BracketBoard } from "@/components/chaveamento/bracket-board";
import type { BracketMatchInput } from "@/lib/bracket";
import { SEEDED_KNOCKOUT_IDS } from "@/lib/bracket";
import { db } from "@/lib/db";
import { liveStatusLabel } from "@/lib/livescore/labels";

export const metadata: Metadata = { title: "Chaveamento — Bolão da Copa 2026" };

export default async function ChaveamentoPage() {
  const session = await auth();
  const userId = session!.user.id;

  // Jogos do mata-mata (16-avos já semeados; fases seguintes existem só
  // depois do auto-avanço). O resto da árvore é projetado por resolveBracket.
  const [matches, championBet] = await Promise.all([
    db.match.findMany({
      where: { round: null },
      select: {
        id: true,
        homeTeam: true,
        awayTeam: true,
        homeScore: true,
        awayScore: true,
        status: true,
        liveClock: true,
        liveStatus: true,
      },
    }),
    db.tournamentBet.findFirst({
      where: { userId, type: "CHAMPION" },
      select: { value: true },
    }),
  ]);

  const inputs: BracketMatchInput[] = matches.map((m) => ({
    id: m.id,
    homeTeam: m.homeTeam,
    awayTeam: m.awayTeam,
    homeScore: m.homeScore,
    awayScore: m.awayScore,
    status: m.status,
  }));

  // Relógio "ao vivo" por jogo (só os LIVE), repassado pro client desenhar.
  const liveById: Record<string, string | null> = {};
  for (const m of matches) {
    if (m.status === "LIVE") {
      liveById[m.id] = liveStatusLabel(m.liveStatus, m.liveClock);
    }
  }

  const seeded = matches.length > 0 && SEEDED_KNOCKOUT_IDS.some((id) =>
    matches.some((m) => m.id === id),
  );

  return (
    <main>
      <h1 className="font-display mb-1 text-lg font-bold tracking-wide text-light uppercase">
        Chaveamento
      </h1>
      {seeded ? (
        <BracketBoard
          inputs={inputs}
          champion={championBet?.value ?? null}
          liveById={liveById}
        />
      ) : (
        <p className="mt-4 text-[13px] text-dim">
          A chave do mata-mata aparece aqui assim que os confrontos forem
          definidos.
        </p>
      )}
    </main>
  );
}
