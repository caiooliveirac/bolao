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

### 7. Datas sempre UTC no banco

`WC_SEED` mantém os horários de Brasília do protótipo (legibilidade), e
`buildGroupStageMatches()` converte para UTC na construção do `Date`.
Exibição no fuso do usuário fica na camada de UI (Fase 3+).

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

## Fase 3 — Core do jogo (2026-06-11)

### 13. Pontos nunca persistidos — tudo on-the-fly

`scorePrediction` (SPEC §4, literal) e `computeStandings` derivam pontos e
ranking dos dados crus a cada leitura. Consequência deliberada: corrigir um
resultado lançado errado recalcula tudo sozinho — por isso o admin tem
"Corrigir" sem fluxo especial. Escala é um não-problema (≤72 jogos ×
dezenas de usuários); materialização só se algum dia medir lento.

### 14. Lock de palpite: status ≠ SCHEDULED OU kickoff passado

`isMatchLocked` trava no que vier primeiro. O client recebe o flag apenas
para desenhar a UI; a regra roda de novo dentro de `savePredictionAction`
com o relógio do servidor (SPEC §6: jamais confiar no client).

### 15. Palpites alheios nunca saem do servidor antes do kickoff

Não é CSS nem filtro no client: a query de "palpites da galera" só inclui
jogos travados. Antes do kickoff o HTML/payload simplesmente não contém os
dados (verificado por E2E com dois usuários).

### 16. pnpm 11 em todo o pipeline (Homebrew atualizou no meio da Fase 3)

O pnpm 11 introduziu `allowBuilds` (substitui onlyBuiltDependencies) e a
política `minimumReleaseAge` de supply-chain, que rejeitou o lockfile
gerado pelo pnpm 10. Lockfile regenerado sob as políticas novas (exceção
registrada para @types/nodemailer@7.0.12); CI alinhado em pnpm 11 — mesma
major da EC2 (11.12).

## Fase 4 — Dificuldade (2026-06-11) + deploy antecipado

### 17. Deploy antecipado da Fase 6 (pedido do dono)

bolao.mnrs.com.br foi ao ar durante a Fase 4: banco `bolao` no Postgres
nativo, nginx com Cloudflare Origin cert wildcard compartilhado do host
(sem certbot — nuvem laranja na frente), runner self-hosted `bolao-ec2`
(ARM64/Graviton — o host é aarch64), `DEPLOY_ENABLED=1`. O que sobra para
a Fase 6: OPS.md completo e SES para email.

### 18. Preset "favorito absurdo" usa 0.07 para o azarão, não 0.08

O SPEC §5 cita presets "até 0.78/0.14/0.08", mas o critério de pronto da
Fase 4 exige que a zebra contra favorito absurdo renda **+5** — e
`getRarityBonus(0.08) = 4` pela função canônica (§4), que prevalece.
Ajustado para 0.79/0.14/0.07, cuja faixa `p < 0.08` dá +5. Teste cobre.

### 19. Cadeia de fallback: manual vive como snapshot

