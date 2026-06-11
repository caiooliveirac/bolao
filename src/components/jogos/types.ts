/** DTOs serializáveis montados no servidor para a lista de jogos. */

export interface OtherPredictionView {
  name: string;
  homeGoals: number;
  awayGoals: number;
  total: number | null;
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
  /** Calculado no servidor — o client nunca decide o lock. */
  locked: boolean;
  myPrediction: { homeGoals: number; awayGoals: number } | null;
  /** Linhas do breakdown (jogo encerrado com palpite meu). */
  myBreakdown: string[] | null;
  myTotal: number | null;
  /** Palpites da galera — preenchido pelo servidor SÓ após o kickoff. */
  others: OtherPredictionView[];
  /** Dificuldade qualitativa (SPEC §7) — números só no tooltip. */
  difficulty: {
    label: string;
    zebraHint: string | null;
    tooltip: string;
  } | null;
}
