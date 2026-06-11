/**
 * Elos competitivos por percentil (DECISIONS.md #24). Diferente dos
 * níveis fixos por pontos, o elo é RELATIVO à classificação geral: as
 * cotas são frações do total de ranqueados, então sempre há gente em
 * todo elo (com 7+ ranqueados) e o líder é sempre Grão-Mestre. Módulo
 * puro — recebe as linhas já ordenadas de computeStandings.
 */

export interface Tier {
  id: string;
  name: string;
  icon: string;
  /** cor de destaque (inline style — fora da paleta utilitária) */
  color: string;
  /** fração-alvo dos ranqueados */
  share: number;
}

/** Topo → base. Pirâmide: elos altos são raros, a base é larga. */
export const TIERS: Tier[] = [
  { id: "grao-mestre", name: "Grão-Mestre", icon: "👑", color: "#FF6B5E", share: 0.04 },
  { id: "mestre", name: "Mestre", icon: "🔱", color: "#C084FC", share: 0.08 },
  { id: "diamante", name: "Diamante", icon: "💎", color: "#7DD3FC", share: 0.13 },
  { id: "platina", name: "Platina", icon: "🛡️", color: "#67E8C8", share: 0.18 },
  { id: "ouro", name: "Ouro", icon: "🥇", color: "#F0C24B", share: 0.22 },
  { id: "prata", name: "Prata", icon: "🥈", color: "#C8D0CC", share: 0.2 },
  { id: "bronze", name: "Bronze", icon: "🥉", color: "#B07A4A", share: 0.15 },
];

interface RankedRow {
  userId: string;
  /** posição com empate compartilhado (computeStandings) */
  position: number;
  played: number;
}

/**
 * Cotas exatas por elo: max(1, round(share×n)) ajustado para somar n —
 * o excesso sai dos elos mais cheios, o déficit cai no Bronze. Com
 * n < 7 não dá para ocupar todos: preenche do topo (1º é Grão-Mestre,
 * 2º é Mestre, …).
 */
export function tierQuotas(n: number): number[] {
  if (n <= 0) return TIERS.map(() => 0);
  if (n <= TIERS.length) return TIERS.map((_, i) => (i < n ? 1 : 0));

  const quotas = TIERS.map((t) => Math.max(1, Math.round(t.share * n)));
  let sum = quotas.reduce((a, b) => a + b, 0);
  while (sum > n) {
    let k = 0;
    for (let i = 1; i < quotas.length; i++) {
      if (quotas[i] > quotas[k]) k = i;
    }
    quotas[k] -= 1;
    sum -= 1;
  }
  if (sum < n) quotas[quotas.length - 1] += n - sum;
  return quotas;
}

/**
 * Distribui os elos de cima para baixo sobre as linhas JÁ ordenadas do
 * ranking geral. Empates (mesma position) compartilham o elo de quem
 * abre o grupo — podem transbordar a cota e esvaziar elos de baixo.
 * Quem ainda não pontuou em jogo nenhum (played = 0) fica sem elo
 * (null, "em posicionamento") e fora da conta.
 */
export function assignTiers(rows: RankedRow[]): Map<string, Tier | null> {
  const out = new Map<string, Tier | null>();
  const ranked = rows.filter((r) => r.played > 0);
  for (const r of rows) {
    if (r.played === 0) out.set(r.userId, null);
  }

  const quotas = tierQuotas(ranked.length);
  let tierIndex = 0;
  let usedInTier = 0;
  let i = 0;
  while (i < ranked.length) {
    let j = i;
    while (j < ranked.length && ranked[j].position === ranked[i].position) j++;
    const group = ranked.slice(i, j);

    while (tierIndex < TIERS.length - 1 && usedInTier >= quotas[tierIndex]) {
      tierIndex += 1;
      usedInTier = 0;
    }
    for (const r of group) out.set(r.userId, TIERS[tierIndex]);
    usedInTier += group.length;
    i = j;
  }
  return out;
}
