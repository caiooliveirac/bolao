/**
 * Tabela oficial da fase de grupos da Copa 2026 — 72 jogos.
 * Fonte: protótipo reference/bolao-copa.jsx (constante WC_SEED).
 * Horários originais em Brasília (UTC-3); aqui convertidos para UTC
 * na construção do Date — o banco armazena sempre UTC.
 */

export const FLAGS: Record<string, string> = {
  "México": "🇲🇽", "África do Sul": "🇿🇦", "Coreia do Sul": "🇰🇷", "Rep. Tcheca": "🇨🇿",
  "Canadá": "🇨🇦", "Bósnia": "🇧🇦", "Catar": "🇶🇦", "Suíça": "🇨🇭",
  "Brasil": "🇧🇷", "Marrocos": "🇲🇦", "Haiti": "🇭🇹", "Escócia": "🏴󠁧󠁢󠁳󠁣󠁴󠁿",
  "Estados Unidos": "🇺🇸", "Paraguai": "🇵🇾", "Austrália": "🇦🇺", "Turquia": "🇹🇷",
  "Alemanha": "🇩🇪", "Curaçao": "🇨🇼", "C. do Marfim": "🇨🇮", "Equador": "🇪🇨",
  "Holanda": "🇳🇱", "Japão": "🇯🇵", "Suécia": "🇸🇪", "Tunísia": "🇹🇳",
  "Bélgica": "🇧🇪", "Egito": "🇪🇬", "Irã": "🇮🇷", "N. Zelândia": "🇳🇿",
  "Espanha": "🇪🇸", "Cabo Verde": "🇨🇻", "A. Saudita": "🇸🇦", "Uruguai": "🇺🇾",
  "França": "🇫🇷", "Senegal": "🇸🇳", "Iraque": "🇮🇶", "Noruega": "🇳🇴",
  "Argentina": "🇦🇷", "Argélia": "🇩🇿", "Áustria": "🇦🇹", "Jordânia": "🇯🇴",
  "Portugal": "🇵🇹", "RD Congo": "🇨🇩", "Uzbequistão": "🇺🇿", "Colômbia": "🇨🇴",
  "Inglaterra": "🏴󠁧󠁢󠁥󠁮󠁧󠁿", "Croácia": "🇭🇷", "Gana": "🇬🇭", "Panamá": "🇵🇦",
};

export const flag = (name: string): string => FLAGS[name] ?? "🏳️";

/** [rodada, grupo, "dia horaBRT" (junho/2026, UTC-3), mandante, visitante, sede] */
type SeedRow = [number, string, string, string, string, string];

