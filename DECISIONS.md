# Decisões de arquitetura e desvios do SPEC

Registro vivo. Cada entrada: contexto → decisão → consequência.

## Fase 1 — Scaffold (2026-06-11)

### 1. Postgres nativo na EC2 (desvio do SPEC §2)

O SPEC pedia Postgres via Docker no EC2. A EC2 de produção (`ssh samu`) já
roda Postgres 16 **nativo** (fora de container), compartilhado pelos outros
apps do host (plantoes, transportes, giro) — decisão explícita do dono do
projeto. O `docker-compose.yml` do repo ficou apenas como conveniência de
**dev local**. Path de migração futura para RDS permanece o mesmo: trocar
`DATABASE_URL`.

### 2. Deploy via runner self-hosted, não SSH (padrão da casa)

Os projetos irmãos (plantoes, Transportes-samu) já validaram o padrão: o
GitHub Actions runner roda NA EC2 e o deploy é um script local
(`scripts/deploy-production.sh`), sem SSH a partir do GitHub. Mantido o
mesmo padrão. O gate de CI roda em `ubuntu-latest` para não competir com
produção; o job de deploy fica atrás da var `DEPLOY_ENABLED=1`, criada só
na Fase 6 junto com o registro do runner — assim o workflow já nasce no
primeiro commit sem deixar jobs pendurados em fila.

### 3. PM2 em vez de systemd unit dedicada (SPEC §2 pedia escolher)

O host já tem `pm2-ubuntu.service` gerenciando todos os apps Node no boot,
e os deploys da casa usam `pm2 reload` (zero-downtime) + health check.
Criar uma unit systemd só para o bolão duplicaria o mecanismo de
supervisão. Porta **3011** (3001–3010 já ocupadas no host).

### 4. Tailwind v4 CSS-first em vez de tailwind.config (SPEC §1)

O SPEC pedia `tailwind.config` com os tokens do handoff. O scaffold atual
(Next 16 + Tailwind v4) usa configuração CSS-first: os tokens vivem em
`@theme` no `src/app/globals.css` — mesma fonte de verdade, sintaxe atual.
Tokens extraídos de `design-handoff/bolao-copa-v2.jsx` (direção **"ÁLBUM
26"**, a mais recente do handoff): paleta noite/campo/dourado, raridades de
badge, gradientes de foil holográfico, fontes Archivo + Chakra Petch
(números tabulares estilo placar).

### 5. Prisma 7 com driver adapter

Prisma 7 gera o client em `src/generated/prisma` (gitignored; regenerado no
`postinstall`) e exige driver adapter — usamos `@prisma/adapter-pg`. Config
de CLI/seed em `prisma.config.ts` (convenção do Prisma 7; o `.env` não é
mais carregado automaticamente, daí o `import "dotenv/config"`).

### 6. Ids estáveis no seed (`wc01..wc72`)

O seed faz upsert por id determinístico: rodar N vezes não duplica jogos e
nunca sobrescreve resultado/status já lançados (o `update` só toca dados de
tabela). Badges seguem o mesmo padrão com slugs (`mao-de-ouro`, ...).

## Fase 2 — Auth (2026-06-11)

### 8. argon2id em vez de bcrypt (SPEC §1 permitia ambos)

`argon2` (argon2id, defaults OWASP) com binários pré-compilados para
darwin-arm64 e linux-x64 — KDF mais moderno e sem o limite de 72 bytes do
bcrypt. Login com email inexistente verifica um hash descartável
(`DUMMY_HASH`) para igualar o tempo de resposta e evitar enumeração.

### 9. proxy.ts em vez de middleware.ts (Next 16 renomeou)

O Next 16 deprecia `middleware.ts` em favor de `proxy.ts`, e a doc
recomenda usá-lo só como camada otimista. Seguido à risca: o proxy faz
redirects pelo JWT (sem Prisma, edge-safe via `auth.config.ts`), e a
autorização real acontece perto dos dados — `auth()` no layout do grupo
`(app)` e nas server actions; `/admin` revalida a role na própria página.

### 10. Sessão JWT pura, sem adapter de banco

Com Credentials provider + JWT (SPEC §1) o adapter Prisma do Auth.js é
desnecessário — nenhuma tabela de sessão. `id` e `role` viajam no token
(callbacks `jwt`/`session`, tipos estendidos em `src/types/next-auth.d.ts`).
Consequência conhecida: mudança de role só vale no próximo login.

### 11. Reset de senha: hash no banco, uso único, resposta uniforme

O banco guarda só o sha256 do token (vazamento de banco não vaza link);
expiração de 1h; `usedAt` marca uso único e o reset invalida todos os
links pendentes do usuário. "Esqueci minha senha" responde a mesma
mensagem com ou sem conta. Sem SMTP_HOST, o email cai no console (dev).

### 12. Primeiro admin via script, não via seed

Sem senha de admin hardcoded no repo: o organizador se cadastra normalmente
e roda `pnpm tsx scripts/make-admin.ts <email>` no servidor (uma vez).

### 7. Datas sempre UTC no banco

`WC_SEED` mantém os horários de Brasília do protótipo (legibilidade), e
`buildGroupStageMatches()` converte para UTC na construção do `Date`.
Exibição no fuso do usuário fica na camada de UI (Fase 3+).
