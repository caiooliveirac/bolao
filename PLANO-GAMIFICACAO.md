# Plano — Gamificação 3.0

Roadmap faseado das novas mecânicas de gamificação. **Cada fase foi dimensionada
para caber em uma sessão de agente** — implemente UMA fase por sessão, em ordem.

## Como usar este plano (instruções para o agente)

1. Leia apenas: este arquivo + os arquivos listados na seção "Arquivos" da fase.
   NÃO re-explore o codebase inteiro — o contexto necessário está aqui.
2. Implemente somente a fase pedida. Se sobrar orçamento, NÃO comece a próxima;
   use para testes e polish da fase atual.
3. Ao terminar: marque o checkbox no status abaixo, registre decisões novas em
   `DECISIONS.md`, rode `pnpm lint && pnpm vitest run`, commite.
4. Lembrete do projeto: Next.js com breaking changes — leia o guia relevante em
   `node_modules/next/dist/docs/` antes de escrever código de rotas/páginas.

## Status

- [x] Fase 1 — Dobra (Joker) — 2026-06-11
- [x] Fase 2 — Prêmios da rodada ("Oscars") — 2026-06-11
- [x] Fase 3 — Duelo da rodada — 2026-06-11
- [x] Fase 4 — Rival declarado + Reações — 2026-06-11
- [x] Fase 5 — Apostas de longo prazo — 2026-06-11
- [x] Fase 6 — Escudo de streak + Missões da rodada — 2026-06-11
- [x] Fase 7 — Early bird + Consenso do grupo — 2026-06-11
- [x] Fase 8 — Ranking ao vivo — 2026-06-11
- [ ] Fase 9 — Mata-mata interno

Extra entregue fora do plano (2026-06-11): tutorial interativo dos bônus
(`src/components/tutorial/bonus-tutorial.tsx`) — wizard de 6 passos com demos
clicáveis e animações `bz-*`, auto-abre na primeira visita a /jogos
(localStorage `bolao-tutorial-bonus-v1`) e fica no botão "✨ Como pontuar".

## Convenções inegociáveis (valem para todas as fases)

- **Pontos nunca são persistidos.** Tudo é derivado on-the-fly de
  `Prediction + Match + MatchDifficultySnapshot` (`src/lib/scoring.ts`,
  `src/lib/gamification.ts`). Mecânica nova que gera pontos deve seguir o mesmo
  padrão: derivável, recalculável, à prova de correção de resultado.
- **Travamento é server-side.** Palpite/escolha só muda antes do kickoff
  (`isMatchLocked`); toda action revalida no servidor. Dados de outros usuários
  nunca saem do servidor antes do kickoff.
