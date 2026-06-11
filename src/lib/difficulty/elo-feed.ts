/**
 * Feed de ratings — eloratings.net (World Football Elo Ratings).
 *
 * O site publica TSVs estáticos sem autenticação: World.tsv traz uma
 * linha por seleção no formato [rank, rankAnterior, código, rating, …],
 * com códigos de 2 letras definidos em en.teams.tsv. O Elo de seleções
 * é a referência com melhor poder preditivo documentado (é a base de
 * vários modelos de aposta/pesquisa); o provider 2 (SPEC §5) converte a
 * diferença de rating em probabilidades 1X2. Módulo puro — o acesso a
 * rede/banco fica em elo-sync.ts.
 */

export const ELO_RATINGS_URL = "https://eloratings.net/World.tsv";

/**
 * Código eloratings.net de cada um dos 48 classificados, indexado pelo
 * nome em português usado no WC_SEED. Atenção aos não-ISO: Inglaterra é
 * EN e Escócia é SQ.
 */
export const ELO_TEAM_CODES: Record<string, string> = {
  "México": "MX",
  "África do Sul": "ZA",
  "Coreia do Sul": "KR",
  "Rep. Tcheca": "CZ",
  "Canadá": "CA",
  "Bósnia": "BA",
  "Catar": "QA",
  "Suíça": "CH",
  "Brasil": "BR",
  "Marrocos": "MA",
  "Haiti": "HT",
  "Escócia": "SQ",
  "Estados Unidos": "US",
  "Paraguai": "PY",
  "Austrália": "AU",
  "Turquia": "TR",
  "Alemanha": "DE",
  "Curaçao": "CW",
  "C. do Marfim": "CI",
  "Equador": "EC",
  "Holanda": "NL",
  "Japão": "JP",
  "Suécia": "SE",
  "Tunísia": "TN",
  "Bélgica": "BE",
  "Egito": "EG",
  "Irã": "IR",
  "N. Zelândia": "NZ",
  "Espanha": "ES",
  "Cabo Verde": "CV",
  "A. Saudita": "SA",
  "Uruguai": "UY",
  "França": "FR",
  "Senegal": "SN",
  "Iraque": "IQ",
  "Noruega": "NO",
  "Argentina": "AR",
  "Argélia": "DZ",
  "Áustria": "AT",
  "Jordânia": "JO",
  "Portugal": "PT",
  "RD Congo": "CD",
  "Uzbequistão": "UZ",
  "Colômbia": "CO",
  "Inglaterra": "EN",
  "Croácia": "HR",
  "Gana": "GH",
  "Panamá": "PA",
};

/** Linhas do World.tsv → Map código → rating. Linha malformada é ignorada. */
export function parseWorldTsv(tsv: string): Map<string, number> {
  const byCode = new Map<string, number>();
  for (const line of tsv.split("\n")) {
    const cols = line.split("\t");
    if (cols.length < 4) continue;
    const code = cols[2]?.trim();
    const rating = Number(cols[3]);
    if (!code || !Number.isFinite(rating)) continue;
    byCode.set(code, rating);
  }
  return byCode;
}

/** Ratings indexados pelo nome do time no bolão; sem linha no feed → fora. */
export function ratingsByTeamName(
  byCode: Map<string, number>,
): Map<string, number> {
  const byTeam = new Map<string, number>();
  for (const [teamName, code] of Object.entries(ELO_TEAM_CODES)) {
    const rating = byCode.get(code);
    if (rating != null) byTeam.set(teamName, rating);
  }
  return byTeam;
}
