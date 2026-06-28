/**
 * Chaveamento do mata-mata da Copa 2026 — topologia estática + resolução
 * on-the-fly (DECISIONS #43/#44). Nada aqui é persistido: dado o resultado
 * de cada jogo, o vencedor sobe sozinho para o slot seguinte, exatamente
 * como pontos/ranking derivam dos dados crus (#13/#21). Corrigir um placar
 * reconstrói a árvore inteira.
 *
 * A topologia foi conferida contra o `matchNumber` oficial da FIFA no core
 * API da ESPN (M73..M104) e casada aos ids do bolão PELO PAR DE TIMES — os
 * ids `wc73..wc88` das oitavas NÃO seguem a ordem dos match numbers da FIFA
 * (ex.: `wc86` = Austrália×Egito é o M88), então o mapa é explícito, nunca
 * inferido por aritmética.
 *
 * Jogos posteriores (`wc89..wc104`) ainda não existem como linha de `Match`
 * até os times serem conhecidos: a topologia é a fonte que diz quem alimenta
 * cada slot e permite criar/preencher essas linhas conforme as fases reais
 * terminam.
 */

export type KnockoutRound = "R32" | "R16" | "QF" | "SF" | "THIRD" | "FINAL";

export const ROUND_LABELS: Record<KnockoutRound, string> = {
  R32: "16-avos de final",
  R16: "Oitavas de final",
  QF: "Quartas de final",
  SF: "Semifinais",
  THIRD: "Disputa de 3º lugar",
  FINAL: "Final",
};

/** Ordem de exibição das fases, das primeiras para a decisão. */
export const ROUND_ORDER: KnockoutRound[] = [
  "R32",
  "R16",
  "QF",
  "SF",
  "THIRD",
  "FINAL",
];

/** De onde vem cada lado de um confronto: o vencedor ou o perdedor de outro. */
export interface FeederRef {
  /** id do jogo que alimenta este lado (ex.: "wc73"). */
  from: string;
  take: "WINNER" | "LOSER";
}

export interface BracketNode {
  /** id estável do jogo no bolão (`wc73..wc104`). */
  id: string;
  /** match number oficial da FIFA (73..104). */
  matchNumber: number;
  round: KnockoutRound;
  /** Lados nulos nos 16-avos: os times já vêm semeados no `Match`. */
  home: FeederRef | null;
  away: FeederRef | null;
}

const W = (from: string): FeederRef => ({ from, take: "WINNER" });
const L = (from: string): FeederRef => ({ from, take: "LOSER" });

/**
 * Os 32 jogos do mata-mata. 16-avos (`wc73..wc88`) sem feeder — times reais
 * já no banco. Das oitavas em diante o id é `wc{matchNumber}` (wc89..wc104).
 * Feeders conferidos M73..M104 (ESPN core API).
 */
export const BRACKET: BracketNode[] = [
  // 16-avos — times semeados (R32_SEED)
  { id: "wc73", matchNumber: 73, round: "R32", home: null, away: null },
  { id: "wc74", matchNumber: 76, round: "R32", home: null, away: null },
  { id: "wc75", matchNumber: 74, round: "R32", home: null, away: null },
  { id: "wc76", matchNumber: 75, round: "R32", home: null, away: null },
  { id: "wc77", matchNumber: 78, round: "R32", home: null, away: null },
  { id: "wc78", matchNumber: 77, round: "R32", home: null, away: null },
  { id: "wc79", matchNumber: 79, round: "R32", home: null, away: null },
  { id: "wc80", matchNumber: 80, round: "R32", home: null, away: null },
  { id: "wc81", matchNumber: 82, round: "R32", home: null, away: null },
  { id: "wc82", matchNumber: 81, round: "R32", home: null, away: null },
  { id: "wc83", matchNumber: 84, round: "R32", home: null, away: null },
  { id: "wc84", matchNumber: 83, round: "R32", home: null, away: null },
  { id: "wc85", matchNumber: 85, round: "R32", home: null, away: null },
  { id: "wc86", matchNumber: 88, round: "R32", home: null, away: null },
  { id: "wc87", matchNumber: 86, round: "R32", home: null, away: null },
  { id: "wc88", matchNumber: 87, round: "R32", home: null, away: null },

  // Oitavas (M89..M96) — vencedores dos 16-avos
  { id: "wc89", matchNumber: 89, round: "R16", home: W("wc75"), away: W("wc78") },
  { id: "wc90", matchNumber: 90, round: "R16", home: W("wc73"), away: W("wc76") },
  { id: "wc91", matchNumber: 91, round: "R16", home: W("wc74"), away: W("wc77") },
  { id: "wc92", matchNumber: 92, round: "R16", home: W("wc79"), away: W("wc80") },
  { id: "wc93", matchNumber: 93, round: "R16", home: W("wc84"), away: W("wc83") },
  { id: "wc94", matchNumber: 94, round: "R16", home: W("wc82"), away: W("wc81") },
  { id: "wc95", matchNumber: 95, round: "R16", home: W("wc87"), away: W("wc86") },
  { id: "wc96", matchNumber: 96, round: "R16", home: W("wc85"), away: W("wc88") },

  // Quartas (M97..M100)
  { id: "wc97", matchNumber: 97, round: "QF", home: W("wc89"), away: W("wc90") },
  { id: "wc98", matchNumber: 98, round: "QF", home: W("wc93"), away: W("wc94") },
  { id: "wc99", matchNumber: 99, round: "QF", home: W("wc91"), away: W("wc92") },
  { id: "wc100", matchNumber: 100, round: "QF", home: W("wc95"), away: W("wc96") },

  // Semifinais (M101..M102)
  { id: "wc101", matchNumber: 101, round: "SF", home: W("wc97"), away: W("wc98") },
  { id: "wc102", matchNumber: 102, round: "SF", home: W("wc99"), away: W("wc100") },

  // Disputa de 3º (M103) — perdedores das semis
  { id: "wc103", matchNumber: 103, round: "THIRD", home: L("wc101"), away: L("wc102") },

  // Final (M104)
  { id: "wc104", matchNumber: 104, round: "FINAL", home: W("wc101"), away: W("wc102") },
];