export const WC_SEED: SeedRow[] = [
  [1, "A", "11 16:00", "México", "África do Sul", "Cidade do México"],
  [1, "A", "11 23:00", "Coreia do Sul", "Rep. Tcheca", "Guadalajara"],
  [1, "B", "12 16:00", "Canadá", "Bósnia", "Toronto"],
  [1, "D", "12 22:00", "Estados Unidos", "Paraguai", "Los Angeles"],
  [1, "B", "13 16:00", "Catar", "Suíça", "San Francisco"],
  [1, "C", "13 19:00", "Brasil", "Marrocos", "Nova York/NJ"],
  [1, "C", "13 22:00", "Haiti", "Escócia", "Boston"],
  [1, "D", "14 01:00", "Austrália", "Turquia", "Vancouver"],
  [1, "E", "14 14:00", "Alemanha", "Curaçao", "Houston"],
  [1, "F", "14 17:00", "Holanda", "Japão", "Dallas"],
  [1, "E", "14 20:00", "C. do Marfim", "Equador", "Philadelphia"],
  [1, "F", "14 23:00", "Suécia", "Tunísia", "Monterrey"],
  [1, "H", "15 13:00", "Espanha", "Cabo Verde", "Atlanta"],
  [1, "G", "15 16:00", "Bélgica", "Egito", "Seattle"],
  [1, "H", "15 19:00", "A. Saudita", "Uruguai", "Miami"],
  [1, "G", "15 22:00", "Irã", "N. Zelândia", "Los Angeles"],
  [1, "I", "16 16:00", "França", "Senegal", "Nova York/NJ"],
  [1, "I", "16 19:00", "Iraque", "Noruega", "Boston"],
  [1, "J", "16 22:00", "Argentina", "Argélia", "Kansas City"],
  [1, "J", "17 01:00", "Áustria", "Jordânia", "San Francisco"],
  [1, "K", "17 14:00", "Portugal", "RD Congo", "Houston"],
  [1, "L", "17 17:00", "Inglaterra", "Croácia", "Dallas"],
  [1, "L", "17 20:00", "Gana", "Panamá", "Toronto"],
  [1, "K", "17 23:00", "Uzbequistão", "Colômbia", "Cidade do México"],
  [2, "A", "18 13:00", "Rep. Tcheca", "África do Sul", "Atlanta"],
  [2, "B", "18 16:00", "Suíça", "Bósnia", "Los Angeles"],
  [2, "B", "18 19:00", "Canadá", "Catar", "Vancouver"],
  [2, "A", "18 22:00", "México", "Coreia do Sul", "Guadalajara"],
  [2, "D", "19 16:00", "Estados Unidos", "Austrália", "Seattle"],
  [2, "C", "19 19:00", "Escócia", "Marrocos", "Boston"],
  [2, "C", "19 21:30", "Brasil", "Haiti", "Philadelphia"],
  [2, "D", "20 00:00", "Turquia", "Paraguai", "San Francisco"],
  [2, "F", "20 14:00", "Holanda", "Suécia", "Houston"],
  [2, "E", "20 17:00", "Alemanha", "C. do Marfim", "Toronto"],
  [2, "E", "20 21:00", "Equador", "Curaçao", "Kansas City"],
  [2, "F", "21 01:00", "Tunísia", "Japão", "Monterrey"],
  [2, "H", "21 13:00", "Espanha", "A. Saudita", "Atlanta"],
  [2, "G", "21 16:00", "Bélgica", "Irã", "Los Angeles"],
  [2, "H", "21 19:00", "Uruguai", "Cabo Verde", "Miami"],
  [2, "G", "21 22:00", "N. Zelândia", "Egito", "Vancouver"],
  [2, "J", "22 14:00", "Argentina", "Áustria", "Dallas"],
  [2, "I", "22 18:00", "França", "Iraque", "Philadelphia"],
  [2, "I", "22 21:00", "Noruega", "Senegal", "Nova York/NJ"],
  [2, "J", "23 00:00", "Jordânia", "Argélia", "San Francisco"],
  [2, "K", "23 14:00", "Portugal", "Uzbequistão", "Houston"],
  [2, "L", "23 17:00", "Inglaterra", "Gana", "Boston"],
  [2, "L", "23 20:00", "Panamá", "Croácia", "Toronto"],
  [2, "K", "23 23:00", "Colômbia", "RD Congo", "Guadalajara"],
  [3, "B", "24 16:00", "Suíça", "Canadá", "Vancouver"],
  [3, "B", "24 16:00", "Bósnia", "Catar", "Seattle"],
  [3, "C", "24 19:00", "Escócia", "Brasil", "Miami"],
  [3, "C", "24 19:00", "Marrocos", "Haiti", "Atlanta"],
  [3, "A", "24 22:00", "Rep. Tcheca", "México", "Cidade do México"],
  [3, "A", "24 22:00", "África do Sul", "Coreia do Sul", "Monterrey"],
  [3, "E", "25 17:00", "Curaçao", "C. do Marfim", "Philadelphia"],
  [3, "E", "25 17:00", "Equador", "Alemanha", "Nova York/NJ"],
  [3, "F", "25 20:00", "Japão", "Suécia", "Dallas"],
  [3, "F", "25 20:00", "Tunísia", "Holanda", "Kansas City"],
  [3, "D", "25 23:00", "Turquia", "Estados Unidos", "Los Angeles"],
  [3, "D", "25 23:00", "Paraguai", "Austrália", "San Francisco"],
  [3, "I", "26 16:00", "Noruega", "França", "Boston"],
  [3, "I", "26 16:00", "Senegal", "Iraque", "Toronto"],
  [3, "H", "26 21:00", "Cabo Verde", "A. Saudita", "Houston"],
  [3, "H", "26 21:00", "Uruguai", "Espanha", "Guadalajara"],
  [3, "G", "27 00:00", "Egito", "Irã", "Seattle"],
  [3, "G", "27 00:00", "N. Zelândia", "Bélgica", "Vancouver"],
  [3, "L", "27 18:00", "Panamá", "Inglaterra", "Nova York/NJ"],
  [3, "L", "27 18:00", "Croácia", "Gana", "Philadelphia"],
  [3, "K", "27 20:30", "Colômbia", "Portugal", "Miami"],
  [3, "K", "27 20:30", "RD Congo", "Uzbequistão", "Atlanta"],
  [3, "J", "27 23:00", "Argélia", "Áustria", "Kansas City"],
  [3, "J", "27 23:00", "Jordânia", "Argentina", "Dallas"],
];

export interface GroupStageMatch {
  /** id estável e idempotente: wc01..wc72 */
  id: string;
  round: number;
  group: string;
  homeTeam: string;
  awayTeam: string;
  venue: string;
  /** instante UTC do pontapé inicial */
  kickoffAt: Date;
}

export function buildGroupStageMatches(): GroupStageMatch[] {
  return WC_SEED.map(([round, group, dt, homeTeam, awayTeam, venue], i) => {
    const [day, time] = dt.split(" ");
    return {
      id: `wc${String(i + 1).padStart(2, "0")}`,
      round,
      group,
      homeTeam,
      awayTeam,
      venue,
      kickoffAt: new Date(`2026-06-${day}T${time}:00-03:00`),
    };
  });
}
