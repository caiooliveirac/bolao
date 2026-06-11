# Bolão da Copa 2026

Bolão gamificado da Copa do Mundo 2026 para uso corporativo. Palpites com
travamento no kickoff, pontuação com bônus de zebra, ranking, níveis e badges.
Produto inteiro em pt-BR — vocabulário de "dificuldade do palpite", nunca de
casa de apostas.

- **Spec completo:** [SPEC.md](SPEC.md) · **Decisões:** [DECISIONS.md](DECISIONS.md)
- **Protótipo de referência:** `reference/bolao-copa.jsx`
- **Design handoff (direção "ÁLBUM 26"):** `design-handoff/`
- **Produção:** https://bolao.mnrs.com.br (EC2 + nginx + PM2, deploy via
  GitHub Actions com runner self-hosted)

## Stack

Next.js 16 (App Router, TS, Server Actions) · PostgreSQL + Prisma 7 ·
Auth.js v5 (Fase 2) · Zod + t3-env · Tailwind v4 (tokens do handoff) · Vitest

## Dev local

Pré-requisitos: Node 24+, pnpm 10+, Postgres 16+ (nativo ou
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
src/app/           rotas (App Router) — api/health usado pelo deploy
src/lib/           domínio: wc2026.ts (tabela oficial), db.ts (Prisma)
src/env.ts         validação Zod das variáveis de ambiente
scripts/           deploy-production.sh (roda no runner self-hosted da EC2)
deploy/            (Fase 6) nginx, certbot, instruções de operação
reference/         protótipo funcional original (somente consulta)
design-handoff/    handoff do Claude Design (somente consulta)
```

## CI/CD

`push`/PR em `main` roda o gate (lint, typecheck, test, build) em runner do
GitHub. Push em `main` com gate verde dispara o deploy no runner self-hosted
da EC2 — habilitado pela var de repositório `DEPLOY_ENABLED=1` (Fase 6).
O fluxo de trabalho é o mesmo dos projetos irmãos (plantoes,
Transportes-samu): o runner é a própria máquina de produção e executa
`scripts/deploy-production.sh` (pull → install → migrate → seed → build →
pm2 reload → health check).

## Fases

1. ✅ Scaffold (repo, schema, migrations, seed, CI)
2. ✅ Auth completa (cadastro, login, reset por email, roles)
3. ✅ Core do jogo (palpites com lock server-side, pontuação canônica, ranking)
4. ✅ Camada de dificuldade (providers plugáveis, snapshot, bônus de zebra)
5. ✅ Gamificação + polish de UI (badges, níveis, streaks, telas do handoff)
6. 🔶 Deploy (no ar desde a Fase 4; falta OPS.md completo e SMTP/SES)
