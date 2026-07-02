# BOLÃO DA COPA 2026 — SPEC DE SCAFFOLD PARA CLAUDE CODE

Você vai criar a versão de produção de um bolão gamificado da Copa do Mundo 2026 para uso corporativo. Já existe um protótipo funcional em React (arquivo único, `bolao-copa.jsx`, anexado ao repositório em `/reference`) e um handoff de design do Claude Design (em `/design-handoff`). Sua missão nesta fase é o SCAFFOLD ESTRUTURAL: arquitetura, modelos, auth, camada de dificuldade e pipeline de deploy — com a UI do handoff aplicada às telas principais.

Trabalhe em fases (definidas no fim). Ao final de cada fase, pare e me mostre o que foi feito antes de seguir.

---

## 1. Stack obrigatória

- **Next.js 15+ (App Router, TypeScript, Server Actions)** — frontend e backend no mesmo deploy
- **PostgreSQL + Prisma** (banco local no EC2 via Docker, com path claro de migração futura para RDS)
- **Auth.js (NextAuth v5)** com Credentials provider: email + senha (bcrypt/argon2), sessões em JWT
- **Fluxo "esqueci minha senha"**: token de uso único com expiração de 1h, tabela `PasswordResetToken`, envio por email via **Nodemailer + SMTP configurável por env** (produção apontará para Amazon SES; em dev, usar Mailhog ou log no console)
- **Zod** para validação de toda entrada (forms, API, env vars via `@t3-oss/env-nextjs` ou equivalente)
- **Tailwind** com os design tokens extraídos do handoff do Claude Design (criar `tailwind.config` a partir deles, não inventar)
- Testes: **Vitest** para a lógica de pontuação e dificuldade (essas duas áreas exigem cobertura alta; o resto pode esperar)

## 2. Infra de produção (EC2 + nginx)

Antes de gerar configs, ME PERGUNTE ou inspecione (se estiver rodando no servidor): distro/versão, Node instalado, sites nginx existentes, se já há Postgres ou Docker, e como o SSL é gerenciado hoje.