- **Badges nunca são revogadas** (DECISIONS.md #21). Celebração única via
  `notifiedAt`.
- **Ranking é filtrado por grupo** (`User.groupId`); admin vê o geral. Toda
  mecânica social opera dentro do grupo do usuário.
- **Visual:** Tailwind v4 CSS-first, tokens em `@theme` no `src/app/globals.css`
  (direção "ÁLBUM 26"). Raridades/foils já existem em
  `src/components/meu-jogo/badge-card.tsx`.
- Rodadas: o conceito de rodada já existe no ranking por abas — confira como é
  derivado em `src/lib/ranking.ts` antes de criar qualquer noção paralela.

## Pontuação atual (referência rápida)

```
Vencedor +5 · Saldo +2 · Exato +3 · Proximidade max(0, 2−dist) se não exato
Zebra (se acertou 1X2): +0/+1/+2/+3/+4/+5 conforme prob do resultado
  (>=.50 / >=.35 / >=.25 / >=.15 / >=.08 / <.08)  → máx 15 pts/jogo
```

---

## Fase 1 — Dobra (Joker) — tamanho S

**Objetivo:** 1x por rodada o usuário marca um jogo como "Dobra": os pontos
daquele jogo valem 2x. Transforma o palpite em decisão tática.

**Regras:**
- Máx. 1 dobra por rodada por usuário, validada server-side.
- Pode mover a dobra livremente até o kickoff do jogo dobrado.
- Multiplicador aplica sobre o total do jogo (incluindo zebra). Máx 30 pts.
- Dobra em jogo sem palpite não vale nada (e foi desperdiçada — não devolve).

**Schema:** `Prediction.isDouble Boolean @default(false)` + migração.

**Arquivos:** `prisma/schema.prisma`, `src/lib/scoring.ts` (campo `doubled` no
breakdown), `src/lib/gamification.ts` (usar no total), action de palpite em
`src/app/(app)/jogos/` (validar 1/rodada e lock), UI do card de jogo (toggle
"⚡ Dobra"), histórico no meu-jogo e palpites alheios pós-kickoff (mostrar ⚡).

**Aceite:** dobrar um jogo, ver 2x no breakdown após encerrar; tentar dobrar
dois jogos da mesma rodada falha server-side; mover dobra após kickoff falha.
Testes em `scoring` e na validação da action.

---

## Fase 2 — Prêmios da rodada ("Oscars") — tamanho S/M

**Objetivo:** ao fechar uma rodada, gerar automaticamente prêmios de zoeira
visíveis a todo o grupo. Conteúdo social pronto, dá holofote até pra quem vai mal.

**Prêmios (todos derivados, sem schema):**
- 🏆 Craque da rodada — mais pontos na rodada
- 🥄 Lanterna — menos pontos (entre quem palpitou tudo; não punir ausente)
- 🌈 Otimista — mais gols somados nos palpites
- 🦓 Zebrólogo — mais pontos de bônus de zebra
- 🐑 Maria-vai-com-as-outras — palpites mais próximos da mediana do grupo
- 🎯 Cirurgião — mais placares exatos (só se >0)

**Regras:** só com rodada 100% encerrada; empate = compartilham; calculado por
grupo. Novo `src/lib/awards.ts` puro + testes.

**Arquivos:** `src/lib/awards.ts` (novo), `src/lib/ranking.ts` (reusar dados da
rodada), `src/app/(app)/ranking/page.tsx` (seção "Prêmios da rodada" na aba da
rodada), opcional: linha no e-mail de lembrete do dia seguinte.

**Aceite:** rodada completa exibe prêmios corretos por grupo; rodada incompleta
não exibe nada; testes unitários de cada prêmio com empates.

---

## Fase 3 — Duelo da rodada — tamanho M

**Objetivo:** head-to-head por rodada dentro do grupo: pares disputam quem faz
mais pontos na rodada. Rivalidade direta, mais pessoal que o ranking.

**Regras:**
- Pareamento gerado quando a rodada tem o primeiro jogo travado: ordenar
  membros do grupo por pontos totais e parear vizinhos (1º vs 2º, 3º vs 4º…).
  Ímpar → último fica de bye (sem duelo na rodada).
- Resultado derivado: pontos na rodada. Empate de pontos = duelo empatado.
- Vitórias/derrotas/empates acumulados viram stat; badge nova "🤺 Duelista"
  (ÉPICA: vencer 3 duelos seguidos).

**Schema:** tabela `Duel { id, roundKey, groupId, userAId, userBId, createdAt }`
— só o pareamento é persistido (precisa ser estável); o resultado é derivado.
Geração lazy no padrão de `lockDueSnapshots()` (idempotente, no topo das páginas
que exibem) + chamada no cron `lock-matches` como segurança.

**Arquivos:** `prisma/schema.prisma`, novo `src/lib/duels.ts` + testes,
`src/lib/gamification.ts` (stats + badge), `prisma/seed.ts` (badge),
meu-jogo (card "Seu duelo desta rodada: você 12 × 9 Fulano"), ranking
(lista de duelos da rodada na aba).

**Aceite:** pareamento determinístico e idempotente (rodar 2x não duplica);
bye com nº ímpar; badge concedida; duelo aparece no meu-jogo e no ranking.

---

## Fase 4 — Rival declarado + Reações — tamanho S

**Objetivo:** duas mecânicas sociais baratas. (a) Usuário escolhe um rival do
grupo e vê o delta de pontos permanentemente. (b) Reações emoji nos palpites
alheios após o kickoff.

**Regras:**
- Rival: 1 por usuário, só do próprio grupo, pode trocar quando quiser. Não é
  recíproco nem notificado (é "perseguição" unilateral 🙂).
- Reações: só em palpites de jogos já travados (validar server-side com a mesma
  regra de `isMatchLocked`); 1 reação por usuário por palpite (trocar
  substitui); paleta fixa: 😂 🔥 🦓 🤡 👏.

**Schema:** `User.rivalId String?` (self-relation) +
`PredictionReaction { id, predictionId, userId, emoji, createdAt }` com
`@@unique([predictionId, userId])`.

**Arquivos:** `prisma/schema.prisma`, meu-jogo (widget "Rivalidade: você −7 pts
vs Fulano" + seletor), `src/app/(app)/jogos/` (reações na lista de palpites
alheios pós-kickoff, contadores agregados), actions com validação de lock/grupo.

**Aceite:** reagir antes do kickoff falha server-side; rival de outro grupo
falha; delta do rival correto; trocar reação substitui em vez de duplicar.

---

## Fase 5 — Apostas de longo prazo — tamanho M

**Objetivo:** palpites de torneio (campeão, artilheiro etc.) travados antes do
início, pagando muito. Investimento emocional que dura a Copa inteira.

**Regras (pontos creditados quando admin registra o resultado oficial):**
- 🏆 Campeão: +25 · 🥈 Vice: +10 (se palpitou o vice como campeão, não acumula)
- ⚽ Artilheiro: +15
- 🛡️ Defesa menos vazada da fase de grupos: +10
- Trava global: data/hora do primeiro jogo do torneio. Depois disso, leitura
  pública (todos veem as apostas de todos).

**Schema:** `TournamentBet { id, userId, type (enum), value (string),
createdAt, updatedAt }` `@@unique([userId, type])` +
`TournamentResult { type, value, decidedAt }` (admin define; permite correção —
pontos derivam dele, seguindo o padrão "nada persistido").

**Arquivos:** `prisma/schema.prisma`, novo `src/lib/tournament-bets.ts` +
testes, `src/lib/gamification.ts`/`ranking.ts` (somar ao total quando houver
`TournamentResult`), página/seção "Apostas do torneio" (form antes da trava,
vitrine depois), admin (form de resultados). Para `value` de seleções, reusar a
fonte dos times dos `Match` (conferir como times são modelados antes).

**Aceite:** apostar após a trava falha; pontos aparecem no ranking só após
resultado; correção de resultado recalcula sozinha; vitrine só pós-trava.

*(Atualização 2026-06-11, decisão #40: a trava global virou multiplicador
de antecedência — editável até o fim da fase de grupos valendo ×1/×0.75/
×0.5/×0.25 conforme a rodada do último toque.)*

---

## Fase 6 — Escudo de streak + Missões da rodada — tamanho M

**Objetivo:** (a) escudo que protege a sequência de um zero; (b) missão
rotativa por rodada com recompensa pequena.

**Regras do escudo (100% derivado, sem schema):**
- Ganha 1 escudo a cada 5 jogos pontuando (acumulável, máx 2 guardados).
- Consumo automático no primeiro jogo zerado: streak não reseta (mas não
  incrementa). Jogo sem palpite NÃO é protegido (escudo protege erro, não
  ausência).
- Implementar dentro de `computeUserStats` — determinístico e replayável.
  UI: 🛡️ ao lado da sequência no meu-jogo ("1 escudo guardado").

**Regras das missões (derivadas, rotação determinística por rodada):**
- Pool: "acerte 1 zebra", "2+ placares exatos", "pontue em todos os jogos",
  "acerte 4+ vencedores". Missão da rodada = pool[indiceDaRodada % pool.length]
  — igual para todos, sem schema.
- Recompensa: +3 pontos na rodada (derivado no cálculo do ranking) e destaque
  visual de quem cumpriu.

**Arquivos:** `src/lib/gamification.ts` (escudo), novo `src/lib/missions.ts` +
testes, `ranking.ts` (somar +3), meu-jogo (escudo + missão atual com progresso),
ranking (selo de quem cumpriu na aba da rodada).

**Aceite:** testes de replay (histórico com zeros intercalados consome escudos
na ordem certa); missão idêntica para todos na mesma rodada; +3 refletido.

---

## Fase 7 — Early bird + Consenso do grupo — tamanho S

**Objetivo:** (a) selo/bônus por palpitar com antecedência; (b) jogador virtual
"Consenso" no ranking que palpita a mediana do grupo.

**Regras:**
- Early bird: todos os jogos da rodada palpitados com 24h+ de antecedência
  (usar `updatedAt` do palpite — editar em cima da hora perde o selo; conferir
  se o schema já tem `updatedAt`, senão adicionar) → +1 ponto na rodada + selo
  🐦 na aba da rodada.
- Consenso: para cada jogo travado, palpite virtual = mediana dos palpites do
  grupo (arredondada). Pontuado como usuário normal, exibido como linha especial
  no ranking (sem elo, sem badges, estilo distinto). Não conta no cálculo dos
  percentis de elo nem nos duelos/prêmios.

**Arquivos:** `prisma/schema.prisma` (se faltar `updatedAt`),
`src/lib/ranking.ts` (+1 e linha virtual), novo helper em `gamification.ts` ou
`consensus.ts` + testes, ranking UI.

**Aceite:** editar palpite <24h derruba o selo; Consenso pontua certo e NÃO
afeta elos/duelos/prêmios; grupo sem palpites não gera linha.

---

## Fase 8 — Ranking ao vivo — tamanho M

**Objetivo:** durante jogos LIVE, mostrar ranking projetado: "se terminar
assim, você sobe para 3º".

**Pré-requisito a verificar ANTES de codar:** existe placar parcial de jogo
LIVE no banco? Se o admin não atualiza placar ao vivo hoje, esta fase precisa
primeiro de um caminho de entrada (form admin simples ou cron de API externa).
Se não houver fonte viável, implementar o form admin mínimo nesta fase.
*(Resolvido: form admin mínimo entrou nesta fase; depois o cron de API
externa virou realidade — placar parcial + timeline de eventos via ESPN,
decisões #38/#39, rota `/api/cron/sync-live-scores` atrás de
`LIVE_SCORES_ENABLED`. O form manual segue como fallback.)*

**Regras:**
- Aba/banner "Ao vivo" no ranking quando há jogo LIVE: ranking recalculado
  tratando o placar atual como final (reusa `scorePrediction` — zero lógica nova
  de pontos). Destaque de quem sobe/desce vs ranking congelado.
- Atualização: polling client-side a cada 60s (sem websocket — conferir o
  padrão de client components no guia do Next em `node_modules/next/dist/docs/`).

**Arquivos:** `src/lib/ranking.ts` (variante projetada), ranking UI (aba Ao
vivo + deltas), possivelmente admin (placar parcial).

**Aceite:** com jogo LIVE e placar parcial, projeção bate com `scorePrediction`;
sem jogo LIVE a aba não aparece; polling não martela o servidor (cache curto).

---

## Fase 9 — Mata-mata interno — tamanho L (implementar perto da fase final da Copa)

**Objetivo:** quando a Copa entrar no mata-mata, o grupo disputa um bracket
próprio: top 8 do grupo, confrontos por pontos feitos em cada rodada do
mata-mata real (oitavas seed 1v8, 2v7…; quartas, semi, final acompanham as
fases reais).

**Regras:**
- Seeds congelados no fim da fase de grupos (persistir `BracketSeed { groupId,
  userId, seed }` — pareamento estável; resultados derivados como sempre).
- Empate no confronto: avança o melhor seed (regra simples, zero schema extra).
- Badge "👑 Rei do Mata-Mata" (LENDÁRIA) para o campeão do bracket.
- Grupos com <8 ranqueados: bracket de 4; com <4, não há bracket.

**Arquivos:** `prisma/schema.prisma`, novo `src/lib/bracket.ts` + testes,
página/seção de bracket (visual de chaveamento), seed da badge.

**Aceite:** seeds congelam uma única vez (idempotente); avanço por rodada
correto incl. critério de empate; bracket de 4 e ausência de bracket cobertos
por teste.

> Nota: o `src/lib/bracket.ts` citado acima passou a ser a árvore REAL da
> Copa (Fase 10). O bracket interno do grupo, quando vier, fica num módulo
> próprio (ex.: `group-bracket.ts`) para não colidir.

---

## Fase 10 — Chaveamento real + "Fure a Chave" — tamanho L (em andamento)

**Objetivo:** transformar o mata-mata num espetáculo de acompanhar. A árvore
real da Copa vira tela viva; quem quiser, ainda crava o bracket inteiro de
antemão e pontua por acerto de classificado.

**10a — Fundação (FEITO):** `src/lib/bracket.ts` — topologia estática
conferida no `matchNumber` da FIFA (M73..M104) + `resolveBracket` puro
(vencedor sobe sozinho, placeholders "Vencedor …", caminho do time). Testes
cobrindo topologia, pênaltis (`advancedSide`) e disputa de 3º. Ver
DECISIONS #44.

**10b — Auto-avanço (schema leve):** quando uma fase real termina, preencher
as linhas `Match` da fase seguinte (`wc89..wc104`) com os classificados —
sem trabalho manual. Exige: coluna `Match.advancedSide` (classificado em
empate/pênaltis, alimentada pela ESPN `competitor.winner` ou pelo admin) e
um passo no sync ao vivo / cron que cria-ou-atualiza os jogos seguintes a
partir de `BRACKET` + datas/sedes estáticas (a definir em `bracket.ts`).
Mantém o palpite fluindo por todo o mata-mata. Migration aditiva (#prod).

**10c — Tela do chaveamento (sem schema) — FEITO:** página `/chaveamento`
(RSC) + `BracketBoard` (client) com a árvore derivada por `resolveBracket`
(mesma função do servidor, reusada no client p/ o "E se?"). Seções por fase
(16-avos→final), placeholders "Vencedor/Perdedor … (Mxx)", vencedores em
ouro / perdedores riscados, jogo LIVE pulsa, "caminho do seu campeão"
(usa `TournamentBet CHAMPION`) e simulador "E se?" (toque num time projeta
o avanço; "Limpar simulação" reseta). Link "Chave" no nav. Falta polir:
conectores visuais da árvore e "confrontos possíveis".

**10d — "Fure a Chave" (schema + pontuação):** cada um prevê quem avança em
cada confronto, do 16-avos ao campeão; pontua por classificado certo,
escalando por fase. Tabela `BracketPick { userId, matchId, advancingTeam }`;
pontos derivados (#21) dos resultados reais; trava por confronto no kickoff
do jogo correspondente (mesma regra do `isMatchLocked`). Badge nova para o
furador perfeito de uma fase. Curva de pontos default (ajustável pelo dono):
16-avos +1, oitavas +2, quartas +4, semi +6, final/campeão +10.

**Arquivos:** `src/lib/bracket.ts` (feito) + `bracket-scoring.ts` + testes,
`prisma/schema.prisma` (`Match.advancedSide`, `BracketPick`), sync/cron do
auto-avanço, `src/app/(app)/chaveamento/` + componentes, seed de badge.

**Aceite:** árvore bate com os resultados reais; auto-avanço idempotente e
nunca sobrescreve placar (#6); empate/pênaltis resolvido; "Fure a Chave"
trava por confronto e pontua derivado; tudo coberto por teste.
