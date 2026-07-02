import { describe, expect, it } from "vitest";

import { buildGroupStageMatches } from "@/lib/wc2026";

import {
  deriveRegulationScore,
  ESPN_TEAM_ABBR,
  findSnapshotForMatch,
  parseScoreboard,
  type LiveSnapshot,
} from "./espn";

// Recorte do scoreboard real (2026-06-11, México × África do Sul ao vivo)
// + um evento malformado para o parser ignorar.
const SCOREBOARD_FIXTURE = {
  events: [
    {
      id: "760415",
      date: "2026-06-11T19:00Z",
      competitions: [
        {
          competitors: [
            {
              homeAway: "home",
              score: "2",
              team: { id: "203", abbreviation: "MEX" },
            },
            {
              homeAway: "away",
              score: "0",
              team: { id: "467", abbreviation: "RSA" },
            },
          ],
          status: {
            displayClock: "86'",
            type: { name: "STATUS_SECOND_HALF", state: "in" },
          },
          details: [
            {
              type: { id: "70", text: "Goal" },
              clock: { value: 513.0, displayValue: "9'" },
              team: { id: "203" },
              scoringPlay: true,
              redCard: false,
              yellowCard: false,
              penaltyKick: false,
              ownGoal: false,
              shootout: false,
              athletesInvolved: [{ displayName: "Julián Quiñones" }],
            },
            {
              type: { id: "94", text: "Yellow Card" },
              clock: { value: 981.0, displayValue: "17'" },
              team: { id: "467" },
              scoringPlay: false,
              redCard: false,
              yellowCard: true,
              penaltyKick: false,
              ownGoal: false,
              shootout: false,
              athletesInvolved: [{ displayName: "Teboho Mokoena" }],
            },
            {
              type: { id: "93", text: "Red Card" },
              clock: { value: 2940.0, displayValue: "49'" },
              team: { id: "467" },
              scoringPlay: false,
              redCard: true,
              yellowCard: false,
              penaltyKick: false,
              ownGoal: false,
              shootout: false,
              athletesInvolved: [{ displayName: "Sphephelo Sithole" }],
            },
            // Pênalti da disputa (shootout) fica fora da timeline.
            {
              clock: { value: 6000, displayValue: "PEN" },
              team: { id: "203" },
              scoringPlay: true,
              penaltyKick: true,
              shootout: true,
            },
            // Lance sem time não tem lado — ignorado.
            { scoringPlay: true, clock: { value: 100, displayValue: "2'" } },
            "lixo total",
          ],
        },
      ],
    },
    {
      id: "760414",
      date: "2026-06-12T02:00Z",
      competitions: [
        {
          competitors: [
            {
              homeAway: "home",
              score: "0",
              team: { id: "451", abbreviation: "KOR" },
            },
            {
              homeAway: "away",
              score: "0",
              team: { id: "2833", abbreviation: "CZE" },
            },
          ],
          status: {
            displayClock: "0'",
            type: { name: "STATUS_SCHEDULED", state: "pre" },
          },
        },
      ],
    },
    { id: "quebrado-sem-competitions" },
  ],
};

