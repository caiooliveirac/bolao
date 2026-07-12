/** DTOs serializáveis montados no servidor para a lista de jogos. */

export interface OtherPredictionView {
  /** Id do palpite — alvo das reações (só existe pós-kickoff). */
  predictionId: string;
  name: string;
  homeGoals: number;
  awayGoals: number;
  isDouble: boolean;
  total: number | null;
  /** Reações agregadas, maiores primeiro. */
  reactions: Array<{ emoji: string; count: number }>;
  /** Minha reação neste palpite (null = nenhuma). */
  myReaction: string | null;
}

/** Lance da timeline ao vivo (gol/cartão) — vem do sync ESPN. */
export interface MatchEventView {
  id: string;
  type: "GOAL" | "OWN_GOAL" | "PENALTY_GOAL" | "YELLOW_CARD" | "RED_CARD";
  side: "HOME" | "AWAY";
  minute: string;
  player: string | null;
}

export interface MatchView {
  id: string;
  group: string | null;
  round: number | null;
  homeTeam: string;
  awayTeam: string;
  homeFlag: string;
  awayFlag: string;
  venue: string | null;
  kickoffISO: string;
  status: "SCHEDULED" | "LIVE" | "FINISHED";
  homeScore: number | null;
  awayScore: number | null;
  /** Relógio do jogo em andamento ("45'+3'"); null fora de LIVE. */
  liveClock: string | null;
  /** Timeline do feed ao vivo, em ordem cronológica (vazia sem feed). */
  events: MatchEventView[];
  /** Calculado no servidor — o client nunca decide o lock. */
  locked: boolean;
  myPrediction: {
    homeGoals: number;
    awayGoals: number;
    isDouble: boolean;
  } | null;
  /** Minha dobra desta rodada está em OUTRO jogo (null = não está). */
  myDoubleElsewhere: { label: string; locked: boolean } | null;
  /**
   * Mata-mata decidido depois dos 90': placar final ≠ tempo regulamentar.
   * A pontuação usa o regulamentar; esta nota ("pontua pelo tempo normal:
   * 1–1") explica de onde vêm os pontos. null quando final == regulamentar.
   */
  regulationNote: string | null;
  /** Linhas do breakdown (jogo encerrado com palpite meu). */
  myBreakdown: string[] | null;
  myTotal: number | null;
  /** Palpites da galera — preenchido pelo servidor SÓ após o kickoff. */
  others: OtherPredictionView[];
  /** Dificuldade qualitativa (SPEC §7) — números só no tooltip e no hint. */
  difficulty: {
    label: string;
    zebraHint: string | null;
    tooltip: string;
    /** Probabilidades 1X2 do snapshot — alimentam o hint reativo do palpite. */
    probabilities: { home: number; draw: number; away: number };
    /** Gols esperados (Poisson) derivados do 1X2 — chance do placar exato. */
    lambdas: { home: number; away: number };
  } | null;
}
