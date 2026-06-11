/* ============================================================
   BOLÃO — dados de exemplo + utilitários compartilhados
   entre as duas direções visuais. Exporta tudo em window.
   ============================================================ */

const BZ_FLAGS = {
  "México": "🇲🇽", "África do Sul": "🇿🇦", "Coreia do Sul": "🇰🇷", "Rep. Tcheca": "🇨🇿",
  "Canadá": "🇨🇦", "Bósnia": "🇧🇦", "Brasil": "🇧🇷", "Marrocos": "🇲🇦",
  "Haiti": "🇭🇹", "Escócia": "🏴󠁧󠁢󠁳󠁣󠁴󠁿", "Estados Unidos": "🇺🇸", "Paraguai": "🇵🇾",
  "França": "🇫🇷", "Senegal": "🇸🇳", "Argentina": "🇦🇷", "Argélia": "🇩🇿",
};
const bzFlag = (n) => BZ_FLAGS[n] || "🏳️";

/* próximos jogos reais da tabela (para o hero do login) */
const BZ_NEXT_MATCHES = [
  { home: "México", away: "África do Sul", kickoff: "2026-06-11T16:00:00-03:00", venue: "Cidade do México", group: "A" },
  { home: "Coreia do Sul", away: "Rep. Tcheca", kickoff: "2026-06-11T23:00:00-03:00", venue: "Guadalajara", group: "A" },
  { home: "Canadá", away: "Bósnia", kickoff: "2026-06-12T16:00:00-03:00", venue: "Toronto", group: "B" },
  { home: "Estados Unidos", away: "Paraguai", kickoff: "2026-06-12T22:00:00-03:00", venue: "Los Angeles", group: "D" },
  { home: "Brasil", away: "Marrocos", kickoff: "2026-06-13T19:00:00-03:00", venue: "Nova York/NJ", group: "C" },
];
function bzNextMatch() {
  const now = Date.now();
  return BZ_NEXT_MATCHES.find((m) => new Date(m.kickoff).getTime() > now) || BZ_NEXT_MATCHES[BZ_NEXT_MATCHES.length - 1];
}

function useBzCountdown(iso) {
  const calc = () => {
    const diff = Math.max(0, new Date(iso).getTime() - Date.now());
    return {
      d: Math.floor(diff / 86400000),
      h: Math.floor((diff % 86400000) / 3600000),
      m: Math.floor((diff % 3600000) / 60000),
      s: Math.floor((diff % 60000) / 1000),
      started: diff === 0,
    };
  };
  const [t, setT] = React.useState(calc);
  React.useEffect(() => {
    const id = setInterval(() => setT(calc()), 1000);
    return () => clearInterval(id);
  }, [iso]);
  return t;
}

/* ---------------- avatar: mascotes, camisas, molduras ---------------- */
const BZ_MASCOTS = [
  { id: "craque", emoji: "⚽", name: "Craque" },
  { id: "goleiro", emoji: "🧤", name: "Goleiro" },
  { id: "torcida", emoji: "🥁", name: "Torcida" },
  { id: "tecnico", emoji: "🧢", name: "Técnico" },
  { id: "narrador", emoji: "🎙️", name: "Narrador" },
  { id: "retro", emoji: "🕶️", name: "Retrô" },
  { id: "mascote", emoji: "🦜", name: "Mascote" },
  { id: "iniciais", emoji: null, name: "Iniciais" },
];

const BZ_SHIRTS = [
  { id: "canarinho", c: "#F2C53D" },
  { id: "azul", c: "#3D7BD9" },
  { id: "vermelho", c: "#D95C3D" },
  { id: "verde", c: "#3DA66B" },
  { id: "roxo", c: "#8A6BD9" },
  { id: "laranja", c: "#D9913D" },
  { id: "branco", c: "#EDF2EE" },
  { id: "preto", c: "#1C2420" },
];

