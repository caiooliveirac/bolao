<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Guia para agentes

Bolão gamificado da Copa 2026, **em produção** em https://bolao.mnrs.com.br.
Leia esta página inteira antes de qualquer tarefa; ela substitui a exploração
livre do codebase.

## Ordem de leitura por tipo de tarefa

1. **Qualquer tarefa:** este arquivo.
2. **Nova fase de gamificação:** `PLANO-GAMIFICACAO.md` — apenas a fase pedida
   e a seção "Convenções inegociáveis". O plano lista os arquivos de cada fase;
   não re-explore o repo inteiro.
3. **Mudança em regra de negócio/pontuação:** `SPEC.md` §4 (pontuação canônica)
   e as decisões citadas nos comentários do código (`DECISIONS.md #N`).
4. **Mudança de arquitetura/schema:** `DECISIONS.md` completo — se a sua
   mudança contradiz uma decisão registrada, pare e pergunte.
5. **Deploy/ops:** `deploy/README.md`.

## Invariantes (violação = bug, não estilo)

- **Pontos nunca são persistidos.** Tudo deriva on-the-fly de
  `Prediction + Match + MatchDifficultySnapshot` (DECISIONS.md #13, #21).
  Corrigir um resultado recalcula tudo sozinho — mecânica nova de pontos
  precisa manter essa propriedade.
- **Travamento é server-side.** `isMatchLocked` com relógio do servidor,
  revalidado dentro de toda server action; o client só desenha (#14).
- **Palpites alheios nunca saem do servidor antes do kickoff** — a query
  filtra, não o client (#15).
- **Badges nunca são revogadas**; celebração única via `notifiedAt` (#21).
- **Tudo é filtrado por grupo** (`User.groupId`); o Consenso virtual e
  apostas de torneio têm regras próprias de exclusão (#32, #36).
- **Datas em UTC no banco**; fuso só na UI (#7).

## Fluxo de trabalho

```bash
pnpm lint && pnpm typecheck && pnpm test   # gate local = gate do CI
```

- Commits: um por fase/feature, mensagem em pt-BR descrevendo o entregável.
  Atualizar `DECISIONS.md` (decisão nova = próximo número) e o status em
  `PLANO-GAMIFICACAO.md` **no mesmo commit** do código.
- Schema: migration via `pnpm db:migrate` (Prisma 7, driver adapter pg);
  seed é upsert idempotente por ids estáveis (`wc01..wc72`) — nunca pode
  sobrescrever resultados lançados (#6).
- Testes de domínio vivem ao lado do módulo (`src/lib/*.test.ts`, Vitest).
  Lógica de pontos/ranking nova sem teste não passa em revisão.

## Produção — cuidado

- **`git push origin main` faz deploy em produção** (gate verde → runner
  self-hosted na EC2 roda migrate + seed + build + pm2 reload). Não há
  ambiente de staging.
- Migrations devem ser aditivas/retrocompatíveis: o `pm2 reload` é
  zero-downtime, a versão antiga roda por instantes sobre o schema novo.
- Cron de produção: 3 timers systemd (`deploy/systemd/`) chamam
  `/api/cron/*` com `CRON_SECRET` — lock de jogos (10 min), lembrete diário
  (12:00 UTC), sync de dificuldade Elo. Rota cron nova exige timer novo
  instalado na EC2 (passo manual, documente em `deploy/README.md`).
- Feature flags por env: validadas em `src/env.ts`; produção usa
  `.env.production` na EC2 (ex.: `DIFFICULTY_ELO_ENABLED=1`).