Gerar em `/deploy`:
- `nginx/bolao.conf`: reverse proxy para o Next.js (porta 3000), HTTP→HTTPS, headers de segurança (HSTS, X-Frame-Options), gzip, cache de assets estáticos
- **Domínio**: configurar `bolao.mnrs.com.br` como canônico. O domínio com acento `bolão.mnrs.com.br` vira punycode no DNS — criar server block adicional que redireciona o punycode para o canônico. Documentar o registro DNS necessário
- Certbot (Let's Encrypt) com instruções de emissão para ambos os hosts
- `systemd/bolao.service` (ou PM2 ecosystem file — escolha um e justifique) com restart automático
- `docker-compose.yml` apenas para o Postgres (app roda nativo via systemd)
- Script `deploy.sh`: pull, install, prisma migrate deploy, build, restart
- `.env.example` completo e comentado. NUNCA commitar `.env`

## 3. Modelo de dados (Prisma)

```
User            id, name, email (unique), passwordHash, role (USER|ADMIN), createdAt
PasswordResetToken  id, userId, tokenHash, expiresAt, usedAt?
Match           id, group?, round?, homeTeam, awayTeam, venue?, kickoffAt,
                status (SCHEDULED|LIVE|FINISHED), homeScore?, awayScore?,
                dataSource (manual|football-data|api-football)
Prediction      id, userId, matchId, homeGoals, awayGoals, createdAt, updatedAt
                @@unique([userId, matchId])
MatchDifficultySnapshot  id, matchId (unique), homeWinProbability, drawProbability,
                awayWinProbability, source (manual|elo|fifa-ranking|external-prediction),
                confidence (low|medium|high), lockedAt?, generatedAt, notes?
DifficultyAuditLog  id, matchId, changedBy, changedAt, previousSnapshot (Json),
                newSnapshot (Json), reason?
TeamRating      id, teamName (unique), elo?, fifaRank?, updatedAt   // para o provider 2
Badge / UserBadge   conquistas desbloqueadas com unlockedAt (para notificar uma única vez)
```

Seed: criar `prisma/seed.ts` importando os 72 jogos da fase de grupos do protótipo `/reference/bolao-copa.jsx` (constante `WC_SEED` — grupos, sedes, horários em UTC-3 convertidos para UTC no banco).

## 4. Pontuação — MODELO CANÔNICO (implementar exatamente assim)

Modelo aditivo, calculado sempre on-the-fly a partir de Prediction + Match + Snapshot (nunca armazenar pontos derivados; ranking é uma query/materialização recalculável):

```
+5  acertou o resultado 1X2 (vitória mandante / empate / vitória visitante)
+2  adicional: acertou o saldo de gols
+3  adicional: acertou o placar exato        → base máxima 10
+max(0, 2 − dist) proximidade, onde dist = |ph−mh| + |pa−ma|, APENAS se não exato
+getRarityBonus(prob) bônus de zebra, APENAS se acertou o 1X2,
    onde prob = probabilidade (do snapshot travado) do resultado que ocorreu
```

```ts
function getRarityBonus(p: number) {
  if (p >= 0.5) return 0;
  if (p >= 0.35) return 1;
  if (p >= 0.25) return 2;
  if (p >= 0.15) return 3;
  if (p >= 0.08) return 4;
  return 5;
}
```

Sem snapshot disponível → bônus de zebra = 0 (nunca bloquear pontuação por falta de dificuldade). Escrever testes de tabela cobrindo: exato, vencedor+saldo, só vencedor, erro total com proximidade, zebra acertada, zebra errada, jogo sem snapshot.

No mata-mata, a pontuação do bolão usa o placar ao fim do tempo regulamentar (+ acréscimos). Prorrogação e disputa por pênaltis definem apenas quem avança no chaveamento.

## 5. Camada de dificuldade — providers plugáveis

Implementar como interface única em `src/lib/difficulty/`:

```ts
interface DifficultyProvider {
  source: DifficultySource;
  getProbabilities(match: Match): Promise<ThreeWayProbability | null>;
}
```

**Provider 1 — Manual (MVP, obrigatório):** no admin, select por jogo com 7 presets (equilibrado; mandante/visitante favorito leve/forte/absurdo) mapeando para as probabilidades do spec original (0.36/0.28/0.36 até 0.78/0.14/0.08). Funciona 100% offline.

**Provider 2 — Elo/FIFA (estrutura pronta, desligado por flag):** usa `TeamRating`; `expectedScore = 1/(1+10^((eloB−eloA)/600))`, empate fixo 0.26, normalizar. Incluir CRUD de ratings no admin.

**Provider 3 — Externo (interface + adapter vazio):** contrato `ExternalPredictionResponse`; implementação stub que lê de env `EXTERNAL_PREDICTION_URL`. Qualquer falha → retorna null.

**Cadeia de fallback (implementar literalmente):** snapshot salvo → manual/admin → externo (se configurado) → manual → preset "equilibrado". A aplicação NUNCA quebra por falha de provider.

**Travamento:** no kickoff, congelar tudo. Estratégia dupla:
1. *Lazy lock:* qualquer leitura de dificuldade após `kickoffAt` sem `lockedAt` persiste o snapshot com `lockedAt = kickoffAt`
2. *Cron de segurança:* rota `/api/cron/lock-matches` protegida por `CRON_SECRET`, chamada por systemd timer a cada 10min, trava jogos iniciados e palpites

Alteração de dificuldade pós-kickoff: permitida só para ADMIN, exige campo `reason`, grava `DifficultyAuditLog` e recalcula ranking.

**Segurança de API keys:** chaves de providers externos só existem no servidor (env). O cliente consome exclusivamente dados já persistidos. Nenhum fetch externo no browser.

## 6. Funcionalidades (paridade com o protótipo + auth real)

- Cadastro/login/logout, esqueci minha senha, troca de senha logado
- Lista dos 72 jogos com bandeiras (emoji), grupo, sede, horário no fuso do usuário, filtros por rodada e grupo
- Palpite com steppers (travamento server-side por `kickoffAt` — validar no server action, jamais confiar no client)
- Palpites de outros usuários visíveis somente após kickoff (agora garantido de verdade pelo servidor, diferente do protótipo)
- Breakdown pós-jogo por linha: "Vencedor +5 · Saldo +2 · Proximidade +1 · Zebra +4 · Total 12"
- Ranking geral e por rodada, pódio top 3, níveis (Estreante→Lenda, faixas de 25 pts), streaks, badges (Mão de Ouro, Artilheiro 5+ exatos, Em Chamas 3+ seguidos, Consistente 80%+, e nova: **Caçador de Zebras** — 2+ bônus de zebra ≥3)
- Admin: CRUD de jogos, lançar resultado, definir dificuldade (presets), ver todos os palpites, audit log, export CSV, restaurar tabela oficial

## 7. UI e linguagem (inegociável)

- Todo o produto em pt-BR
- **Vocabulário: nunca usar "odds", "aposta", "cotação" ou estética de casa de apostas.** Usar: "dificuldade do palpite", "jogo equilibrado", "favorito leve/forte", "chance de zebra", "palpite ousado"
- Para o usuário, dificuldade aparece como rótulo qualitativo + indicador visual sutil (ex.: "🦓 zebra pode render até +4"); probabilidades numéricas só em tooltip/detalhe e no admin
- Aplicar os tokens e componentes do `/design-handoff` (direção "noite de jogo": verde-campo, dourado, números em mono tabular estilo placar). Se algum componente do handoff conflitar com acessibilidade ou mobile (~380px, toque ≥44px), adapte e registre a decisão em `DECISIONS.md`

## 8. Fases de entrega

1. **Scaffold**: repo, Next+TS+Prisma+Tailwind com tokens do handoff, schema, migrations, seed dos 72 jogos, CI mínimo (lint+test)
2. **Auth completa**: cadastro, login, reset de senha por email, middleware de proteção, roles
3. **Core do jogo**: palpites com lock server-side, lançamento de resultado, pontuação canônica com testes, ranking
4. **Camada de dificuldade**: provider manual + snapshot + lazy lock + cron + audit log + bônus de zebra integrado ao breakdown
5. **Gamificação + polish de UI**: badges, níveis, streaks, telas do handoff aplicadas
6. **Deploy**: configs nginx/systemd/certbot, deploy.sh, documentação de operação em `OPS.md`

Critério de pronto da fase 4 (a mais sensível): consigo, como admin, marcar "Visitante favorito absurdo" num jogo, um usuário palpitar na vitória do mandante, o jogo travar, eu lançar 1×0, e o breakdown exibir o +5 do bônus de zebra — com snapshot e `lockedAt` persistidos e imutáveis.

Comece pela Fase 1. Antes de escrever código, me apresente: árvore de diretórios proposta, schema Prisma completo e as perguntas sobre o ambiente EC2.