export const BRACKET_BY_ID: Map<string, BracketNode> = new Map(
  BRACKET.map((n) => [n.id, n]),
);

/**
 * Tabela (kickoff UTC + sede) das fases pós-16-avos — fixa pela FIFA, então
 * é config: o auto-avanço (Fase 10b) cria as linhas `wc89..wc104` com estes
 * dados assim que os times são conhecidos. Conferida no scoreboard da ESPN;
 * sedes no mesmo padrão de cidade do `WC_SEED`. Horários já em UTC.
 */
export interface KnockoutSlotSchedule {
  kickoffAt: string;
  venue: string;
}

export const KNOCKOUT_SCHEDULE: Record<string, KnockoutSlotSchedule> = {
  wc89: { kickoffAt: "2026-07-04T21:00Z", venue: "Philadelphia" },
  wc90: { kickoffAt: "2026-07-04T17:00Z", venue: "Houston" },
  wc91: { kickoffAt: "2026-07-05T20:00Z", venue: "Nova York/NJ" },
  wc92: { kickoffAt: "2026-07-06T00:00Z", venue: "Cidade do México" },
  wc93: { kickoffAt: "2026-07-06T19:00Z", venue: "Dallas" },
  wc94: { kickoffAt: "2026-07-07T00:00Z", venue: "Seattle" },
  wc95: { kickoffAt: "2026-07-07T16:00Z", venue: "Atlanta" },
  wc96: { kickoffAt: "2026-07-07T20:00Z", venue: "Vancouver" },
  wc97: { kickoffAt: "2026-07-09T20:00Z", venue: "Boston" },
  wc98: { kickoffAt: "2026-07-10T19:00Z", venue: "Los Angeles" },
  wc99: { kickoffAt: "2026-07-11T21:00Z", venue: "Miami" },
  wc100: { kickoffAt: "2026-07-12T01:00Z", venue: "Kansas City" },
  wc101: { kickoffAt: "2026-07-14T19:00Z", venue: "Dallas" },
  wc102: { kickoffAt: "2026-07-15T19:00Z", venue: "Atlanta" },
  wc103: { kickoffAt: "2026-07-18T21:00Z", venue: "Miami" },
  wc104: { kickoffAt: "2026-07-19T19:00Z", venue: "Nova York/NJ" },
};

/** Ids do mata-mata que JÁ existem como `Match` semeado (16-avos). */
export const SEEDED_KNOCKOUT_IDS = BRACKET.filter((n) => n.round === "R32").map(
  (n) => n.id,
);

/** Dados mínimos de um jogo para resolver a árvore. */
export interface BracketMatchInput {
  id: string;
  homeTeam: string | null;
  awayTeam: string | null;
  homeScore: number | null;
  awayScore: number | null;
  status: "SCHEDULED" | "LIVE" | "FINISHED";
  /**
   * Lado que avançou quando o jogo terminou empatado (decisão nos
   * pênaltis): o placar sozinho não revela o classificado. Opcional —
   * preenchido pela fonte/admin (DECISIONS #44).
   */
  advancedSide?: "HOME" | "AWAY" | null;
}

export type SlotSide = "HOME" | "AWAY";