describe("parseScoreboard", () => {
  it("extrai snapshots e ignora jogo malformado", () => {
    const snapshots = parseScoreboard(SCOREBOARD_FIXTURE);
    expect(snapshots).toHaveLength(2);

    const live = snapshots[0];
    expect(live.espnId).toBe("760415");
    expect(live.state).toBe("in");
    expect(live.statusName).toBe("STATUS_SECOND_HALF");
    expect(live.displayClock).toBe("86'");
    expect(live.home).toEqual({ abbreviation: "MEX", score: 2, winner: false });
    expect(live.away).toEqual({ abbreviation: "RSA", score: 0, winner: false });
    expect(live.kickoff.toISOString()).toBe("2026-06-11T19:00:00.000Z");

    const scheduled = snapshots[1];
    expect(scheduled.state).toBe("pre");
    expect(scheduled.events).toEqual([]);
  });

  it("captura o flag de classificado (pênaltis do mata-mata)", () => {
    const payload = {
      events: [
        {
          id: "999",
          date: "2026-06-28T19:00Z",
          competitions: [
            {
              competitors: [
                { homeAway: "home", score: "1", winner: false, team: { id: "1", abbreviation: "RSA" } },
                { homeAway: "away", score: "1", winner: true, team: { id: "2", abbreviation: "CAN" } },
              ],
              status: { displayClock: "0'", type: { name: "STATUS_FINAL", state: "post" } },
            },
          ],
        },
      ],
    };
    const [s] = parseScoreboard(payload);
    expect(s.home.winner).toBe(false);
    expect(s.away.winner).toBe(true);
  });

  it("mapeia gols e cartões com lado, minuto e autor; pula shootout e lixo", () => {
    const [live] = parseScoreboard(SCOREBOARD_FIXTURE);
    expect(live.events).toEqual([
      {
        type: "GOAL",
        side: "HOME",
        minute: "9'",
        clockSeconds: 513,
        player: "Julián Quiñones",
      },
      {
        type: "YELLOW_CARD",
        side: "AWAY",
        minute: "17'",
        clockSeconds: 981,
        player: "Teboho Mokoena",
      },
      {
        type: "RED_CARD",
        side: "AWAY",
        minute: "49'",
        clockSeconds: 2940,
        player: "Sphephelo Sithole",
      },
    ]);
  });

  it("deriva o placar dos 90 minutos quando houve gol na prorrogação", () => {
    const regulation = deriveRegulationScore({
      espnId: "et-1",
      kickoff: new Date("2026-06-28T19:00:00Z"),
      state: "post",
      statusName: "STATUS_FINAL",
      displayClock: "120'",
      home: { abbreviation: "BRA", score: 2, winner: true },
      away: { abbreviation: "ARG", score: 1, winner: false },
      events: [
        {
          type: "GOAL",
          side: "HOME",
          minute: "41'",
          clockSeconds: 2460,
          player: "Casa 1",
        },
        {
          type: "GOAL",
          side: "AWAY",
          minute: "90'+3'",
          clockSeconds: 5580,
          player: "Fora 1",
        },
        {
          type: "GOAL",
          side: "HOME",
          minute: "105'",
          clockSeconds: 6300,
          player: "Casa ET",
        },
      ],
    });

    expect(regulation).toEqual({ homeGoals: 1, awayGoals: 1 });
  });

  it("não inventa placar regulamentar se a timeline vier incompleta", () => {
    const regulation = deriveRegulationScore({
      espnId: "et-2",
      kickoff: new Date("2026-06-28T19:00:00Z"),
      state: "post",
      statusName: "STATUS_FINAL",
      displayClock: "120'",
      home: { abbreviation: "BRA", score: 2, winner: true },
      away: { abbreviation: "ARG", score: 1, winner: false },
      events: [
        {
          type: "GOAL",
          side: "HOME",
          minute: "41'",
          clockSeconds: 2460,
          player: "Casa 1",
        },
      ],
    });

    expect(regulation).toBeNull();
  });

  it("payload irreconhecível vira lista vazia, nunca exceção", () => {
    expect(parseScoreboard(null)).toEqual([]);
    expect(parseScoreboard({ foo: "bar" })).toEqual([]);
    expect(parseScoreboard("html de erro do cdn")).toEqual([]);
  });
});

describe("ESPN_TEAM_ABBR", () => {
  it("cobre exatamente os 48 times do WC_SEED", () => {
    const seedTeams = new Set(
      buildGroupStageMatches().flatMap((m) => [m.homeTeam, m.awayTeam]),
    );
    expect(seedTeams.size).toBe(48);
    for (const team of seedTeams) {
      expect(ESPN_TEAM_ABBR[team], `sem abreviação ESPN para ${team}`).toBeTruthy();
    }
    expect(Object.keys(ESPN_TEAM_ABBR)).toHaveLength(seedTeams.size);
  });

  it("abreviações são únicas", () => {
    const abbrs = Object.values(ESPN_TEAM_ABBR);
    expect(new Set(abbrs).size).toBe(abbrs.length);
  });
});

describe("findSnapshotForMatch", () => {
  const snapshots: LiveSnapshot[] = parseScoreboard(SCOREBOARD_FIXTURE);
  const mexico = {
    espnId: null,
    homeTeam: "México",
    awayTeam: "África do Sul",
    kickoffAt: new Date("2026-06-11T19:00:00Z"),
  };

  it("casa pelo par de abreviações + data", () => {
    const found = findSnapshotForMatch(mexico, snapshots);
    expect(found?.snapshot.espnId).toBe("760415");
    expect(found?.flipped).toBe(false);
  });

  it("detecta mando invertido entre as fontes", () => {
    const found = findSnapshotForMatch(
      { ...mexico, homeTeam: "África do Sul", awayTeam: "México" },
      snapshots,
    );
    expect(found?.snapshot.espnId).toBe("760415");
    expect(found?.flipped).toBe(true);
  });

  it("prefere o espnId já gravado", () => {
    const found = findSnapshotForMatch(
      { ...mexico, espnId: "760415" },
      snapshots,
    );
    expect(found?.snapshot.espnId).toBe("760415");
  });

  it("rejeita kickoff a mais de 12h de distância", () => {
    const found = findSnapshotForMatch(
      { ...mexico, kickoffAt: new Date("2026-06-13T19:00:00Z") },
      snapshots,
    );
    expect(found).toBeNull();
  });

  it("time fora do mapa (jogo criado à mão) → null", () => {
    const found = findSnapshotForMatch(
      { ...mexico, homeTeam: "Time da Firma" },
      snapshots,
    );
    expect(found).toBeNull();
  });
});
