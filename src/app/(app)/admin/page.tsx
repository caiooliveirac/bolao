import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import {
  DifficultyForm,
  type AdminDifficultyView,
} from "@/components/admin/difficulty-form";
import { ManageGroups } from "@/components/admin/manage-groups";
import { ManageMatches } from "@/components/admin/manage-matches";
import { ResultForm, type AdminMatchView } from "@/components/admin/result-form";
import { saveTournamentResultsAction } from "@/lib/actions/tournament";
import { db } from "@/lib/db";
import { flag } from "@/lib/wc2026";

export const metadata: Metadata = { title: "Admin — Bolão da Copa 2026" };

export default async function AdminPage() {
  // O proxy já barra, mas a autorização de verdade é aqui, perto dos dados.
  const session = await auth();
  if (session?.user?.role !== "ADMIN") redirect("/jogos");

  const now = new Date();
  const [allUsers, groups, matchesTotal, started, allMatches, auditLog] =
    await Promise.all([
      db.user.findMany({
        select: { id: true, name: true, email: true, groupId: true },
        orderBy: { name: "asc" },
      }),
      db.group.findMany({ orderBy: { createdAt: "asc" } }),
      db.match.count(),
      db.match.findMany({
        where: { kickoffAt: { lte: now } },
        orderBy: { kickoffAt: "desc" },
        include: { _count: { select: { predictions: true } } },
      }),
      db.match.findMany({
        orderBy: { kickoffAt: "asc" },
        include: { difficulty: true },
      }),
      db.difficultyAuditLog.findMany({
        orderBy: { changedAt: "desc" },
        take: 20,
        include: {
          author: { select: { name: true } },
          match: { select: { homeTeam: true, awayTeam: true } },
        },
      }),
    ]);

  const usersTotal = allUsers.length;
  const pendentes = started.filter((m) => m.status !== "FINISHED").length;

  const tResults = await db.tournamentResult.findMany();
  const resultByType = new Map(tResults.map((r) => [r.type, r.value]));
  const teams = [
    ...new Set(allMatches.flatMap((m) => [m.homeTeam, m.awayTeam])),
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));

  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const difficultyViews: AdminDifficultyView[] = allMatches.map((m) => ({
    matchId: m.id,
    label: `${flag(m.homeTeam)} ${m.homeTeam} × ${m.awayTeam} ${flag(m.awayTeam)}`,
    round: m.round,
    group: m.group,
    locked: m.difficulty?.lockedAt != null || m.kickoffAt <= now,
    currentLabel: m.difficulty?.notes ?? null,
    currentSource: m.difficulty?.source ?? null,
    currentProbs: m.difficulty
      ? `${pct(m.difficulty.homeWinProbability)} / ${pct(m.difficulty.drawProbability)} / ${pct(m.difficulty.awayWinProbability)}`
      : null,
  }));

  const views: AdminMatchView[] = started.map((m) => ({
    id: m.id,
    label: `${flag(m.homeTeam)} ${m.homeTeam} × ${m.awayTeam} ${flag(m.awayTeam)}`,
    kickoffISO: m.kickoffAt.toISOString(),
    status: m.status,
    homeScore: m.homeScore,
    awayScore: m.awayScore,
    regulationHomeScore: m.regulationHomeScore,
    regulationAwayScore: m.regulationAwayScore,
    predictionsCount: m._count.predictions,
  }));

  return (
    <main className="space-y-5">
      <h1 className="font-display text-lg font-bold tracking-wide text-gold uppercase">
        Painel do organizador
      </h1>

      <div className="grid grid-cols-3 gap-3">
        {[
          [usersTotal, "Participantes"],
          [matchesTotal, "Jogos na tabela"],
          [pendentes, "Resultados pendentes"],
        ].map(([value, label]) => (
          <div
            key={label}
            className="rounded-2xl border border-line bg-pitch p-4 text-center"
          >
            <p className="font-num tabular text-3xl font-bold text-light">
              {value}
            </p>
            <p className="text-[11px] tracking-wide text-dim uppercase">
              {label}
            </p>
          </div>
        ))}
      </div>

      <section>
        <h2 className="font-display mb-3 text-sm font-bold tracking-wide text-light uppercase">
          Ecossistemas
        </h2>
        <p className="mb-3 text-[12px] text-dim">
          Crie grupos e arraste os participantes. Cada grupo vê só o próprio
          ranking.
        </p>
        <ManageGroups initialGroups={groups} initialUsers={allUsers} />
      </section>

      <section>
        <h2 className="font-display mb-3 text-sm font-bold tracking-wide text-light uppercase">
          Lançar resultados
        </h2>
        {views.length === 0 ? (
          <p className="text-[13px] text-dim">
            Nenhum jogo começou ainda — resultados só podem ser lançados após
            o kickoff.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {views.map((m) => (
              <ResultForm key={m.id} match={m} />
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-display mb-3 text-sm font-bold tracking-wide text-light uppercase">
          🔮 Resultados do torneio
        </h2>
        <p className="mb-3 text-[12px] text-dim">
          Definem os pontos das apostas de longo prazo — corrigir aqui
          recalcula o ranking sozinho. Campo vazio remove o resultado.
        </p>
        <form
          action={saveTournamentResultsAction}
          className="grid grid-cols-1 gap-2 text-[12.5px] sm:grid-cols-2"
        >
          {(
            [
              ["champion", "🏆 Campeão", "CHAMPION"],
              ["runner_up", "🥈 Vice", "RUNNER_UP"],
              ["best_defense", "🛡️ Melhor defesa", "BEST_DEFENSE"],
            ] as const
          ).map(([name, label, type]) => (
            <label key={name} className="block">
              <span className="text-[10.5px] tracking-wider text-dim uppercase">
                {label}
              </span>
              <select
                name={name}
                defaultValue={resultByType.get(type) ?? ""}
                className="mt-1 min-h-9 w-full rounded-xl border border-line bg-night px-2.5 text-light"
              >
                <option value="">— sem resultado</option>
                {teams.map((t) => (
                  <option key={t} value={t}>
                    {flag(t)} {t}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label className="block">
            <span className="text-[10.5px] tracking-wider text-dim uppercase">
              ⚽ Artilheiro
            </span>
            <input
              name="top_scorer"
              defaultValue={resultByType.get("TOP_SCORER") ?? ""}
              placeholder="nome do artilheiro"
              maxLength={60}
              className="mt-1 min-h-9 w-full rounded-xl border border-line bg-night px-2.5 text-light placeholder:text-dim"
            />
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="min-h-9 rounded-xl bg-gold px-4 text-[12px] font-semibold text-night hover:opacity-90"
            >
              Salvar resultados
            </button>
          </div>
        </form>
      </section>

      <section>
        <h2 className="font-display mb-3 text-sm font-bold tracking-wide text-light uppercase">
          Gerenciar jogos
        </h2>
        <ManageMatches />
      </section>

      <section>
        <h2 className="font-display mb-3 text-sm font-bold tracking-wide text-light uppercase">
          Dificuldade dos jogos
        </h2>
        <p className="mb-3 text-[12px] text-dim">
          Presets do provider manual. Após o kickoff o snapshot trava;
          alterações passam a exigir justificativa e ficam no audit log.
        </p>
        {[1, 2, 3].map((round) => (
          <details key={round} className="mb-2" open={round === 1}>
            <summary className="font-display cursor-pointer py-2 text-xs font-bold tracking-wide text-gold uppercase">
              {round}ª rodada
            </summary>
            <ul className="space-y-2">
              {difficultyViews
                .filter((v) => v.round === round)
                .map((v) => (
                  <DifficultyForm key={v.matchId} view={v} />
                ))}
            </ul>
          </details>
        ))}
      </section>

      <section>
        <h2 className="font-display mb-3 text-sm font-bold tracking-wide text-light uppercase">
          Audit log de dificuldade
        </h2>
        {auditLog.length === 0 ? (
          <p className="text-[13px] text-dim">
            Nenhuma alteração pós-kickoff registrada.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {auditLog.map((entry) => (
              <li
                key={entry.id}
                className="rounded-lg border border-line bg-pitch px-3 py-2 text-[12px] text-dim"
              >
                <span className="text-light">
                  {entry.match.homeTeam} × {entry.match.awayTeam}
                </span>{" "}
                · {entry.author.name} ·{" "}
                {entry.changedAt.toLocaleString("pt-BR", {
                  timeZone: "America/Sao_Paulo",
                })}
                {entry.reason && (
                  <span className="block text-light/80">
                    “{entry.reason}”
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