/* molduras desbloqueáveis por nível (level = índice do nível mínimo) */
const BZ_FRAMES = [
  { id: "estreante", name: "Estreante", level: 0, grad: "linear-gradient(135deg, #5E6E66, #8FA89A)" },
  { id: "bronze", name: "Reserva", level: 1, grad: "linear-gradient(135deg, #7A4E2A, #C98D55, #8A5A33)" },
  { id: "prata", name: "Titular", level: 2, grad: "linear-gradient(135deg, #7E8E86, #E6EFEA, #93A39B)" },
  { id: "ouro", name: "Capitão", level: 3, grad: "linear-gradient(135deg, #A87716, #F2CE6B, #C2901F)" },
  { id: "neon", name: "Craque", level: 4, grad: "linear-gradient(135deg, #27E08A, #7BF7FF, #27E08A)" },
  { id: "lenda", name: "Lenda", level: 5, grad: "conic-gradient(from 0deg, #F2CE6B, #FF8A5C, #7BF7FF, #8AF2A4, #F2CE6B)" },
];

const BZ_LEVELS = ["Estreante", "Reserva", "Titular", "Capitão", "Craque", "Lenda"];

/* ---------------- badges: catálogo com raridade ---------------- */
const BZ_RARITY = {
  comum: { name: "Comum", color: "#9FB4AA", foil: "linear-gradient(120deg, #6E7E76, #C9D6CF 45%, #6E7E76 60%)" },
  rara: { name: "Rara", color: "#5BA8E8", foil: "linear-gradient(120deg, #2E6FA8, #9FD4FF 45%, #2E6FA8 60%)" },
  epica: { name: "Épica", color: "#A67BE8", foil: "linear-gradient(120deg, #6B43A8, #D4B8FF 45%, #6B43A8 60%)" },
  lendaria: { name: "Lendária", color: "#E8B23A", foil: "linear-gradient(120deg, #A87716, #F8E3A4 45%, #E8B23A 55%, #A87716 70%)" },
};

const BZ_BADGES = [
  { id: "mao", emoji: "🥇", name: "Mão de Ouro", desc: "Acertou um placar exato", rarity: "comum", unlocked: true },
  { id: "chamas", emoji: "🔥", name: "Em Chamas", desc: "3 jogos pontuando em sequência", rarity: "comum", unlocked: true },
  { id: "fiel", emoji: "🎟️", name: "Fiel da Rodada", desc: "Palpitou em todos os jogos da rodada", rarity: "rara", unlocked: true },
  { id: "consistente", emoji: "📈", name: "Consistente", desc: "80% de vencedores certos", rarity: "rara", unlocked: true },
  { id: "zebra", emoji: "🦓", name: "Zebra Hunter", desc: "Acertou um resultado improvável", rarity: "epica", unlocked: false, hint: "Acerte a vitória de um azarão" },
  { id: "artilheiro", emoji: "🎯", name: "Artilheiro", desc: "5 placares exatos", rarity: "epica", unlocked: false, hint: "Faltam 2 placares exatos" },
  { id: "nostradamus", emoji: "🔮", name: "Nostradamus", desc: "Placar exato em jogo decisivo", rarity: "lendaria", unlocked: false, hint: "Acerte o placar de uma final" },
  { id: "matamata", emoji: "👑", name: "Lenda do Mata-Mata", desc: "Pontuou em todo o mata-mata", rarity: "lendaria", unlocked: false, hint: "Disponível na fase final" },
];

/* ---------------- perfil de exemplo ---------------- */
const BZ_PROFILE = {
  name: "Rafa Lima", initials: "RL", levelIdx: 2, points: 62, nextAt: 75,
  streak: 4, best: 5, rank: 3, totalPlayers: 23, exatos: 3, taxa: 78, melhorRodada: 21,
  mascot: "craque", shirt: "#F2C53D",
};

