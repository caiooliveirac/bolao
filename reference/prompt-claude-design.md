# PROMPT PARA O CLAUDE DESIGN
(Cole o texto abaixo no Claude Design junto com o arquivo bolao-copa.jsx)

---

Estou anexando o código de um bolão gamificado da Copa do Mundo 2026 para uso interno de uma empresa (React, arquivo único). Ele já funciona: cadastro por nome/email, 72 jogos da fase de grupos com bandeiras e sedes, palpites de placar com trava no horário do jogo, pontuação (10 exato / 7 vencedor+saldo / 5 vencedor / bônus de proximidade), níveis, streaks, badges, ranking com pódio e painel admin com PIN.

## Sua missão
Redesenhar a camada visual e de motion para que pareça produto de uma startup de tecnologia esportiva em estágio de Series A — não "mais um site feito por IA". A lógica, os dados e a estrutura de componentes devem ser preservados; o trabalho é de design system, hierarquia visual, micro-interações e momentos de celebração.

## Direção de arte
- Conceito: "noite de jogo" — broadcast esportivo premium (pense na abertura de transmissão de Champions League) encontrando dashboard fintech.
- Evoluir a paleta atual (verde-noite, dourado, vermelho-cartão) em um design system com tokens nomeados, estados (hover/active/disabled/locked) e elevações consistentes. Pode propor ajustes de tom, mas mantenha verde-campo + dourado como identidade.
- Tipografia em 3 papéis bem distintos: display condensada para nomes de seleções e títulos, mono tabular para todos os números (placares, pontos, ranking), sans neutra para corpo. Os números são os protagonistas — trate-os como um placar eletrônico de estádio (peso, brilho sutil, tabular-nums).
- Textura e profundidade sem clichê: nada de glassmorphism genérico em tudo. Prefira: gradiente radial de "refletores" no topo, linhas de campo (círculo central, grande área) como grafismo de fundo em baixíssima opacidade, ruído/grain sutil.

## Momentos de gamificação a elevar (prioridade alta)
1. **Confirmação de palpite**: ao salvar, micro-celebração (o placar "carimba" com snap + haptic-feel, partícula dourada discreta). Hoje é só um botão que muda de texto.
2. **Revelação de resultado**: quando o jogo encerra, o card deve contar uma história em sequência — placar real entra com animação de flip de placar mecânico (split-flap), depois o breakdown de pontos sobe linha a linha (+5 vencedor… +1 proximidade… total). É o momento de dopamina do produto.
3. **Streak**: presença visual crescente — contador com chama que intensifica (3, 5, 7 jogos), e aviso de "streak em risco" se há jogo prestes a travar sem palpite.
4. **Badges**: redesenhar como medalhas colecionáveis com estado bloqueado (silhueta) e desbloqueado (brilho), com modal de conquista no momento do unlock.
5. **Pódio do ranking**: dar peso cerimonial — degraus com material distinto (ouro/prata/bronze), avatar com iniciais, mudança de posição animada entre atualizações.
6. **Level-up**: barra de XP com marcos visíveis dos níveis (Estreante → Lenda) e transição comemorativa ao subir.

## Tela de login (prioridade alta)
Hoje é um formulário simples. Transformar em primeira impressão de produto:
- Hero com o próximo grande jogo em destaque (bandeiras grandes, contagem regressiva ao vivo até o kickoff) por trás/acima do formulário.
- Tagline curta e confiante, formulário em 2 campos com foco automático, CTA "Entrar em campo" com presença.
- Indicador social: "X colegas já estão jogando" (derivado dos dados reais).

## O que evitar (importante)
- Clichês de site-feito-por-IA: emoji como ícone estrutural, cards todos com mesmo border-radius e mesma sombra, gradiente roxo/azul, hero com 3 colunas de features, excesso de glassmorphism.
- Animação gratuita espalhada: concentre o motion nos 6 momentos listados acima; o resto fica quieto e preciso.
- Não inventar funcionalidades novas de backend; trabalhe com os dados e fluxos existentes.

## Restrições técnicas (obrigatórias — o resultado volta para um artifact do Claude.ai)
- Arquivo React único (.jsx), export default, sem props obrigatórias.
- NÃO usar localStorage/sessionStorage em hipótese alguma — a persistência já é feita via window.storage (API do artifact); preserve todas as chamadas sGet/sSet exatamente como estão.
- Apenas dependências já disponíveis: lucide-react, recharts, d3, lodash; Tailwind somente com classes utilitárias core (sem config customizada) — estilos específicos podem ser inline ou em <style>.
- Animações via CSS/transitions/keyframes (sem framer-motion). Respeitar prefers-reduced-motion.
- Mobile-first: a maioria dos usuários acessa pelo celular (~380px); os steppers de placar precisam de alvos de toque ≥44px.
- Suporte a emoji de bandeiras como está (sem libs de ícones de bandeira externas).

## Entregáveis
1. Design system (tokens de cor, tipografia, espaçamento, elevação, motion).
2. Protótipo das telas: Login, Jogos (lista + card de palpite aberto/travado/encerrado), Ranking, Meu Jogo (perfil/badges), modal de conquista.
3. O código final completo no mesmo formato de arquivo único, com a lógica original intacta.

Comece me mostrando 2 direções visuais diferentes só da tela de login + um card de jogo, para eu escolher antes de aplicar ao app inteiro.
