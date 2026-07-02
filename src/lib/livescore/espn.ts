import { z } from "zod";

/**
 * Feed ao vivo — ESPN (site.api.espn.com, não-oficial).
 *
 * O scoreboard público da ESPN traz, sem autenticação, TODOS os jogos do
 * dia da Copa num request só: placar parcial, relógio ("45'+3'"), status
 * granular (intervalo, acréscimos, pênaltis) e os lances principais
 * (gols com autor, cartões) com latência de segundos — verificado ao
 * vivo na abertura de 2026. Por ser não-oficial não há SLA: o parser é
 * defensivo (evento malformado é ignorado, nunca derruba o sync) e o
 * form manual do admin segue como fallback. Módulo puro — rede/banco
 * ficam em espn-sync.ts (mesmo padrão de elo-feed/elo-sync).
 */

export const ESPN_SCOREBOARD_URL =
  "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard";

/**
 * Abreviação ESPN (código FIFA) de cada um dos 48 classificados, indexada
 * pelo nome em português do WC_SEED — conferida contra o endpoint /teams
 * do torneio. O casamento usa o PAR de abreviações + proximidade de
 * data, nunca posição na lista.
 */
export const ESPN_TEAM_ABBR: Record<string, string> = {
  "México": "MEX",
  "África do Sul": "RSA",
  "Coreia do Sul": "KOR",
  "Rep. Tcheca": "CZE",
  "Canadá": "CAN",
  "Bósnia": "BIH",
  "Catar": "QAT",
  "Suíça": "SUI",
  "Brasil": "BRA",
  "Marrocos": "MAR",
  "Haiti": "HAI",
  "Escócia": "SCO",
  "Estados Unidos": "USA",
  "Paraguai": "PAR",
  "Austrália": "AUS",
  "Turquia": "TUR",
  "Alemanha": "GER",
  "Curaçao": "CUW",
  "C. do Marfim": "CIV",
  "Equador": "ECU",
  "Holanda": "NED",
  "Japão": "JPN",
  "Suécia": "SWE",
  "Tunísia": "TUN",
  "Bélgica": "BEL",
  "Egito": "EGY",
  "Irã": "IRN",
  "N. Zelândia": "NZL",
  "Espanha": "ESP",
  "Cabo Verde": "CPV",
  "A. Saudita": "KSA",
  "Uruguai": "URU",
  "França": "FRA",
  "Senegal": "SEN",
  "Iraque": "IRQ",
  "Noruega": "NOR",
  "Argentina": "ARG",
  "Argélia": "ALG",
  "Áustria": "AUT",
  "Jordânia": "JOR",
  "Portugal": "POR",
  "RD Congo": "COD",
  "Uzbequistão": "UZB",
  "Colômbia": "COL",
  "Inglaterra": "ENG",
  "Croácia": "CRO",
  "Gana": "GHA",
  "Panamá": "PAN",
};

const detailSchema = z.object({
  clock: z
    .object({
      value: z.number().optional(),
      displayValue: z.string().optional(),
    })
    .optional(),
  team: z.object({ id: z.string() }).optional(),
  scoringPlay: z.boolean().optional(),
  redCard: z.boolean().optional(),
  yellowCard: z.boolean().optional(),
  penaltyKick: z.boolean().optional(),
  ownGoal: z.boolean().optional(),
  shootout: z.boolean().optional(),
  athletesInvolved: z
    .array(z.object({ displayName: z.string().optional() }))
    .optional(),
});

const competitorSchema = z.object({
  homeAway: z.enum(["home", "away"]),
  score: z.string().optional(),
  /** Classificado do confronto — decisivo no mata-mata empatado (pênaltis). */
  winner: z.boolean().optional(),
  team: z.object({
    id: z.string(),
    abbreviation: z.string().optional(),
  }),
});

const eventSchema = z.object({
  id: z.string(),
  date: z.string(),
  competitions: z
    .array(
      z.object({
        competitors: z.array(competitorSchema).min(2),
        status: z.object({
          displayClock: z.string().optional(),
          type: z.object({
            name: z.string().optional(),
            state: z.enum(["pre", "in", "post"]),
          }),
        }),
        details: z.array(z.unknown()).optional(),
      }),
    )
    .min(1),
});

const scoreboardSchema = z.object({ events: z.array(z.unknown()) });

export type LiveEventType =
  | "GOAL"
  | "OWN_GOAL"
  | "PENALTY_GOAL"
  | "YELLOW_CARD"
  | "RED_CARD";

/** Lance principal — side relativo ao MANDANTE DA ESPN (snapshot). */
export interface LiveEvent {
  type: LiveEventType;
  side: "HOME" | "AWAY";
  minute: string;
  clockSeconds: number | null;
  player: string | null;
}

export interface LiveTeam {
  abbreviation: string | null;
  score: number | null;
  /** Marcado pela fonte como classificado (vale no empate decidido nos pênaltis). */
  winner: boolean;
}

/** Foto de um jogo no scoreboard, já validada e achatada. */
export interface LiveSnapshot {
  espnId: string;
  kickoff: Date;
  state: "pre" | "in" | "post";
  statusName: string | null;
  displayClock: string | null;
  home: LiveTeam;
  away: LiveTeam;
  events: LiveEvent[];
}

const GOAL_TYPES = new Set<LiveEventType>(["GOAL", "OWN_GOAL", "PENALTY_GOAL"]);