/* timeline (mais recente primeiro) */
const BZ_TIMELINE = [
  { type: "streak", label: "Sequência de 4 jogos pontuando", emoji: "🔥" },
  {
    type: "match", home: "México", away: "África do Sul", real: [2, 1], pred: [2, 1],
    status: "exact", pts: 10, rows: [["ok", "Placar exato", "+10"], ["ok", "Vencedor", ""]],
  },
  {
    type: "match", home: "Coreia do Sul", away: "Rep. Tcheca", real: [0, 2], pred: [0, 2],
    status: "exact", pts: 10, rows: [["ok", "Placar exato", "+10"], ["ok", "Vencedor", ""]],
  },
  { type: "levelup", label: "Subiu para Titular", emoji: "⬆️" },
  {
    type: "match", home: "Canadá", away: "Bósnia", real: [2, 0], pred: [1, 0],
    status: "winner", pts: 6, rows: [["ok", "Vencedor", "+5"], ["ok", "Proximidade", "+1"], ["no", "Placar exato", ""]],
  },
  {
    type: "match", home: "Haiti", away: "Escócia", real: [0, 1], pred: [2, 1],
    status: "miss", pts: 0, rows: [["no", "Vencedor", ""], ["no", "Placar exato", ""]],
  },
];

/* palpites da galera no card encerrado */
const BZ_OTHERS = [
  { name: "Bea", p: "1×1", pts: 1 },
  { name: "Dudu", p: "2×0", pts: 6 },
  { name: "Marina", p: "3×1", pts: 6 },
];

/* ---------------- confete (uma rajada, roda no mount) ---------------- */
function BzConfetti({ colors = ["#E8B23A", "#F2CE6B", "#8AF2A4"], n = 16 }) {
  const pieces = React.useMemo(() =>
    Array.from({ length: n }, (_, i) => ({
      left: 6 + (i * 88) / n + (i % 3) * 2,
      delay: (i % 5) * 0.12,
      dur: 1.6 + (i % 4) * 0.3,
      size: 5 + (i % 3) * 2,
      color: colors[i % colors.length],
      rot: (i % 2 ? 1 : -1) * (180 + i * 24),
    })), []);
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: 5 }} aria-hidden="true">
      {pieces.map((p, i) => (
        <span key={i} style={{
          position: "absolute", left: `${p.left}%`, top: -10,
          width: p.size, height: p.size * 1.6, background: p.color, borderRadius: 1,
          opacity: 0,
          animation: `bz-confetti ${p.dur}s ${p.delay}s cubic-bezier(.3,.6,.6,1) forwards`,
          "--rot": `${p.rot}deg`,
        }}></span>
      ))}
    </div>
  );
}

/* avatar genérico: figurinha circular com moldura por nível */
function BzAvatar({ size = 56, mascot = "craque", shirt = "#F2C53D", initials = "RL", frameIdx = 2, ring = 3, style = {} }) {
  const frame = BZ_FRAMES[Math.min(frameIdx, BZ_FRAMES.length - 1)];
  const m = BZ_MASCOTS.find((x) => x.id === mascot) || BZ_MASCOTS[0];
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", padding: ring,
      background: frame.grad, flexShrink: 0,
      boxShadow: `0 2px ${size / 6}px rgba(0,0,0,.45)`, ...style,
    }}>
      <div style={{
        width: "100%", height: "100%", borderRadius: "50%", background: shirt,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: size * 0.46, lineHeight: 1, overflow: "hidden",
        border: "2px solid rgba(255,255,255,.65)", boxSizing: "border-box",
        fontFamily: "'Archivo', sans-serif", fontWeight: 800,
        color: "rgba(10,20,16,.85)", letterSpacing: "-0.02em",
      }}>
        {m.emoji ? <span style={{ transform: "translateY(1px)" }}>{m.emoji}</span> : <span style={{ fontSize: size * 0.34 }}>{initials}</span>}
      </div>
    </div>
  );
}

Object.assign(window, {
  BZ_FLAGS, bzFlag, BZ_NEXT_MATCHES, bzNextMatch, useBzCountdown,
  BZ_MASCOTS, BZ_SHIRTS, BZ_FRAMES, BZ_LEVELS, BZ_RARITY, BZ_BADGES,
  BZ_PROFILE, BZ_TIMELINE, BZ_OTHERS, BzConfetti, BzAvatar,
});
