# Bolão da Copa 2026

Bolão gamificado da Copa do Mundo 2026 para uso corporativo. Palpites com
travamento no kickoff, pontuação com bônus de zebra, ranking por grupos, elos
por percentil, badges, dobra ×2, duelos, prêmios de rodada, apostas de torneio
e ranking ao vivo. Produto inteiro em pt-BR — vocabulário de "dificuldade do
palpite", nunca de casa de apostas.

## Mapa de documentação

| Documento | O que contém | Quando ler |
|---|---|---|
| [AGENTS.md](AGENTS.md) | Guia de entrada para agentes: invariantes, fluxo de trabalho | Sempre, primeiro |
| [SPEC.md](SPEC.md) | Especificação original do produto (pontuação canônica §4) | Ao tocar regras de negócio |
| [DECISIONS.md](DECISIONS.md) | Registro vivo de decisões numeradas (#1–#37), citadas no código | Antes de mudar arquitetura |
| [PLANO-GAMIFICACAO.md](PLANO-GAMIFICACAO.md) | Roadmap faseado da gamificação 3.0 + status (falta Fase 9) | Ao implementar fase nova |
| [deploy/README.md](deploy/README.md) | Operação de produção: EC2, nginx, PM2, timers, rollback | Para deploy/ops |

- **Protótipo de referência:** `reference/bolao-copa.jsx` (somente consulta)
- **Design handoff (direção "ÁLBUM 26"):** `design-handoff/` (somente consulta)
- **Produção:** https://bolao.mnrs.com.br (EC2 + nginx + PM2, deploy via
  GitHub Actions com runner self-hosted — **push em `main` = deploy**)

## Stack

Next.js 16 (App Router, TS, Server Actions) · PostgreSQL + Prisma 7 ·
Auth.js v5 (Fase 2) · Zod + t3-env · Tailwind v4 (tokens do handoff) · Vitest

## Dev local

Pré-requisitos: Node 24+, pnpm 11 (DECISIONS.md #16), Postgres 16+ (nativo ou
`docker compose up -d db`).

```bash
cp .env.example .env          # ajuste DATABASE_URL
pnpm install                  # gera o client Prisma no postinstall
pnpm db:migrate               # aplica migrations (cria o banco se preciso)
pnpm db:seed                  # 72 jogos da fase de grupos + badges
pnpm dev                      # http://localhost:3000
```

Qualidade: `pnpm lint` · `pnpm typecheck` · `pnpm test`

Primeiro admin: cadastre-se normalmente em `/cadastro` e rode
`pnpm tsx scripts/make-admin.ts seu@email.com`.

## Estrutura

```
prisma/            schema, migrations e seed (72 jogos, ids wc01..wc72)
src/app/           rotas (App Router) — api/health usado pelo deploy,
                   api/cron/* chamados pelos timers systemd
src/lib/           domínio puro + testes: scoring, ranking, gamification,
                   bonuses, awards, duels, consensus, tournament-bets, tiers
src/lib/actions/   server actions (toda validação de lock/grupo é aqui)
src/components/    UI por área (jogos, ranking, meu-jogo, admin, tutorial)
src/env.ts         validação Zod das variáveis de ambiente
scripts/           deploy-production.sh (roda no runner self-hosted da EC2)
deploy/            nginx, systemd timers e instruções de operação
reference/         protótipo funcional original (somente consulta)
design-handoff/    handoff do Claude Design (somente consulta)
```

## CI/CD

`push`/PR em `main` roda o gate (lint, typecheck, test, build) em runner do
GitHub. Push em `main` com gate verde dispara o deploy no runner self-hosted
da EC2 — habilitado pela var de repositório `DEPLOY_ENABLED=1` (Fase 6).
O fluxo de trabalho é o mesmo dos projetos irmãos (plantoes,
Transportes-samu): o runner é a própria máquina de produção e executa
`scripts/deploy-production.sh` (pull → install condicional → migrate →
seed → aplicar artefato de build → pm2 reload → health check). O
`next build` roda no runner do GitHub, que publica o `.next` como
artefato; a EC2 só o baixa e faz a troca atômica — o build local no host
(pico ~2GB de heap, causa de OOM na máquina compartilhada) ficou apenas
como fallback de emergência.

## Estado do projeto

Fases 1–5 do SPEC entregues (scaffold, auth, core do jogo, dificuldade,
gamificação) e em produção desde a Fase 4. Pós-lançamento entregue:
ecossistemas de grupos, gamificação 2.0 (elos por percentil, badges sociais,
lembrete diário) e gamificação 3.0 Fases 1–8 (dobra, prêmios, duelos,
rival/reações, apostas de torneio, escudo/missões, early bird/consenso,
ranking ao vivo) — status detalhado em
[PLANO-GAMIFICACAO.md](PLANO-GAMIFICACAO.md).

Pendências conhecidas:

- **Fase 9 do plano** — mata-mata interno (implementar perto da fase final
  da Copa).
- **Email em produção** — funciona via Gmail SMTP (senha de app, SMTP_* no
  `.env.production`); migrar para SES se o volume crescer.

Verificado em produção em 2026-06-11: os 3 timers systemd ativos e
`DIFFICULTY_ELO_ENABLED=1` no `.env.production`
(ver [deploy/README.md](deploy/README.md)).