function minuteBase(minute: string): number | null {
  const match = minute.trim().match(/^(\d+)/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isInteger(value) ? value : null;
}

function isRegulationMinute(minute: string): boolean {
  const base = minuteBase(minute);
  return base !== null && base <= 90;
}

/**
 * Deriva o placar ao fim do tempo regulamentar a partir da timeline.
 * Só devolve valor quando a soma de gols dos eventos bate com o placar
 * atual/final da fonte; se a timeline vier incompleta, o chamador faz fallback.
 */
export function deriveRegulationScore(
  snapshot: LiveSnapshot,
): { homeGoals: number; awayGoals: number } | null {
  if (snapshot.home.score == null || snapshot.away.score == null) return null;

  const goalEvents = snapshot.events.filter((event) => GOAL_TYPES.has(event.type));
  const totalGoals = { homeGoals: 0, awayGoals: 0 };
  const regulationGoals = { homeGoals: 0, awayGoals: 0 };

  for (const event of goalEvents) {
    const target = event.side === "HOME" ? "homeGoals" : "awayGoals";
    totalGoals[target] += 1;
    if (isRegulationMinute(event.minute)) {
      regulationGoals[target] += 1;
    }
  }

  if (
    totalGoals.homeGoals !== snapshot.home.score ||
    totalGoals.awayGoals !== snapshot.away.score
  ) {
    return null;
  }

  return regulationGoals;
}

function eventTypeOf(d: z.infer<typeof detailSchema>): LiveEventType | null {
  if (d.shootout) return null; // disputa de pênaltis não entra na timeline
  if (d.scoringPlay) {
    if (d.ownGoal) return "OWN_GOAL";
    if (d.penaltyKick) return "PENALTY_GOAL";
    return "GOAL";
  }
  if (d.redCard) return "RED_CARD";
  if (d.yellowCard) return "YELLOW_CARD";
  return null;
}

function parseDetails(
  details: unknown[],
  homeTeamId: string,
): LiveEvent[] {
  const events: LiveEvent[] = [];
  for (const raw of details) {
    const parsed = detailSchema.safeParse(raw);
    if (!parsed.success) continue;
    const d = parsed.data;
    const type = eventTypeOf(d);
    if (!type || !d.team) continue;
    events.push({
      type,
      side: d.team.id === homeTeamId ? "HOME" : "AWAY",
      minute: d.clock?.displayValue ?? "",
      clockSeconds: d.clock?.value ?? null,
      player: d.athletesInvolved?.[0]?.displayName ?? null,
    });
  }
  return events;
}

function parseScore(score: string | undefined): number | null {
  if (score == null) return null;
  const n = Number(score);
  // Teto sanitário: feed glitchado não pode "delirar" o placar no bolão.
  return Number.isInteger(n) && n >= 0 && n <= 30 ? n : null;
}

/** Payload bruto do scoreboard → snapshots; jogo malformado é ignorado. */
export function parseScoreboard(payload: unknown): LiveSnapshot[] {
  const root = scoreboardSchema.safeParse(payload);
  if (!root.success) return [];

  const snapshots: LiveSnapshot[] = [];
  for (const raw of root.data.events) {
    const parsed = eventSchema.safeParse(raw);
    if (!parsed.success) continue;
    const event = parsed.data;
    const competition = event.competitions[0];
    const home = competition.competitors.find((c) => c.homeAway === "home");
    const away = competition.competitors.find((c) => c.homeAway === "away");
    const kickoff = new Date(event.date);
    if (!home || !away || Number.isNaN(kickoff.getTime())) continue;

    snapshots.push({
      espnId: event.id,
      kickoff,
      state: competition.status.type.state,
      statusName: competition.status.type.name ?? null,
      displayClock: competition.status.displayClock ?? null,
      home: {
        abbreviation: home.team.abbreviation ?? null,
        score: parseScore(home.score),
        winner: home.winner === true,
      },
      away: {
        abbreviation: away.team.abbreviation ?? null,
        score: parseScore(away.score),
        winner: away.winner === true,
      },
      events: parseDetails(competition.details ?? [], home.team.id),
    });
  }
  return snapshots;
}

/** Tolerância entre nosso kickoffAt e o date da ESPN (remarcações). */
const KICKOFF_TOLERANCE_MS = 12 * 60 * 60 * 1000;

export interface SnapshotMatch {
  snapshot: LiveSnapshot;
  /** Mandante da ESPN é o NOSSO visitante: espelhar placar e eventos. */
  flipped: boolean;
}

/**
 * Casa um jogo do bolão com um snapshot: por espnId já gravado ou pelo
 * par de abreviações + data próxima. `flipped` cobre mando invertido
 * entre as fontes. Time fora do mapa (jogo criado à mão) → null.
 */
export function findSnapshotForMatch(
  match: {
    espnId: string | null;
    homeTeam: string;
    awayTeam: string;
    kickoffAt: Date;
  },
  snapshots: LiveSnapshot[],
): SnapshotMatch | null {
  const homeAbbr = ESPN_TEAM_ABBR[match.homeTeam] ?? null;
  const awayAbbr = ESPN_TEAM_ABBR[match.awayTeam] ?? null;

  const orient = (snapshot: LiveSnapshot): SnapshotMatch | null => {
    if (
      snapshot.home.abbreviation === homeAbbr &&
      snapshot.away.abbreviation === awayAbbr
    ) {
      return { snapshot, flipped: false };
    }
    if (
      snapshot.home.abbreviation === awayAbbr &&
      snapshot.away.abbreviation === homeAbbr
    ) {
      return { snapshot, flipped: true };
    }
    return null;
  };

  if (match.espnId) {
    const byId = snapshots.find((s) => s.espnId === match.espnId);
    if (byId) return orient(byId);
  }
  if (!homeAbbr || !awayAbbr) return null;

  for (const snapshot of snapshots) {
    const distance = Math.abs(
      snapshot.kickoff.getTime() - match.kickoffAt.getTime(),
    );
    if (distance > KICKOFF_TOLERANCE_MS) continue;
    const oriented = orient(snapshot);
    if (oriented) return oriented;
  }
  return null;
}