Na cadeia do SPEC ("snapshot salvo → manual/admin → externo → manual →
equilibrado"), a escolha manual do admin é persistida como snapshot no
momento da seleção — os dois primeiros elos são a mesma consulta. O
código consulta snapshot, roda providers computáveis (Elo por flag,
externo por env, cada um cercado de try/catch) e cai no preset
equilibrado com confiança LOW. Nenhuma falha de provider propaga.

### 20. Lock duplo: lazy na leitura + cron a cada 10min

`lockDueSnapshots` roda no topo de /jogos e /ranking (após o primeiro
lock vira no-op, zero escrita) e também no cron systemd
(`deploy/systemd/bolao-cron.*`), que ainda promove SCHEDULED→LIVE como
segunda tranca de palpites. `lockedAt` recebe exatamente `kickoffAt`.

## Fase 5 — Gamificação (2026-06-11)

### 21. Badges persistidas; estatísticas sempre derivadas

Pontos, níveis e streaks continuam 100% on-the-fly (`computeUserStats`).
Só o DESBLOQUEIO de badge persiste (`UserBadge.unlockedAt`), porque é um
evento — e `notifiedAt` garante a celebração única (SPEC §3). Badges não
são revogadas se um resultado for corrigido para baixo; decisão de
produto: conquista anunciada não se toma de volta.

### 22. Streak segue a semântica do protótipo

Jogo encerrado pontuado (>0) estende a sequência; jogo zerado OU jogo
encerrado sem palpite zera. "Em Chamas" usa o RECORDE (3+), não a
sequência atual.

### 23. Restaurar tabela oficial não apaga resultados

O protótipo recriava os 72 jogos perdendo tudo. Aqui o restore é upsert
por id estável: reaplica times/horários/sedes e PRESERVA resultados e
palpites. Catálogo tem 5 badges (sem as lendárias do handoff — eram do
mata-mata, fora do escopo da fase de grupos).

## Pós-lançamento — Gamificação 2.0 (2026-06-11)

### 24. Elos por percentil substituem os níveis fixos

Os níveis por faixa de 25 pts (Estreante→Lenda) saíram. O status agora é
um ELO relativo à classificação geral (Grão-Mestre 4% · Mestre 8% ·
Diamante 13% · Platina 18% · Ouro 22% · Prata 20% · Bronze 15%), com
cota mínima de 1 por elo — com 7+ ranqueados todo elo tem alguém e o
líder é sempre Grão-Mestre. Com menos de 7, preenche do topo. Quem nunca
pontuou fica "em posicionamento" (sem elo). Empates compartilham o elo.
Tudo derivado on-the-fly (coerente com #21) em `src/lib/tiers.ts`.

### 25. Três badges novas: Oráculo, Na Contramão, Campeão da Rodada

- **Oráculo (LENDÁRIA)**: placar exato cuja chance Poisson (derivada do
  snapshot travado, `lambdasFromThreeWay`) era < 5%. Sem snapshot, o
  exato não é avaliável e não conta.
- **Na Contramão (RARA)**: acertou o 1X2 de um jogo com 3+ palpites em
  que a maioria ESTRITA errou.
- **Campeão da Rodada (ÉPICA)**: 1º lugar (empate compartilha) de uma
  rodada com TODOS os jogos encerrados.
As duas últimas dependem do grupo — entram por `SocialBadgeInput`,
calculadas em `getUserGameContext`. Desbloqueio continua persistido e
irrevogável (#21).

### 26. Lembrete diário stateless

`/api/cron/remind-predictions` (timer 12:00 UTC) emaila quem tem jogo
sem palpite nas próximas 24h. Sem tabela de controle: janela de 24h +
disparo diário único ⇒ cada jogo cai em exatamente uma janela;
`Persistent=false` no timer evita reenvio em catch-up após downtime.

## Fase Bônus — Dobra, Escudo, Missões, Early bird (2026-06-11)

### 27. Bônus de rodada creditam só com a rodada 100% encerrada

Missão (+3) e Early bird (+1) são derivados on-the-fly (`src/lib/bonuses.ts`,
padrão da decisão #21) mas só entram no total quando TODOS os jogos da rodada
terminaram. Creditar no meio da rodada faria o ranking oscilar (missão
"presença total" pode ser cumprida e depois "descumprida" por um jogo zerado).
Consequência: o "Campeão da Rodada" (badge) segue calculado SEM os bônus —
`roundChampions` mede só pontos de palpite, evitando dependência circular
entre fechar a rodada e premiá-la.

### 28. Dobra: invariante na action, jogo travado prende a dobra

`Prediction.isDouble` com máx. 1 por rodada garantido em
`savePredictionAction` (transação: desliga a anterior + liga a nova). Se a
dobra anterior está em jogo já travado, ela não pode mais ser movida — o
usuário "gastou" a dobra da rodada (mensagem de erro explica onde). Jogos com
`round = null` (futuro mata-mata) compartilham um pool único de dobra por ora;
revisar na Fase 9. O multiplicador dobra apenas o `total` do breakdown — os
componentes ficam na base para histórico e badges não inflarem (ex.:
`bigZebraHits` continua olhando o `rarityBonus` cru).

### 29. Escudo de streak 100% derivado (sem schema)

Escudos (1 a cada 5 jogos pontuando, máx. 2, consumo automático num jogo
zerado COM palpite) vivem dentro de `computeUserStats` — replay determinístico
do histórico, zero persistência. Escudo não protege ausência de palpite
(protege erro, não abandono). Correção de resultado recalcula escudos
sozinha, como tudo na decisão #21.

### 30. Early bird usa `updatedAt` do palpite

Editar o palpite a menos de 24h do kickoff derruba o selo da rodada — o
critério é o ÚLTIMO toque, não o primeiro. Sem coluna nova: `updatedAt` já
existia no schema.

### 31. Tutorial dos bônus é client-side puro

`BonusTutorial` guarda "já vi" em localStorage (`bolao-tutorial-bonus-v1`),
não no banco — perder o flag ao trocar de aparelho só reapresenta o tutorial,
custo aceitável para não criar tabela/rota. Animações novas seguem o padrão
`bz-*` do handoff e respeitam `prefers-reduced-motion` (bloco global já
existente).

### 32. Consenso do grupo é régua, não competidor

Jogador virtual que palpita a mediana dos palpites do grupo
(`src/lib/consensus.ts`, mediana por eixo, mínimo 2 palpites por jogo).
Exibido como linha destacada no ranking (borda tracejada, fora do pódio),
mas NUNCA entra em elos, dobra, bônus de rodada, duelos ou prêmios — incluir
um fantasma nos percentis mudaria o elo de gente de carne e osso. Sem
palpites suficientes em nenhum jogo, a linha simplesmente não aparece.

## Fases 2 e 3 — Prêmios da rodada e Duelos (2026-06-11)

### 33. Prêmios medem palpites; lanterna exige cartela completa

`computeRoundAwards` (src/lib/awards.ts) é derivado e só roda com a rodada
100% encerrada. Os valores dos prêmios usam pontos de PALPITE (dobra
inclusa, bônus de rodada fora) — por isso o Craque pode mostrar 283 com o
pódio da rodada em 286: o pódio inclui missão/early bird, o prêmio mede o
desempenho nos jogos. Lanterna e Otimista só disputam entre quem palpitou
TODOS os jogos (ausência não é mérito nem demérito); Maria-vai-com-as-outras
exige 3+ cartelas completas (com 2, todo mundo é a mediana). Prêmios sem
vencedor qualificado simplesmente não aparecem.

### 34. Duelo persiste só o pareamento; resultado deriva da rodada

`Duel` guarda apenas (round, groupId, userA, userB) com id determinístico
`r{round}:{a}:{b}` — geração lazy idempotente (`ensureDuels`, padrão do
lockDueSnapshots) quando o primeiro jogo da rodada trava, pareando vizinhos
da classificação geral daquele momento (1º×2º, 3º×4º…; ímpar = bye). O
placar do duelo usa o MESMO total da aba da rodada (bônus inclusos) e só
declara vencedor com a rodada completa; empate fica empate (sem critério de
desempate — duelo é zoeira, não mata-mata). Badge Duelista (ÉPICA): 3
vitórias seguidas; empate ou derrota zera a sequência.

## Fase 4 — Rival e Reações (2026-06-11)

### 35. Rivalidade é unilateral e silenciosa; reação é 1 por palpite

`User.rivalId` (self-relation, SetNull): perseguição que só o dono vê —
notificar o alvo mataria a graça e criaria fricção social. Rival precisa
ser do MESMO grupo (validado na action). Reações (`PredictionReaction`,
unique por palpite+usuário) usam paleta fechada (😂 🔥 🦓 🤡 👏 em
src/lib/reactions.ts — módulo separado porque arquivo "use server" só
exporta funções) e seguem a regra do lock: só após o kickoff, nunca no
próprio palpite; repetir o emoji desfaz (toggle). Validação inteira no
servidor — o client só desenha.

## Fase 5 — Apostas de longo prazo (2026-06-11)

### 36. Apostas de torneio: trava global, pontos só no Geral

`TournamentBet` trava no kickoff do PRIMEIRO jogo do torneio (sem coluna de
lock — derivado do min(kickoffAt), validado na action) e vira leitura
pública depois (vitrine no ranking Geral). Pontos (+25 campeão, +10 vice
como consolação do palpite de campeão, +15 artilheiro, +10 defesa) derivam
de `TournamentResult` definido pelo admin — corrigir o resultado recalcula
tudo (padrão #21). Entram SÓ no ranking Geral: aposta de torneio não
pertence a rodada nenhuma, então não contamina abas de rodada, duelos nem
prêmios. Artilheiro é texto livre comparado case-insensitive.

## Fase 8 — Ranking ao vivo (2026-06-11)

### 37. Placar parcial é o mesmo formulário, com checkbox

Em vez de criar fluxo novo, o `setResultAction` ganhou `partial`: marcado,
o jogo fica LIVE com o placar corrente (desmarcar e confirmar encerra como
sempre). O quadro "Ao vivo — se terminar assim…" no ranking trata o
parcial como final e roda o MESMO `computeStandings` — zero lógica nova de
pontos, só projeção + setas de movimento. Atualização por polling de 60s
(`router.refresh()` num client component mínimo); websocket seria
overkill para um bolão de firma.

## Placar ao vivo automático (2026-06-11)

### 38. Fonte ao vivo é o scoreboard não-oficial da ESPN, atrás de flag

Entre as APIs avaliadas (football-data.org sem eventos no grátis e placar
com delay; API-Football US$19/mês; Sportmonks €69/mês), o scoreboard
público da ESPN (`site.api.espn.com/.../soccer/fifa.world/scoreboard`) é
o único grátis com parcial, relógio E lances (gol com autor, cartões) em
latência de segundos — verificado ao vivo na abertura e com os 48 times
conferidos no endpoint `/teams`. Por ser não-oficial, tudo é cercado:
parser Zod defensivo (lance malformado é ignorado), `LIVE_SCORES_ENABLED`
desliga na hora, e o form manual do admin (#37) segue como fallback
integral. O cron (`bolao-live-scores.timer`, minutely) sai cedo sem jogo
em andamento — um request/min só durante partidas. O casamento
ESPN↔Match usa par de abreviações FIFA + data (±12h), grava `espnId` e
tolera mando invertido; jogo FINISHED nunca é tocado — encerramento (da
fonte ou do admin) e correções manuais prevalecem sobre o feed.

### 39. Eventos de jogo são espelho da fonte, nunca insumo de pontos

`MatchEvent` (gol, gol contra, pênalti convertido, cartões) existe SÓ
para a timeline da UI — pontuação continua derivando exclusivamente de
`homeScore`/`awayScore` (#13). Cada sync SUBSTITUI os eventos do jogo em
transação (delete + createMany): gol anulado pelo VAR desaparece sozinho
no poll seguinte, sem reconciliação por id de lance (a ESPN não dá id
estável por lance). Disputa de pênaltis fica fora da timeline; eventos do
mata-mata serão revistos na fase própria.

### 40. Apostas de torneio: antecedência vira multiplicador (substitui a trava de #36)

Pedido do dono: apostar cedo em campeão/artilheiro/defesa tem que valer
muito mais. A trava global no 1º kickoff (#36) saiu; as apostas ficam
editáveis até o ÚLTIMO kickoff da fase de grupos, valendo o multiplicador
do último toque (`updatedAt`, sem coluna nova): ×1 antes da Copa, ×0.75
na 1ª rodada, ×0.5 na 2ª, ×0.25 na 3ª (`betWindowBoundaries` deriva as
fronteiras da tabela; mata-mata, round null, fica fora). Pontos seguem
100% derivados (#21): `round(base × multiplicador)`. Salvar sem mudar o
valor é no-op na action — não rebaixa o multiplicador. A vitrine continua
pública desde o 1º kickoff: copiar aposta alheia tarde custa caro por
construção, o que dispensa esconder.

### 41. Tempo real com cadência de 30s e cercas contra delírio

Timer do sync e polling do client caíram de 60s para 30s (supersede o
polling de #37) — latência típica fonte→tela ≤ ~45s com a ESPN
atualizando em segundos. Cercas de sanidade: placar fora de 0–30 é
descartado no parser; falha de update num jogo (ex.: espnId duplicado
por jogo criado à mão) não derruba o sync dos demais; status desconhecido
da fonte cai no relógio em vez de quebrar. Apresentação: ticker
"Ao vivo agora" no topo de /jogos (placar + relógio + último lance,
toque rola até o card), timeline em colunas mandante/visitante com
minuto central e placar progressivo (gol contra pontua o lado oposto ao
do autor), labels pt para estados especiais (Intervalo, Pênaltis,
Prorrogação…).

### 42. Parcial é opt-in explícito (admin/result-form)

Bug em produção: México×África do Sul (wc01) foi salvo via "Lançar
resultado" com a checkbox de "parcial" herdando `status === 'LIVE'` do
match (jogo já bloqueado pelo cron) — gravou `status='LIVE'` em vez de
`FINISHED` e nenhum dos 17 palpitantes pontuou (ranking, missões e duelo
filtram por `FINISHED`). Correção: `partial` agora sempre nasce `false`,
botão "Confirmar" virou "Encerrar e pontuar" (verde) vs "Salvar parcial"
(gold), com aviso explícito de que parcial NÃO pontua. Como pontos são
derivados (#13/#21), basta um `UPDATE Match SET status='FINISHED'` para
reverter casos como esse — feito direto no banco da prod.

### 43. Mata-mata entra como dado puro: oitavas (R32) com round/group null

A continuação da Copa não pediu código novo — o modelo já previa o
mata-mata (#28, #40): jogo com `round`/`group` nulos pontua normal por
placar/zebra mas fica fora das janelas de aposta de torneio
(`betWindowBoundaries`) e compartilha um único pool de dobra. Bastou
semear os 16 confrontos reais das oitavas (`R32_SEED`/`buildRoundOf32Matches`,
ids `wc73..wc88`) com times dos classificados e tabela conferida no
scoreboard da ESPN (mesma fonte do sync ao vivo). Mando segue a ESPN para
o `findSnapshotForMatch` casar sem `flipped`; horários já em UTC. O seed
upsert por id estável é idempotente e nunca toca resultado/status (#6); as
seleções já estão em `FLAGS` e `ESPN_TEAM_ABBR`, então bandeira e sync ao
vivo funcionam sem mapa novo. Sem rodada, não há duelo nem missão de
rodada no mata-mata (a degradação aceita em #28) — o bracket interno do
grupo segue como Fase 9 à parte. Próximas fases reservam `wc89..wc104`
(R16, quartas, semi, 3º, final), seguindo a numeração FIFA de 104 jogos.

### 44. Chaveamento como topologia estática + resolução derivada (`bracket.ts`)

A árvore do mata-mata (Fase 10) é config estática + função pura
`resolveBracket`, sem nada persistido (#13/#21): dado o placar de cada
jogo, o vencedor sobe sozinho para o slot seguinte e corrigir um resultado
reconstrói a árvore. A topologia foi conferida contra o `matchNumber`
oficial da FIFA no core API da ESPN (M73..M104) — e os ids `wc73..wc88` das
oitavas **não** seguem a ordem dos match numbers (ex.: `wc86`=Austrália×Egito
é o M88), então o mapa feeder→jogo é explícito, casado pelo PAR DE TIMES,
nunca por aritmética (assumir teria cabeado a árvore errada — pego em
revisão). Jogos `wc89..wc104` ainda não existem como `Match` até os times
serem conhecidos; a topologia diz quem alimenta cada slot.

Lacuna assumida: o `Match` guarda só `homeScore/awayScore`, que não
revela o classificado num empate decidido nos pênaltis. `resolveBracket`
trata empate sem `advancedSide` como indefinido (a árvore espera) e expõe
`advancedSide?: HOME|AWAY` para a fonte/admin gravar o classificado — a
coluna de schema correspondente entra junto do auto-avanço.

### 45. Auto-avanço do mata-mata + "Fure a Chave" (Fases 10b/10d)

**Auto-avanço (10b):** coluna aditiva `Match.advancedSide MatchSide?`
(classificado no empate/pênaltis) — alimentada pelo flag `competitor.winner`
da ESPN no sync ao vivo, reorientada pro nosso mando. `KNOCKOUT_SCHEDULE`
(kickoff/sede fixos da FIFA) + `advanceBracket` criam/preenchem as linhas
`wc89..wc104` assim que os dois feeders de um slot decidem. Roda no cron de
10 min (`lock-matches`); idempotente e seguro como o seed (#6): só cria ou
ajusta times de jogo ainda `SCHEDULED`, nunca toca placar/status. Assim o
palpite normal flui por todo o mata-mata sem trabalho manual.

**Fure a Chave (10d):** tabela `BracketPick { userId, matchId, advancingTeam }`
— o palpite de quem avança em cada confronto. Trava por confronto no kickoff
(mesma `isMatchLocked`, server-side). Pontos 100% derivados (#21) via
`bracketPointsByUser` sobre a árvore resolvida e **somados ao total do
ranking** pelo mesmo `extraPoints` das apostas de torneio (contam pra elo,
duelo, rivalidade). Curva aprovada pelo dono: 16-avos +1, oitavas +2,
quartas +4, semi +6, final +10 (disputa de 3º fora, 0). UI unificada em
`/chaveamento`: o palpite É a projeção — cravar um time o joga adiante na
árvore (mesmo mecanismo do "E se?", agora persistido) e pontua quando o
jogo encerra; reality (ouro) e palpite (🔮) ficam separados. Badge do
"furador de fase" fica como follow-up.

### 46. Ranking e perfil espelham o mata-mata por etapa

No ranking e no perfil, a fase de grupos continua exposta como 1ª/2ª/3ª
rodada, mas o mata-mata entra como uma sequência própria de etapas:
16-avos, oitavas, quartas, semifinal e final. Isso vale para a navegação
do ranking, para a linha de evolução no perfil e para os cards que
explicam a disputa atual. É decisão só de exibição/agrupamento; a
pontuação continua derivada pelos mesmos motores (`computeStandings`,
`resolveBracket`, `bracketPointsByUser`) sem novo schema nem pontos
persistidos.