export interface ResolvedSlot {
  id: string;
  matchNumber: number;
  round: KnockoutRound;
  /** Time do lado mandante já definido, ou null se ainda depende de jogo. */
  homeTeam: string | null;
  awayTeam: string | null;
  /** Rótulo quando o time não está definido: "Vencedor 16-avos (M73)". */
  homeSource: string;
  awaySource: string;
  homeScore: number | null;
  awayScore: number | null;
  status: "SCHEDULED" | "LIVE" | "FINISHED" | "PENDING";
  /** Lado vencedor quando decidido (inclui pênaltis via advancedSide). */
  winner: SlotSide | null;
  winnerTeam: string | null;
  loserTeam: string | null;
}

const sourceLabel = (ref: FeederRef, byId: Map<string, BracketNode>): string => {
  const node = byId.get(ref.from);
  const round = node ? ROUND_LABELS[node.round] : "?";
  const verb = ref.take === "WINNER" ? "Vencedor" : "Perdedor";
  return `${verb} ${round} (M${node?.matchNumber ?? "?"})`;
};

/**
 * Vencedor/perdedor de um jogo encerrado. Empate só decide com
 * `advancedSide` (pênaltis); sem ele, fica indefinido — a árvore espera.
 */
export function decideOutcome(
  m: BracketMatchInput,
): { winner: SlotSide; loser: SlotSide } | null {
  if (m.status !== "FINISHED" || m.homeScore == null || m.awayScore == null) {
    return null;
  }
  if (m.homeScore > m.awayScore) return { winner: "HOME", loser: "AWAY" };
  if (m.awayScore > m.homeScore) return { winner: "AWAY", loser: "HOME" };
  if (m.advancedSide === "HOME") return { winner: "HOME", loser: "AWAY" };
  if (m.advancedSide === "AWAY") return { winner: "AWAY", loser: "HOME" };
  return null;
}

/**
 * Resolve a árvore inteira a partir dos jogos disponíveis. Aceita tanto os
 * 16-avos semeados quanto jogos posteriores já criados; o que ainda não
 * tem time vira placeholder ("Vencedor ..."). Determinístico e puro.
 */
export function resolveBracket(
  matches: BracketMatchInput[],
): Map<string, ResolvedSlot> {
  const byMatchId = new Map(matches.map((m) => [m.id, m]));
  const resolved = new Map<string, ResolvedSlot>();

  const resolveSide = (ref: FeederRef | null, seeded: string | null): string | null => {
    // Time já gravado na linha de Match (semeado ou preenchido pelo
    // auto-avanço) é autoritativo; o feeder é só o fallback projetado.
    if (seeded != null) return seeded;
    if (ref === null) return null;
    const feeder = resolve(ref.from);
    if (!feeder) return null;
    if (ref.take === "WINNER") return feeder.winnerTeam;
    return feeder.loserTeam;
  };

  function resolve(id: string): ResolvedSlot | null {
    const cached = resolved.get(id);
    if (cached) return cached;
    const node = BRACKET_BY_ID.get(id);
    if (!node) return null;

    const match = byMatchId.get(id);
    const homeTeam = resolveSide(node.home, match?.homeTeam ?? null);
    const awayTeam = resolveSide(node.away, match?.awayTeam ?? null);

    const outcome = match ? decideOutcome(match) : null;
    const winnerTeam = outcome
      ? outcome.winner === "HOME"
        ? homeTeam
        : awayTeam
      : null;
    const loserTeam = outcome
      ? outcome.loser === "HOME"
        ? homeTeam
        : awayTeam
      : null;

    const slot: ResolvedSlot = {
      id: node.id,
      matchNumber: node.matchNumber,
      round: node.round,
      homeTeam,
      awayTeam,
      homeSource: node.home
        ? sourceLabel(node.home, BRACKET_BY_ID)
        : (homeTeam ?? "A definir"),
      awaySource: node.away
        ? sourceLabel(node.away, BRACKET_BY_ID)
        : (awayTeam ?? "A definir"),
      homeScore: match?.homeScore ?? null,
      awayScore: match?.awayScore ?? null,
      status: match ? match.status : "PENDING",
      winner: outcome?.winner ?? null,
      winnerTeam,
      loserTeam,
    };
    resolved.set(id, slot);
    return slot;
  }

  for (const node of BRACKET) resolve(node.id);
  return resolved;
}

/**
 * Caminho de um time na árvore: a sequência de jogos (das fases mais
 * adiantadas para a decisão) em que o time aparece como mandante OU
 * visitante já definido. Base do "caminho do campeão" na UI.
 */
export function teamPath(
  resolved: Map<string, ResolvedSlot>,
  teamName: string,
): ResolvedSlot[] {
  return ROUND_ORDER.flatMap((round) =>
    [...resolved.values()]
      .filter((s) => s.round === round)
      .filter((s) => s.homeTeam === teamName || s.awayTeam === teamName)
      .sort((a, b) => a.matchNumber - b.matchNumber),
  );
}
