import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Trophy, Lock, Check, X, Shield, LogOut, RefreshCw, Calendar,
  Download, Trash2, ChevronDown, ChevronUp, Settings, Star, Pencil
} from "lucide-react";

/* ============================================================
   BOLÃO DA COPA 2026 — direção visual "ÁLBUM 26"
   Figurinhas holográficas em noite de estádio: verde profundo,
   foil holo, recorte branco de cromo, Archivo 900 itálico +
   Chakra Petch (LED). Lógica original preservada.
   ============================================================ */

const C = {
  night: "#0A1812", pitch: "#11251A", pitch2: "#16301F", line: "#27543A",
  light: "#F4F7F2", dim: "#93AC9E", gold: "#F2CE6B", gold2: "#E8B23A",
  red: "#E06A4A", green: "#46B878", blue: "#5BA8E8",
};
const HOLO = "linear-gradient(115deg, #E8B23A, #FF8A5C 22%, #7BF7FF 48%, #8AF2A4 68%, #E8B23A 90%)";
const FOIL_NEUTRAL = "linear-gradient(135deg, #27543A, #3E7A55, #27543A)";
const F_DISPLAY = "'Archivo', 'Arial Narrow', sans-serif";
const F_NUM = "'Chakra Petch', 'Courier New', monospace";
const F_BODY = "'Archivo', system-ui, sans-serif";

const GLOBAL_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Archivo:ital,wght@0,400;0,600;0,700;0,800;0,900;1,700;1,900&family=Chakra+Petch:wght@500;700&display=swap');
* { -webkit-tap-highlight-color: transparent; }
button:focus-visible, input:focus-visible { outline: 2px solid ${C.gold}; outline-offset: 2px; }
@keyframes bz-in      { from { opacity: 0; transform: translateY(14px); } }
@keyframes bz-pop     { from { opacity: 0; transform: scale(.85); } }
@keyframes bz-grow    { from { width: 0; } }
@keyframes bz-flipin  { from { transform: rotateX(88deg); opacity: 0; } }
@keyframes bz-stampk  { 0% { transform: scale(1.7) rotate(-7deg); opacity: 0; }
                        55% { transform: scale(.94) rotate(2deg); opacity: 1; }
                        100% { transform: scale(1) rotate(0deg); } }
@keyframes bz-rowk    { from { opacity: 0; transform: translateX(-12px); } }
@keyframes bz-confetti{ 0% { opacity: 0; transform: translateY(0) rotate(0deg); }
                        10% { opacity: 1; } 80% { opacity: 1; }
                        100% { opacity: 0; transform: translateY(380px) rotate(var(--rot, 240deg)); } }
@keyframes bz-toastk  { 0% { transform: translateY(-130%); opacity: 0; }
                        65% { transform: translateY(3%); opacity: 1; }
                        100% { transform: translateY(0); opacity: 1; } }
@keyframes bz-sweepk  { from { transform: translateX(-150%) skewX(-18deg); }
                        to   { transform: translateX(350%) skewX(-18deg); } }
@keyframes bz-foilk   { from { background-position: 0% 0; } to { background-position: 300% 0; } }
@keyframes bz-flamek  { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.18); } }
@keyframes bz-pulsek  { 0%, 100% { filter: drop-shadow(0 0 2px rgba(242,206,107,.2)); }
                        50% { filter: drop-shadow(0 0 12px rgba(242,206,107,.5)); } }
@keyframes bz-medalk  { from { transform: rotateY(190deg) scale(.6); opacity: 0; } }
.bz-in       { animation: bz-in .55s cubic-bezier(.2,.7,.3,1) both; }
.bz-in-pop   { animation: bz-pop .5s cubic-bezier(.34,1.45,.5,1) both; }
.bz-grow     { animation: bz-grow 1.1s .35s cubic-bezier(.2,.7,.2,1) both; }
.bz-flip     { animation: bz-flipin .55s cubic-bezier(.2,.8,.3,1.15) both; transform-origin: 50% 100%; }
.bz-stamp    { animation: bz-stampk .45s cubic-bezier(.2,.8,.3,1) both; }
.bz-row      { animation: bz-rowk .5s ease-out both; }
.bz-toastin  { animation: bz-toastk .65s cubic-bezier(.2,.8,.25,1) both; }
.bz-foil     { animation: bz-foilk 4.5s linear infinite; }
.bz-flame    { animation: bz-flamek 1.6s ease-in-out infinite; display: inline-block; }
.bz-framepulse { animation: bz-pulsek 3s ease-in-out infinite; border-radius: 50%; }
.bz-medalflip  { animation: bz-medalk .8s .3s cubic-bezier(.2,.8,.3,1) both; }
.bz-shine    { position: absolute; top: 0; bottom: 0; left: 0; width: 45%; pointer-events: none;
               background: linear-gradient(105deg, transparent, rgba(255,255,255,.16), transparent);
               animation: bz-sweepk 1.6s .5s ease-in-out both; }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
`;

/* ---------------- storage helpers (NÃO ALTERAR) ---------------- */
async function sGet(key, shared = true, fallback = null) {
  try {
    const r = await window.storage.get(key, shared);
    return r ? JSON.parse(r.value) : fallback;
  } catch {
    return fallback;
  }
}
async function sSet(key, value, shared = true) {
  try {
    await window.storage.set(key, JSON.stringify(value), shared);
    return true;
  } catch (e) {
    console.error("storage set", e);
    return false;
  }
}

/* ---------------- pontuação (lógica original) ---------------- */
function scorePrediction(pred, match) {
  if (!match.finished || !pred) return null;
  const ph = pred.h, pa = pred.a, mh = match.scoreHome, ma = match.scoreAway;
  const exact = ph === mh && pa === ma;
  const sign = (a, b) => (a > b ? 1 : a < b ? -1 : 0);
  const winnerOk = sign(ph, pa) === sign(mh, ma);
  const diffOk = ph - pa === mh - ma;
  const dist = Math.abs(ph - mh) + Math.abs(pa - ma);
  let base = 0;
  if (exact) base = 10;
  else if (winnerOk && diffOk) base = 7;
  else if (winnerOk) base = 5;
  const bonus = exact ? 0 : Math.max(0, 2 - dist);
  return { total: base + bonus, base, bonus, exact, winnerOk, diffOk, dist };
}

const FLAGS = {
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
const flag = (name) => FLAGS[name] || "🏳️";

// [rodada, grupo, "dia horaBRT", mandante, visitante, sede]
const WC_SEED = [
  [1,"A","11 16:00","México","África do Sul","Cidade do México"],
  [1,"A","11 23:00","Coreia do Sul","Rep. Tcheca","Guadalajara"],
  [1,"B","12 16:00","Canadá","Bósnia","Toronto"],
  [1,"D","12 22:00","Estados Unidos","Paraguai","Los Angeles"],
  [1,"B","13 16:00","Catar","Suíça","San Francisco"],
  [1,"C","13 19:00","Brasil","Marrocos","Nova York/NJ"],
  [1,"C","13 22:00","Haiti","Escócia","Boston"],
  [1,"D","14 01:00","Austrália","Turquia","Vancouver"],
  [1,"E","14 14:00","Alemanha","Curaçao","Houston"],
  [1,"F","14 17:00","Holanda","Japão","Dallas"],
  [1,"E","14 20:00","C. do Marfim","Equador","Philadelphia"],
  [1,"F","14 23:00","Suécia","Tunísia","Monterrey"],
  [1,"H","15 13:00","Espanha","Cabo Verde","Atlanta"],
  [1,"G","15 16:00","Bélgica","Egito","Seattle"],
  [1,"H","15 19:00","A. Saudita","Uruguai","Miami"],
  [1,"G","15 22:00","Irã","N. Zelândia","Los Angeles"],
  [1,"I","16 16:00","França","Senegal","Nova York/NJ"],
  [1,"I","16 19:00","Iraque","Noruega","Boston"],
  [1,"J","16 22:00","Argentina","Argélia","Kansas City"],
  [1,"J","17 01:00","Áustria","Jordânia","San Francisco"],
  [1,"K","17 14:00","Portugal","RD Congo","Houston"],
  [1,"L","17 17:00","Inglaterra","Croácia","Dallas"],
  [1,"L","17 20:00","Gana","Panamá","Toronto"],
  [1,"K","17 23:00","Uzbequistão","Colômbia","Cidade do México"],
  [2,"A","18 13:00","Rep. Tcheca","África do Sul","Atlanta"],
  [2,"B","18 16:00","Suíça","Bósnia","Los Angeles"],
  [2,"B","18 19:00","Canadá","Catar","Vancouver"],
  [2,"A","18 22:00","México","Coreia do Sul","Guadalajara"],
  [2,"D","19 16:00","Estados Unidos","Austrália","Seattle"],
  [2,"C","19 19:00","Escócia","Marrocos","Boston"],
  [2,"C","19 21:30","Brasil","Haiti","Philadelphia"],
  [2,"D","20 00:00","Turquia","Paraguai","San Francisco"],
  [2,"F","20 14:00","Holanda","Suécia","Houston"],
  [2,"E","20 17:00","Alemanha","C. do Marfim","Toronto"],
  [2,"E","20 21:00","Equador","Curaçao","Kansas City"],
  [2,"F","21 01:00","Tunísia","Japão","Monterrey"],
  [2,"H","21 13:00","Espanha","A. Saudita","Atlanta"],
  [2,"G","21 16:00","Bélgica","Irã","Los Angeles"],
  [2,"H","21 19:00","Uruguai","Cabo Verde","Miami"],
  [2,"G","21 22:00","N. Zelândia","Egito","Vancouver"],
  [2,"J","22 14:00","Argentina","Áustria","Dallas"],
  [2,"I","22 18:00","França","Iraque","Philadelphia"],
  [2,"I","22 21:00","Noruega","Senegal","Nova York/NJ"],
  [2,"J","23 00:00","Jordânia","Argélia","San Francisco"],
  [2,"K","23 14:00","Portugal","Uzbequistão","Houston"],
  [2,"L","23 17:00","Inglaterra","Gana","Boston"],
  [2,"L","23 20:00","Panamá","Croácia","Toronto"],
  [2,"K","23 23:00","Colômbia","RD Congo","Guadalajara"],
  [3,"B","24 16:00","Suíça","Canadá","Vancouver"],
  [3,"B","24 16:00","Bósnia","Catar","Seattle"],
  [3,"C","24 19:00","Escócia","Brasil","Miami"],
  [3,"C","24 19:00","Marrocos","Haiti","Atlanta"],
  [3,"A","24 22:00","Rep. Tcheca","México","Cidade do México"],
  [3,"A","24 22:00","África do Sul","Coreia do Sul","Monterrey"],
  [3,"E","25 17:00","Curaçao","C. do Marfim","Philadelphia"],
  [3,"E","25 17:00","Equador","Alemanha","Nova York/NJ"],
  [3,"F","25 20:00","Japão","Suécia","Dallas"],
  [3,"F","25 20:00","Tunísia","Holanda","Kansas City"],
  [3,"D","25 23:00","Turquia","Estados Unidos","Los Angeles"],
  [3,"D","25 23:00","Paraguai","Austrália","San Francisco"],
  [3,"I","26 16:00","Noruega","França","Boston"],
  [3,"I","26 16:00","Senegal","Iraque","Toronto"],
  [3,"H","26 21:00","Cabo Verde","A. Saudita","Houston"],
  [3,"H","26 21:00","Uruguai","Espanha","Guadalajara"],
  [3,"G","27 00:00","Egito","Irã","Seattle"],
  [3,"G","27 00:00","N. Zelândia","Bélgica","Vancouver"],
  [3,"L","27 18:00","Panamá","Inglaterra","Nova York/NJ"],
  [3,"L","27 18:00","Croácia","Gana","Philadelphia"],
  [3,"K","27 20:30","Colômbia","Portugal","Miami"],
  [3,"K","27 20:30","RD Congo","Uzbequistão","Atlanta"],
  [3,"J","27 23:00","Argélia","Áustria","Kansas City"],
  [3,"J","27 23:00","Jordânia","Argentina","Dallas"],
];

function buildSeedMatches() {
  return WC_SEED.map(([r, g, dt, home, away, venue], i) => {
    const [day, time] = dt.split(" ");
    return {
      id: `wc${String(i + 1).padStart(2, "0")}`,
      round: r, group: g, home, away, venue,
      kickoff: `2026-06-${day}T${time}:00-03:00`,
      finished: false, scoreHome: null, scoreAway: null,
    };
  });
}

const LEVELS = ["Estreante", "Reserva", "Titular", "Capitão", "Craque", "Lenda"];
function levelInfo(points) {
  const idx = Math.min(LEVELS.length - 1, Math.floor(points / 25));
  const cur = idx * 25, next = (idx + 1) * 25;
  const pct = idx === LEVELS.length - 1 ? 100 : ((points - cur) / (next - cur)) * 100;
  return { name: LEVELS[idx], idx, pct, next };
}

/* ---------------- avatar: mascotes, camisas, molduras ---------------- */
const MASCOTS = [
  { id: "craque", emoji: "⚽", name: "Craque" },
  { id: "goleiro", emoji: "🧤", name: "Goleiro" },
  { id: "torcida", emoji: "🥁", name: "Torcida" },
  { id: "tecnico", emoji: "🧢", name: "Técnico" },
  { id: "narrador", emoji: "🎙️", name: "Narrador" },
  { id: "retro", emoji: "🕶️", name: "Retrô" },
  { id: "mascote", emoji: "🦜", name: "Mascote" },
  { id: "iniciais", emoji: null, name: "Iniciais" },
];
const SHIRTS = ["#F2C53D", "#3D7BD9", "#D95C3D", "#3DA66B", "#8A6BD9", "#D9913D", "#EDF2EE", "#1C2420"];
const FRAMES = [
  { id: "estreante", name: "Estreante", grad: "linear-gradient(135deg, #5E6E66, #8FA89A)" },
  { id: "bronze", name: "Reserva", grad: "linear-gradient(135deg, #7A4E2A, #C98D55, #8A5A33)" },
  { id: "prata", name: "Titular", grad: "linear-gradient(135deg, #7E8E86, #E6EFEA, #93A39B)" },
  { id: "ouro", name: "Capitão", grad: "linear-gradient(135deg, #A87716, #F2CE6B, #C2901F)" },
  { id: "neon", name: "Craque", grad: "linear-gradient(135deg, #27E08A, #7BF7FF, #27E08A)" },
  { id: "lenda", name: "Lenda", grad: "conic-gradient(from 0deg, #F2CE6B, #FF8A5C, #7BF7FF, #8AF2A4, #F2CE6B)" },
];
const DEFAULT_AVATAR = { mascot: "craque", shirt: "#F2C53D" };
const initialsOf = (name) => (name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

/* ---------------- badges: catálogo com raridade ---------------- */
const RARITY = {
  comum: { name: "Comum", color: "#9FB4AA", foil: "linear-gradient(120deg, #6E7E76, #C9D6CF 45%, #6E7E76 60%)" },
  rara: { name: "Rara", color: "#5BA8E8", foil: "linear-gradient(120deg, #2E6FA8, #9FD4FF 45%, #2E6FA8 60%)" },
  epica: { name: "Épica", color: "#A67BE8", foil: "linear-gradient(120deg, #6B43A8, #D4B8FF 45%, #6B43A8 60%)" },
  lendaria: { name: "Lendária", color: "#F2CE6B", foil: "linear-gradient(120deg, #A87716, #F8E3A4 45%, #E8B23A 55%, #A87716 70%)" },
};
const BADGE_DEFS = [
  { id: "mao", emoji: "🥇", name: "Mão de Ouro", desc: "Acertou um placar exato", rarity: "comum", hint: "Acerte um placar exato" },
  { id: "chamas", emoji: "🔥", name: "Em Chamas", desc: "3 jogos pontuando em sequência", rarity: "comum", hint: "Pontue em 3 jogos seguidos" },
  { id: "fiel", emoji: "🎟️", name: "Fiel da Rodada", desc: "Palpitou em toda uma rodada", rarity: "rara", hint: "Palpite em todos os jogos de uma rodada" },
  { id: "consistente", emoji: "📈", name: "Consistente", desc: "80%+ de vencedores certos", rarity: "rara", hint: "Acerte o vencedor em 80% dos jogos (mín. 5)" },
  { id: "zebra", emoji: "🦓", name: "Zebra Hunter", desc: "Acertou quando a maioria errou", rarity: "epica", hint: "Acerte um resultado que a maioria errou" },
  { id: "artilheiro", emoji: "🎯", name: "Artilheiro", desc: "5 placares exatos", rarity: "epica", hint: "Acerte 5 placares exatos" },
  { id: "nostradamus", emoji: "🔮", name: "Nostradamus", desc: "Placar exato no mata-mata", rarity: "lendaria", hint: "Acerte um placar exato no mata-mata" },
  { id: "matamata", emoji: "👑", name: "Lenda do Mata-Mata", desc: "Pontuou em 5 jogos do mata-mata", rarity: "lendaria", hint: "Pontue em 5 jogos do mata-mata" },
];

/* ---------------- estatísticas + badges + eventos de timeline ---------------- */
function computeStats(email, matches, predictions) {
  const preds = predictions[email] || {};
  const finished = matches
    .filter((m) => m.finished)
    .sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));
  let total = 0, exacts = 0, winners = 0, played = 0, streak = 0, bestStreak = 0, lastLevel = 0;
  const rows = [], events = [], roundPts = {};
  for (const m of finished) {
    const p = preds[m.id];
    const s = scorePrediction(p, m);
    if (p) played++;
    if (s) {
      total += s.total;
      if (s.exact) exacts++;
      if (s.winnerOk) winners++;
      if (s.total > 0) {
        streak++;
        bestStreak = Math.max(bestStreak, streak);
        if (streak === 3) events.push({ type: "streak", label: "Sequência de 3 jogos pontuando", emoji: "🔥" });
      } else streak = 0;
      const rk = m.round || 0;
      roundPts[rk] = (roundPts[rk] || 0) + s.total;
      rows.push({ match: m, pred: p, score: s });
      events.push({ type: "match", match: m, pred: p, score: s });
      const lv = Math.min(LEVELS.length - 1, Math.floor(total / 25));
      if (lv > lastLevel) { events.push({ type: "levelup", label: `Subiu para ${LEVELS[lv]}`, emoji: "⬆️" }); lastLevel = lv; }
    } else if (p === undefined && m.finished) {
      streak = 0;
    }
  }
  const taxa = played > 0 ? Math.round((winners / played) * 100) : 0;
  const melhorRodada = Object.values(roundPts).length ? Math.max(...Object.values(roundPts)) : 0;
  /* regras das badges */
  const fiel = [1, 2, 3].some((r) => {
    const ms = matches.filter((m) => m.round === r);
    return ms.length > 0 && ms.every((m) => preds[m.id]);
  });
  const zebra = finished.some((m) => {
    const s = scorePrediction(preds[m.id], m);
    if (!s || !s.winnerOk) return false;
    const others = Object.entries(predictions).filter(([em, ps]) => em !== email && ps[m.id]);
    if (others.length < 2) return false;
    const ok = others.filter(([, ps]) => { const os = scorePrediction(ps[m.id], m); return os && os.winnerOk; }).length;
    return ok / others.length < 0.5;
  });
  const ko = finished.filter((m) => !m.group);
  const nostradamus = ko.some((m) => { const s = scorePrediction(preds[m.id], m); return s && s.exact; });
  const koScored = ko.filter((m) => { const s = scorePrediction(preds[m.id], m); return s && s.total > 0; }).length;
  const unlockedFlags = {
    mao: exacts >= 1, chamas: bestStreak >= 3, fiel,
    consistente: played >= 5 && winners / played >= 0.8,
    zebra, artilheiro: exacts >= 5, nostradamus, matamata: koScored >= 5,
  };
  const badgeStates = BADGE_DEFS.map((b) => ({ ...b, unlocked: !!unlockedFlags[b.id] }));
  return {
    total, exacts, winners, played, streak, bestStreak, taxa, melhorRodada,
    rows, events, badgeStates, badges: badgeStates.filter((b) => b.unlocked),
  };
}


/* ============================================================
   PARTE 2 — átomos visuais + card de jogo + toast de badge
   ============================================================ */

function Disp({ children, size = 18, color = C.light, style = {} }) {
  return <span style={{ fontFamily: F_DISPLAY, fontWeight: 900, fontStyle: "italic", fontSize: size, color, textTransform: "uppercase", letterSpacing: "-0.01em", lineHeight: 1.05, ...style }}>{children}</span>;
}

function Num({ v, size = 40, color = C.light, glow = true, style = {} }) {
  return (
    <span style={{
      fontFamily: F_NUM, fontWeight: 700, fontSize: size, lineHeight: 1, color,
      fontVariantNumeric: "tabular-nums",
      textShadow: glow ? `0 0 ${Math.round(size * 0.8)}px ${color === C.light ? "rgba(244,247,242,.4)" : "rgba(242,206,107,.5)"}` : "none",
      ...style,
    }}>{v}</span>
  );
}

function Pill({ children, color = C.dim, bg = "rgba(10,24,18,.6)", border }) {
  return (
    <span style={{
      fontFamily: F_BODY, fontSize: 10, fontWeight: 700, letterSpacing: "0.1em",
      textTransform: "uppercase", color, background: bg,
      border: `1px solid ${border || C.line}`, borderRadius: 999, padding: "4px 11px",
      display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap",
    }}>{children}</span>
  );
}

/* figurinha: recorte branco + foil */
function Sticker({ children, foil = HOLO, tilt = 0, radius = 14, animate = false, style = {} }) {
  return (
    <div className={animate ? "bz-foil" : ""} style={{ transform: tilt ? `rotate(${tilt}deg)` : "none", borderRadius: radius + 6, padding: 3, background: foil, backgroundSize: "300% 100%", boxShadow: "0 10px 28px rgba(0,0,0,.45)", ...style }}>
      <div style={{ borderRadius: radius + 3, padding: 3, background: "#F4F7F2" }}>
        <div style={{ borderRadius: radius, overflow: "hidden", position: "relative" }}>{children}</div>
      </div>
    </div>
  );
}

function Avatar({ user, points = 0, size = 44, ring = 3, style = {} }) {
  const av = (user && user.avatar) || DEFAULT_AVATAR;
  const frame = FRAMES[levelInfo(points).idx];
  const m = MASCOTS.find((x) => x.id === av.mascot) || MASCOTS[0];
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", padding: ring, background: frame.grad, flexShrink: 0, boxShadow: `0 2px ${size / 6}px rgba(0,0,0,.45)`, ...style }}>
      <div style={{
        width: "100%", height: "100%", borderRadius: "50%", background: av.shirt,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: size * 0.46, lineHeight: 1, overflow: "hidden", boxSizing: "border-box",
        border: "2px solid rgba(255,255,255,.65)", fontFamily: F_BODY, fontWeight: 800,
        color: "rgba(10,20,16,.85)",
      }}>
        {m.emoji ? <span style={{ transform: "translateY(1px)" }}>{m.emoji}</span> : <span style={{ fontSize: size * 0.32 }}>{initialsOf(user && user.name)}</span>}
      </div>
    </div>
  );
}

function Confetti({ n = 14 }) {
  const colors = ["#F2CE6B", "#7BF7FF", "#8AF2A4"];
  const pieces = useMemo(() => Array.from({ length: n }, (_, i) => ({
    left: 6 + (i * 88) / n + (i % 3) * 2, delay: (i % 5) * 0.12, dur: 1.6 + (i % 4) * 0.3,
    size: 5 + (i % 3) * 2, color: colors[i % 3], rot: (i % 2 ? 1 : -1) * (180 + i * 24),
  })), [n]);
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: 5 }} aria-hidden="true">
      {pieces.map((p, i) => (
        <span key={i} style={{
          position: "absolute", left: `${p.left}%`, top: -10, width: p.size, height: p.size * 1.6,
          background: p.color, borderRadius: 1, opacity: 0, "--rot": `${p.rot}deg`,
          animation: `bz-confetti ${p.dur}s ${p.delay}s cubic-bezier(.3,.6,.6,1) forwards`,
        }}></span>
      ))}
    </div>
  );
}

function useCountdown(iso) {
  const calc = () => {
    const diff = Math.max(0, new Date(iso).getTime() - Date.now());
    return { d: Math.floor(diff / 86400000), h: Math.floor((diff % 86400000) / 3600000), m: Math.floor((diff % 3600000) / 60000), s: Math.floor((diff % 60000) / 1000) };
  };
  const [t, setT] = useState(calc);
  useEffect(() => { const id = setInterval(() => setT(calc()), 1000); return () => clearInterval(id); }, [iso]);
  return t;
}

function fmtKick(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) +
    " · " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function Stepper({ value, onChange, disabled }) {
  const btn = (d, label) => (
    <button onClick={() => onChange(Math.max(0, Math.min(15, value + d)))} disabled={disabled} aria-label={d > 0 ? "Aumentar" : "Diminuir"} style={{
      width: 48, height: 32, display: "flex", alignItems: "center", justifyContent: "center",
      background: disabled ? "transparent" : C.pitch2, color: disabled ? C.line : C.light,
      border: `1px solid ${C.line}`, borderRadius: 10, cursor: disabled ? "default" : "pointer",
      fontFamily: F_NUM, fontSize: 15, fontWeight: 700, padding: 0,
    }}>{label}</button>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      {btn(1, "▲")}
      <div style={{ background: "#0A1410", border: `1px solid ${C.line}`, borderRadius: 10, width: 54, padding: "7px 0", textAlign: "center", boxShadow: "inset 0 2px 10px rgba(0,0,0,.65)" }}>
        <Num v={value} size={36} color={disabled ? C.dim : C.gold}></Num>
      </div>
      {btn(-1, "▼")}
    </div>
  );
}

function Team({ name, side }) {
  return (
    <div style={{ textAlign: side === "h" ? "right" : "left", minWidth: 0 }}>
      <div style={{ fontSize: 34, lineHeight: 1 }}>{flag(name)}</div>
      <Disp size={14} style={{ display: "block", marginTop: 5, wordBreak: "break-word" }}>{name}</Disp>
    </div>
  );
}

/* ---------------- card de jogo ---------------- */
function MatchCard({ match, pred, myEmail, onSave, allPreds, users, statsByEmail }) {
  const locked = match.finished || new Date(match.kickoff) <= new Date();
  const [h, setH] = useState(pred ? pred.h : 0);
  const [a, setA] = useState(pred ? pred.a : 0);
  const [saved, setSaved] = useState(0);
  const [open, setOpen] = useState(false);
  const score = scorePrediction(pred, match);
  const dirty = !pred || pred.h !== h || pred.a !== a;

  const others = useMemo(() => {
    if (!locked) return [];
    return Object.entries(allPreds)
      .filter(([em, ps]) => em !== myEmail && ps[match.id])
      .map(([em, ps]) => ({
        em, name: (users[em] && users[em].name) || em, user: users[em],
        p: ps[match.id], s: scorePrediction(ps[match.id], match),
      }));
  }, [locked, allPreds, match, myEmail, users]);

  const exact = score && score.exact;
  return (
    <div style={{ borderRadius: 20, padding: 2.5, background: exact ? RARITY.lendaria.foil : FOIL_NEUTRAL, backgroundSize: "300% 100%", boxShadow: "0 8px 22px rgba(0,0,0,.35)" }} className={exact ? "bz-foil" : ""}>
      <div style={{ background: `linear-gradient(170deg, ${C.pitch}, ${C.night})`, borderRadius: 18, padding: "14px 14px 15px", position: "relative", overflow: "hidden" }}>
        {exact && <Confetti></Confetti>}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <Pill>{match.group ? `Grupo ${match.group} · ` : ""}{fmtKick(match.kickoff)}</Pill>
          {match.finished ? (
            <Pill color={C.night} bg={C.gold} border={C.gold}>Encerrado</Pill>
          ) : locked ? (
            <Pill color={C.red} border={`${C.red}66`}><Lock size={11}></Lock> Travado</Pill>
          ) : (
            <Pill color={C.green} border={`${C.green}66`}><span style={{ width: 6, height: 6, borderRadius: "50%", background: C.green, display: "inline-block" }}></span> Aberto</Pill>
          )}
        </div>
        {match.venue && <div style={{ fontFamily: F_BODY, fontSize: 11, color: C.dim, margin: "7px 0 0", fontWeight: 600 }}>{match.venue}</div>}

        {match.finished ? (
          /* ----- encerrado: revelação ----- */
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 10, margin: "14px 0 6px", perspective: 500 }}>
              <Team name={match.home} side="h"></Team>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                {[match.scoreHome, "–", match.scoreAway].map((d, i) => (
                  <div key={i} className={d === "–" ? "" : "bz-flip"} style={{
                    animationDelay: `${0.2 + i * 0.18}s`,
                    background: d === "–" ? "transparent" : "#0A1410",
                    border: d === "–" ? "none" : `1px solid ${C.line}`,
                    borderRadius: 10, minWidth: d === "–" ? "auto" : 42, padding: d === "–" ? 0 : "7px 0",
                    textAlign: "center", boxShadow: d === "–" ? "none" : "inset 0 2px 8px rgba(0,0,0,.6)",
                  }}>
                    <Num v={d} size={d === "–" ? 18 : 30} color={d === "–" ? C.dim : C.light}></Num>
                  </div>
                ))}
              </div>
              <Team name={match.away} side="a"></Team>
            </div>
            {pred ? (
              <div>
                <div style={{ textAlign: "center", fontFamily: F_BODY, fontSize: 11, color: C.dim, marginBottom: 10, fontWeight: 600 }}>
                  seu palpite <b style={{ fontFamily: F_NUM, color: C.light }}>{pred.h}×{pred.a}</b>{exact ? " — na mosca!" : ""}
                </div>
                <div style={{ background: "rgba(10,20,16,.55)", borderRadius: 12, padding: "2px 12px" }}>
                  {[
                    [score.exact ? "ok" : "no", "Placar exato", score.exact ? "+10" : "", C.gold],
                    [score.winnerOk ? "ok" : "no", "Vencedor" + (score.diffOk && !score.exact ? " + saldo" : ""), score.exact ? "incluso" : score.base > 0 ? `+${score.base}` : "", C.green],
                    ...(score.bonus > 0 ? [["ok", "Proximidade", `+${score.bonus}`, C.blue]] : []),
                  ].map(([st, label, pts, cc], i) => (
                    <div key={i} className="bz-row" style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: `1px solid ${C.line}44`, animationDelay: `${0.75 + i * 0.3}s`, fontFamily: F_BODY, fontSize: 12.5, fontWeight: 600 }}>
                      <span style={{ color: st === "ok" ? C.light : C.dim }}><span style={{ color: st === "ok" ? cc : C.red, marginRight: 8 }}>{st === "ok" ? "✓" : "✗"}</span>{label}</span>
                      <Num v={pts} size={12.5} color={st === "ok" ? cc : C.dim} glow={false}></Num>
                    </div>
                  ))}
                  <div className="bz-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0 8px", animationDelay: "1.5s" }}>
                    <Disp size={12} color={C.dim}>Total</Disp>
                    <div className="bz-stamp" style={{ animationDelay: "1.7s", borderRadius: 10, padding: 2, background: score.total > 0 ? HOLO : "rgba(224,106,74,.4)", backgroundSize: "300% 100%" }}>
                      <div style={{ background: "#0A1410", borderRadius: 8, padding: "3px 12px" }}>
                        <Num v={`+${score.total}`} size={22} color={score.total > 0 ? C.gold : C.red}></Num>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ textAlign: "center", fontFamily: F_BODY, fontSize: 11.5, color: C.dim, margin: "4px 0 8px", fontWeight: 600 }}>Você não palpitou neste jogo.</div>
            )}
          </div>
        ) : (
          /* ----- aberto ou travado ----- */
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto 1fr", alignItems: "center", gap: 8, marginTop: 14 }}>
              <Team name={match.home} side="h"></Team>
              <Stepper value={h} onChange={setH} disabled={locked}></Stepper>
              <Num v="×" size={15} color={C.dim} glow={false}></Num>
              <Stepper value={a} onChange={setA} disabled={locked}></Stepper>
              <Team name={match.away} side="a"></Team>
            </div>
            {!locked && (
              <div style={{ position: "relative", marginTop: 14 }}>
                {saved > 0 && <Confetti key={saved} n={12}></Confetti>}
                <button
                  onClick={async () => { await onSave(match.id, h, a); setSaved(saved + 1); }}
                  disabled={!dirty && !!pred}
                  style={{
                    width: "100%", background: dirty ? `linear-gradient(180deg, #F8E3A4, ${C.gold2})` : C.pitch2,
                    border: dirty ? "none" : `1px solid ${C.line}`, borderRadius: 12, padding: "13px",
                    cursor: dirty ? "pointer" : "default", minHeight: 48,
                  }}>
                  <Disp size={14} color={dirty ? C.night : C.dim}>{pred ? (dirty ? "Atualizar palpite" : "Palpite colado ✓") : "Colar palpite no álbum"}</Disp>
                </button>
                {saved > 0 && !dirty && (
                  <div key={`s${saved}`} className="bz-stamp" style={{
                    position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
                    background: "#0A1410", borderRadius: 12, border: "2px solid transparent", pointerEvents: "none",
                    backgroundImage: `linear-gradient(#0A1410,#0A1410), ${HOLO}`, backgroundOrigin: "border-box", backgroundClip: "padding-box, border-box",
                  }}>
                    <Disp size={14} style={{ background: HOLO, backgroundSize: "300% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>✓ Colada!</Disp>
                  </div>
                )}
              </div>
            )}
            {locked && pred && (
              <div style={{ textAlign: "center", fontFamily: F_BODY, fontSize: 11.5, color: C.dim, marginTop: 12, fontWeight: 600 }}>
                seu palpite <b style={{ fontFamily: F_NUM, color: C.light }}>{pred.h}×{pred.a}</b> — aguardando o apito final
              </div>
            )}
            {!locked && (
              <div style={{ fontFamily: F_BODY, fontSize: 10.5, color: C.dim, textAlign: "center", marginTop: 10, fontWeight: 600 }}>
                🔒 trava no apito inicial · palpites da galera revelados depois
              </div>
            )}
          </div>
        )}

        {/* palpites da galera */}
        {locked && (
          <div style={{ marginTop: 12, borderTop: `1px dashed ${C.line}`, paddingTop: 8 }}>
            <button onClick={() => setOpen(!open)} style={{
              background: "none", border: "none", color: C.dim, fontFamily: F_BODY, fontWeight: 700,
              fontSize: 11, cursor: "pointer", display: "flex", alignItems: "center", gap: 4,
              textTransform: "uppercase", letterSpacing: "0.1em", padding: "6px 0", minHeight: 32,
            }}>
              {open ? <ChevronUp size={13}></ChevronUp> : <ChevronDown size={13}></ChevronDown>} Palpites da galera ({others.length})
            </button>
            {open && (
              <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4 }}>
                {others.length === 0 && <span style={{ color: C.dim, fontSize: 12, fontFamily: F_BODY }}>Ninguém mais palpitou neste jogo.</span>}
                {others.map((o, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: F_BODY, fontSize: 12.5, color: C.light, padding: "4px 0", fontWeight: 600 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                      <Avatar user={o.user} points={(statsByEmail[o.em] || {}).total || 0} size={22} ring={2}></Avatar>
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.name}</span>
                    </span>
                    <span style={{ fontFamily: F_NUM, color: C.dim, flexShrink: 0 }}>
                      {o.p.h}×{o.p.a} {o.s && <b style={{ color: o.s.total > 0 ? C.gold : C.red, marginLeft: 4 }}>+{o.s.total}</b>}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- toast de badge desbloqueada ---------------- */
function BadgeToast({ badge, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 4500); return () => clearTimeout(t); }, []);
  const r = RARITY[badge.rarity];
  return (
    <div className="bz-toastin" style={{ position: "fixed", top: 12, left: 12, right: 12, margin: "0 auto", maxWidth: 420, zIndex: 100 }}>
      <Sticker foil={r.foil} radius={12} animate={true}>
        <div style={{ background: `linear-gradient(170deg, ${C.pitch2}, ${C.night})`, padding: "12px 14px", display: "flex", gap: 12, alignItems: "center", position: "relative", overflow: "hidden" }}>
          <div className="bz-shine" aria-hidden="true"></div>
          <div className="bz-medalflip" style={{ width: 48, height: 48, borderRadius: 10, background: "#0A1410", border: `1px solid ${r.color}55`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 25, flexShrink: 0 }}>{badge.emoji}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: F_BODY, fontSize: 9, letterSpacing: "0.22em", textTransform: "uppercase", color: r.color, fontWeight: 800 }}>Figurinha nova!</div>
            <Disp size={17} style={{ display: "block", marginTop: 2 }}>{badge.name}</Disp>
            <div style={{ fontFamily: F_BODY, fontSize: 10.5, color: C.dim, marginTop: 2, fontWeight: 600 }}>{badge.desc} · <b style={{ color: r.color }}>{r.name}</b></div>
          </div>
          <button onClick={onDone} aria-label="Fechar" style={{ background: "none", border: "none", color: C.dim, cursor: "pointer", padding: 6 }}><X size={14}></X></button>
        </div>
      </Sticker>
    </div>
  );
}


/* ============================================================
   PARTE 3 — ranking, perfil, customizador, login, admin, App
   ============================================================ */

function SectionTitle({ children, right }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "22px 0 10px" }}>
      <Disp size={15}>{children}</Disp>
      {right && <span style={{ fontFamily: F_NUM, fontSize: 11, color: C.dim }}>{right}</span>}
    </div>
  );
}

/* ---------------- ranking com pódio ---------------- */
function Leaderboard({ users, matches, predictions, myEmail }) {
  const board = useMemo(() => Object.values(users)
    .map((u) => ({ ...u, stats: computeStats(u.email, matches, predictions) }))
    .sort((a, b) => b.stats.total - a.stats.total || b.stats.exacts - a.stats.exacts), [users, matches, predictions]);
  const podium = board.slice(0, 3);
  const rest = board.slice(3);
  const medalFoil = [RARITY.lendaria.foil, "linear-gradient(120deg, #7E8E86, #E6EFEA 45%, #7E8E86 60%)", "linear-gradient(120deg, #7A4E2A, #C98D55 45%, #7A4E2A 60%)"];
  const medalColor = [C.gold, "#C9D6CF", "#C98D55"];
  const order = podium.length === 3 ? [1, 0, 2] : podium.map((_, i) => i);

  if (board.length === 0 || board.every((u) => u.stats.total === 0 && u.stats.played === 0)) {
    return (
      <div style={{ textAlign: "center", padding: "40px 20px" }}>
        <div style={{ fontSize: 40 }}>🏟️</div>
        <Disp size={18} style={{ display: "block", margin: "12px 0 6px" }}>A arquibancada ainda está vazia</Disp>
        <p style={{ fontFamily: F_BODY, color: C.dim, fontSize: 13, fontWeight: 600 }}>O placar abre quando o primeiro jogo terminar. Garanta seus palpites!</p>
      </div>
    );
  }
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 10, margin: "8px 0 24px" }}>
        {order.map((idx, oi) => {
          const u = podium[idx];
          if (!u) return null;
          const ped = idx === 0 ? 64 : idx === 1 ? 40 : 26;
          return (
            <div key={u.email} className="bz-in-pop" style={{ textAlign: "center", width: 104, animationDelay: `${oi * 0.12}s` }}>
              <Sticker foil={medalFoil[idx]} radius={12} tilt={idx === 0 ? 0 : idx === 1 ? -2 : 2} animate={idx === 0}>
                <div style={{ background: `linear-gradient(170deg, ${C.pitch2}, ${C.night})`, padding: "12px 4px 10px" }}>
                  <div style={{ display: "flex", justifyContent: "center" }}>
                    <Avatar user={u} points={u.stats.total} size={idx === 0 ? 52 : 44}></Avatar>
                  </div>
                  <div style={{ fontFamily: F_BODY, fontSize: 11, fontWeight: 800, color: u.email === myEmail ? C.gold : C.light, marginTop: 7, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", padding: "0 4px" }}>{u.name}</div>
                  <Num v={u.stats.total} size={24} color={medalColor[idx]}></Num>
                  <div style={{ fontFamily: F_BODY, fontSize: 8.5, color: C.dim, textTransform: "uppercase", letterSpacing: "0.14em", fontWeight: 700 }}>{LEVELS[levelInfo(u.stats.total).idx]}</div>
                </div>
              </Sticker>
              <div style={{ height: ped, margin: "6px 8px 0", borderRadius: "8px 8px 0 0", background: `linear-gradient(180deg, ${medalColor[idx]}33, transparent)`, border: `1px solid ${medalColor[idx]}44`, borderBottom: "none", display: "flex", alignItems: "flex-start", justifyContent: "center", paddingTop: 4 }}>
                <Num v={`${idx + 1}º`} size={15} color={medalColor[idx]} glow={false}></Num>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {rest.map((u, i) => (
          <div key={u.email} className="bz-in" style={{
            display: "flex", alignItems: "center", gap: 11, padding: "9px 13px", animationDelay: `${0.3 + i * 0.05}s`,
            background: u.email === myEmail ? "rgba(242,206,107,.08)" : C.pitch,
            border: `1.5px solid ${u.email === myEmail ? "rgba(242,206,107,.4)" : C.line}`, borderRadius: 14,
          }}>
            <Num v={`${i + 4}º`} size={13} color={C.dim} glow={false} style={{ width: 24 }}></Num>
            <Avatar user={u} points={u.stats.total} size={34} ring={2.5}></Avatar>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: F_BODY, fontWeight: 800, fontSize: 13.5, color: C.light, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.name}</div>
              <div style={{ fontFamily: F_BODY, fontSize: 10.5, color: C.dim, fontWeight: 600 }}>
                {LEVELS[levelInfo(u.stats.total).idx]} · {u.stats.exacts} exatos {u.stats.badges.slice(0, 4).map((b) => b.emoji).join(" ")}
              </div>
            </div>
            <Num v={u.stats.total} size={20} color={u.email === myEmail ? C.gold : C.light}></Num>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- customizador de avatar ---------------- */
function AvatarEditor({ user, points, onSave, onClose }) {
  const av = (user && user.avatar) || DEFAULT_AVATAR;
  const [mascot, setMascot] = useState(av.mascot);
  const [shirt, setShirt] = useState(av.shirt);
  const preview = { ...user, avatar: { mascot, shirt } };
  const lvIdx = levelInfo(points).idx;
  return (
    <div style={{ background: C.pitch, border: `1.5px solid ${C.line}`, borderRadius: 18, padding: "16px 14px", marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <Disp size={15}>Sua figurinha</Disp>
        <button onClick={onClose} aria-label="Fechar" style={{ background: "none", border: `1px solid ${C.line}`, color: C.dim, borderRadius: 8, padding: 8, cursor: "pointer" }}><X size={13}></X></button>
      </div>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 4 }}>
        <div className="bz-framepulse"><Avatar user={preview} points={points} size={96} ring={4}></Avatar></div>
      </div>
      <div style={{ textAlign: "center", fontFamily: F_BODY, fontSize: 11, color: C.dim, fontWeight: 600, marginBottom: 10 }}>
        moldura <b style={{ color: C.gold }}>{FRAMES[lvIdx].name}</b> — sobe junto com seu nível
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 7, marginBottom: 12 }}>
        {MASCOTS.map((m) => (
          <button key={m.id} onClick={() => setMascot(m.id)} style={{
            background: mascot === m.id ? "rgba(242,206,107,.1)" : "rgba(10,24,18,.6)", cursor: "pointer",
            border: `1.5px solid ${mascot === m.id ? "rgba(242,206,107,.55)" : C.line}`, borderRadius: 12,
            padding: "9px 2px 7px", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, minHeight: 56,
          }}>
            <span style={{ fontSize: 22 }}>{m.emoji || <b style={{ fontFamily: F_NUM, fontSize: 15, color: C.light }}>{initialsOf(user && user.name)}</b>}</span>
            <span style={{ fontSize: 8.5, color: mascot === m.id ? C.gold : C.dim, fontFamily: F_BODY, fontWeight: 700 }}>{m.name}</span>
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", marginBottom: 14 }}>
        {SHIRTS.map((s) => (
          <button key={s} onClick={() => setShirt(s)} aria-label={`Camisa ${s}`} style={{
            width: 36, height: 36, borderRadius: 12, background: s, cursor: "pointer",
            border: shirt === s ? "3px solid #F4F7F2" : "3px solid transparent",
            boxShadow: shirt === s ? `0 0 0 1.5px ${C.gold}` : "none", padding: 0,
          }}></button>
        ))}
      </div>
      <button onClick={() => onSave({ mascot, shirt })} style={{ width: "100%", background: `linear-gradient(180deg, #F8E3A4, ${C.gold2})`, border: "none", borderRadius: 12, padding: "12px", cursor: "pointer", minHeight: 46 }}>
        <Disp size={14} color={C.night}>Colar no álbum</Disp>
      </button>
    </div>
  );
}

/* ---------------- badge (cromo de coleção) ---------------- */
function BadgeCard({ b, delay = 0 }) {
  const r = RARITY[b.rarity];
  return (
    <div className="bz-in-pop" style={{ animationDelay: `${delay}s`, textAlign: "center" }}>
      {b.unlocked ? (
        <Sticker foil={r.foil} radius={8} tilt={delay % 0.12 > 0.06 ? 1.5 : -1.5} animate={b.rarity === "lendaria" || b.rarity === "epica"}>
          <div style={{ background: `linear-gradient(170deg, ${C.pitch2}, ${C.night})`, padding: "12px 2px 10px", display: "flex", justifyContent: "center" }}>
            <span style={{ fontSize: 25, lineHeight: 1.2 }}>{b.emoji}</span>
          </div>
        </Sticker>
      ) : (
        <div style={{ borderRadius: 12, border: `1.5px dashed ${C.line}`, padding: "13px 2px 11px", background: "rgba(17,37,26,.5)", position: "relative", display: "flex", justifyContent: "center" }}>
          <span style={{ fontSize: 25, lineHeight: 1.2, filter: "grayscale(1) brightness(.4)", opacity: 0.75 }}>{b.emoji}</span>
          <span style={{ position: "absolute", top: 5, right: 6, fontSize: 9, color: C.dim }}>🔒</span>
        </div>
      )}
      <div style={{ fontFamily: F_BODY, fontSize: 9, fontWeight: 800, color: b.unlocked ? C.light : C.dim, marginTop: 6, lineHeight: 1.25, textTransform: "uppercase" }}>{b.name}</div>
      <div style={{ fontFamily: F_BODY, fontSize: 8, color: b.unlocked ? r.color : C.dim, textTransform: "uppercase", letterSpacing: "0.12em", marginTop: 2, fontWeight: 700 }}>{r.name}</div>
      <div style={{ fontFamily: F_BODY, fontSize: 8.5, color: C.dim, marginTop: 2, lineHeight: 1.3 }}>{b.unlocked ? b.desc : b.hint}</div>
    </div>
  );
}

/* ---------------- perfil ---------------- */
function Profile({ email, users, matches, predictions, onSaveAvatar }) {
  const [editing, setEditing] = useState(false);
  const user = users[email];
  const st = useMemo(() => computeStats(email, matches, predictions), [email, matches, predictions]);
  const lv = levelInfo(st.total);
  const rank = useMemo(() => {
    const board = Object.values(users)
      .map((u) => ({ email: u.email, t: computeStats(u.email, matches, predictions).total }))
      .sort((a, b) => b.t - a.t);
    return board.findIndex((b) => b.email === email) + 1;
  }, [users, matches, predictions, email]);
  const pct = Math.min(100, (st.total / 125) * 100);
  const statPill = (label, v, c = C.light) => (
    <div style={{ background: "rgba(17,37,26,.7)", border: `1px solid ${C.line}`, borderRadius: 14, padding: "10px 4px", textAlign: "center" }}>
      <Num v={v} size={20} color={c}></Num>
      <div style={{ fontFamily: F_BODY, fontSize: 8, color: C.dim, textTransform: "uppercase", letterSpacing: "0.12em", marginTop: 4, fontWeight: 700 }}>{label}</div>
    </div>
  );
  const events = st.events.slice().reverse();
  return (
    <div>
      {editing && <AvatarEditor user={user} points={st.total} onClose={() => setEditing(false)} onSave={async (av) => { await onSaveAvatar(av); setEditing(false); }}></AvatarEditor>}
      {/* cromo de jogador */}
      <div style={{ display: "flex", justifyContent: "center" }}>
        <Sticker className="" foil={HOLO} tilt={-1.5} animate={true} style={{ width: 264 }}>
          <div style={{ background: `linear-gradient(170deg, ${C.pitch2}, ${C.night})`, padding: "16px 16px 14px", textAlign: "center", position: "relative" }}>
            <div style={{ position: "absolute", top: 9, left: 12, fontFamily: F_NUM, fontSize: 10, color: C.dim }}>Nº {String(rank || 1).padStart(2, "0")}</div>
            {st.streak >= 3 && <div style={{ position: "absolute", top: 9, right: 12, fontSize: 12 }} className="bz-flame">🔥<b style={{ fontFamily: F_NUM, fontSize: 11, color: C.red }}>{st.streak}</b></div>}
            <div style={{ display: "flex", justifyContent: "center", marginTop: 4 }}>
              <div className="bz-framepulse"><Avatar user={user} points={st.total} size={88} ring={4}></Avatar></div>
            </div>
            <Disp size={21} style={{ display: "block", marginTop: 9 }}>{user ? user.name : email}</Disp>
            <div style={{ display: "inline-flex", gap: 6, marginTop: 7, flexWrap: "wrap", justifyContent: "center" }}>
              <Pill color={C.gold} border="rgba(242,206,107,.5)">{lv.name}</Pill>
              <Pill>#{rank} de {Object.keys(users).length}</Pill>
            </div>
            <div style={{ marginTop: 13, textAlign: "left" }}>
              <div style={{ position: "relative", height: 10, background: "#0A1410", borderRadius: 999, border: `1px solid ${C.line}` }}>
                <div className="bz-grow" style={{ position: "absolute", inset: 1, width: `${pct}%`, background: HOLO, backgroundSize: "300% 100%", borderRadius: 999 }}></div>
                {[1, 2, 3, 4].map((i) => <span key={i} style={{ position: "absolute", left: `${i * 20}%`, top: 2, bottom: 2, width: 1.5, background: "rgba(10,20,16,.8)", borderRadius: 2 }}></span>)}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 5 }}>
                <span style={{ fontFamily: F_BODY, fontSize: 9, color: C.dim, fontWeight: 700 }}>{st.total} pts</span>
                <span style={{ fontFamily: F_BODY, fontSize: 9, color: C.gold, fontWeight: 700 }}>
                  {lv.idx === LEVELS.length - 1 ? "nível máximo!" : `faltam ${lv.next - st.total} p/ ${LEVELS[lv.idx + 1]}`}
                </span>
              </div>
            </div>
            <button onClick={() => setEditing(!editing)} style={{ marginTop: 10, background: "none", border: `1px solid ${C.line}`, color: C.dim, borderRadius: 999, padding: "7px 14px", fontFamily: F_BODY, fontSize: 11, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}>
            <Pencil size={11}></Pencil> Editar figurinha</button>
          </div>
        </Sticker>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 7, marginTop: 16 }}>
        {statPill("Pontos", st.total, C.gold)}
        {statPill("Exatos", st.exacts)}
        {statPill("Taxa", `${st.taxa}%`, C.green)}
        {statPill("M. rodada", st.melhorRodada)}
        {statPill("Sequência", st.streak, C.red)}
        {statPill("Recorde", st.bestStreak)}
      </div>

      <SectionTitle right={`${st.badges.length} / ${BADGE_DEFS.length} coladas`}>Álbum de conquistas</SectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {st.badgeStates.map((b, i) => <BadgeCard key={b.id} b={b} delay={i * 0.05}></BadgeCard>)}
      </div>

      <SectionTitle>Linha do tempo</SectionTitle>
      {events.length === 0 ? (
        <div style={{ textAlign: "center", padding: "26px 20px" }}>
          <div style={{ fontSize: 34 }}>⚽</div>
          <Disp size={16} style={{ display: "block", margin: "10px 0 6px" }}>Você ainda não entrou em campo</Disp>
          <p style={{ fontFamily: F_BODY, color: C.dim, fontSize: 12.5, fontWeight: 600 }}>Seus resultados aparecem aqui quando os jogos que você palpitou terminarem.</p>
        </div>
      ) : (
        <div>
          {events.map((e, i) => {
            const last = i === events.length - 1;
            if (e.type !== "match") {
              return (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "18px 1fr", gap: 10 }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 4 }}>
                    <span style={{ fontSize: 13, lineHeight: 1 }}>{e.emoji}</span>
                    {!last && <span style={{ flex: 1, width: 2, background: `${C.line}88`, marginTop: 6, borderRadius: 2 }}></span>}
                  </div>
                  <div style={{ marginBottom: 13 }}>
                    <span style={{ fontFamily: F_BODY, fontSize: 10.5, fontWeight: 800, color: C.night, textTransform: "uppercase", letterSpacing: "0.08em", background: `linear-gradient(90deg, #F8E3A4, ${e.type === "streak" ? "#E06A4A" : C.gold2})`, borderRadius: 999, padding: "5px 12px", display: "inline-block" }}>{e.label}</span>
                  </div>
                </div>
              );
            }
            const sc = e.score;
            const statusColor = sc.exact ? C.gold : sc.winnerOk ? C.blue : C.red;
            return (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "18px 1fr", gap: 10 }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 16 }}>
                  <span style={{ width: 10, height: 10, borderRadius: "50%", background: statusColor, border: "2px solid #F4F7F2", display: "block", boxSizing: "border-box" }}></span>
                  {!last && <span style={{ flex: 1, width: 2, background: `${C.line}88`, marginTop: 6, borderRadius: 2 }}></span>}
                </div>
                <div style={{ background: `linear-gradient(170deg, ${C.pitch}, rgba(10,24,18,.5))`, border: `1.5px solid ${sc.exact ? "rgba(242,206,107,.5)" : C.line}`, borderRadius: 14, padding: "10px 12px", marginBottom: 13 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span style={{ fontFamily: F_BODY, fontSize: 12, color: C.light, fontWeight: 700, minWidth: 0 }}>
                      {flag(e.match.home)} {e.match.home} <Num v={`${e.match.scoreHome}–${e.match.scoreAway}`} size={12} glow={false}></Num> {e.match.away} {flag(e.match.away)}
                    </span>
                    <Num v={`+${sc.total}`} size={19} color={statusColor}></Num>
                  </div>
                  <div style={{ fontFamily: F_BODY, fontSize: 10.5, color: C.dim, margin: "3px 0 7px", fontWeight: 600 }}>
                    seu palpite <b style={{ fontFamily: F_NUM, color: C.light }}>{e.pred.h}×{e.pred.a}</b>
                  </div>
                  <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                    {[
                      [sc.winnerOk, "Vencedor", sc.base > 0 && !sc.exact ? `+${sc.base}` : ""],
                      [sc.exact, "Placar exato", sc.exact ? "+10" : ""],
                      ...(sc.bonus > 0 ? [[true, "Proximidade", `+${sc.bonus}`]] : []),
                    ].map(([ok, label, pts], j) => (
                      <span key={j} style={{
                        fontFamily: F_BODY, fontSize: 9.5, padding: "3px 9px", borderRadius: 999, fontWeight: 700,
                        color: ok ? C.light : C.dim,
                        background: ok ? "rgba(70,184,120,.16)" : "rgba(224,106,74,.12)",
                        border: `1px solid ${ok ? "rgba(70,184,120,.4)" : "rgba(224,106,74,.3)"}`,
                      }}>{ok ? "✓" : "✗"} {label}{pts ? ` ${pts}` : ""}</span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}


/* ============================================================
   PARTE 4 — login, admin e App (lógica original preservada)
   ============================================================ */

function AuthScreen({ onLogin, config, matches, users }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mascot, setMascot] = useState("craque");
  const [shirt, setShirt] = useState("#F2C53D");
  const [err, setErr] = useState("");
  const next = useMemo(() => {
    const now = Date.now();
    const up = matches.filter((m) => !m.finished && new Date(m.kickoff).getTime() > now)
      .sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));
    return up[0] || null;
  }, [matches]);
  const t = useCountdown(next ? next.kickoff : new Date(Date.now() + 864e5).toISOString());
  const nUsers = Object.keys(users).length;
  const field = (v, set, ph, type) => (
    <input value={v} onChange={(e) => set(e.target.value)} placeholder={ph} type={type || "text"}
      style={{ width: "100%", boxSizing: "border-box", background: "rgba(10,24,18,.8)", color: C.light, border: `1px solid ${C.line}`, borderRadius: 12, padding: "14px 16px", fontFamily: F_BODY, fontSize: 14, marginBottom: 10, outline: "none" }}></input>
  );
  const led = (v, label) => (
    <div style={{ textAlign: "center" }}>
      <div style={{ background: "#0A1410", border: `1px solid ${C.line}`, borderRadius: 10, padding: "8px 5px", minWidth: 50, boxShadow: "inset 0 2px 8px rgba(0,0,0,.6)" }}>
        <Num v={String(v).padStart(2, "0")} size={24} color={C.gold}></Num>
      </div>
      <div style={{ fontFamily: F_BODY, fontSize: 9, letterSpacing: "0.16em", color: C.dim, textTransform: "uppercase", marginTop: 5, fontWeight: 700 }}>{label}</div>
    </div>
  );
  const preview = { name: name || "Você", avatar: { mascot, shirt } };
  return (
    <div style={{ maxWidth: 400, margin: "0 auto", padding: "28px 4px 40px", textAlign: "center" }}>
      <div className="bz-in" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
        <span style={{ height: 1, width: 26, background: "rgba(242,206,107,.6)", display: "inline-block" }}></span>
        <span style={{ fontFamily: F_BODY, fontSize: 10.5, letterSpacing: "0.34em", color: C.gold, textTransform: "uppercase", fontWeight: 800 }}>Copa 2026</span>
        <span style={{ height: 1, width: 26, background: "rgba(242,206,107,.6)", display: "inline-block" }}></span>
      </div>
      <h1 className="bz-in" style={{ margin: "6px 0 2px", animationDelay: ".06s" }}>
        <Disp size={54} style={{ background: HOLO, backgroundSize: "300% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>Bolão</Disp>
      </h1>
      <p className="bz-in" style={{ fontFamily: F_BODY, color: C.dim, fontSize: 13, margin: "0 0 18px", animationDelay: ".12s", fontWeight: 600 }}>Cole sua figurinha no álbum da firma.</p>

      {next && (
        <div className="bz-in" style={{ animationDelay: ".18s", marginBottom: 18 }}>
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>
            {[["h", next.home, -5], ["a", next.away, 5]].map(([side, team, tilt], i) => (
              <React.Fragment key={side}>
                {i === 1 && (
                  <div style={{ margin: "0 -10px", zIndex: 3, position: "relative" }}>
                    <div style={{ width: 42, height: 42, borderRadius: "50%", background: "#0A1410", border: `2px solid rgba(242,206,107,.8)`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 0 24px rgba(242,206,107,.3)" }}>
                      <Num v="VS" size={13} color={C.gold} glow={false}></Num>
                    </div>
                  </div>
                )}
                <Sticker tilt={tilt} style={{ width: 112, zIndex: 2 }}>
                  <div style={{ background: `linear-gradient(170deg, ${C.pitch2}, ${C.night})`, padding: "14px 6px 11px", textAlign: "center" }}>
                    <div style={{ fontSize: 40, lineHeight: 1 }}>{flag(team)}</div>
                    <Disp size={13} style={{ display: "block", marginTop: 7 }}>{team}</Disp>
                    <div style={{ fontFamily: F_BODY, fontSize: 8, color: C.dim, letterSpacing: "0.18em", textTransform: "uppercase", marginTop: 3, fontWeight: 700 }}>{next.group ? `Grupo ${next.group}` : "Copa 2026"}</div>
                  </div>
                </Sticker>
              </React.Fragment>
            ))}
          </div>
          <div style={{ fontFamily: F_BODY, fontSize: 11, color: C.dim, margin: "12px 0 10px", fontWeight: 600 }}>{next.venue ? `${next.venue} · ` : ""}bola rola em</div>
          <div style={{ display: "flex", justifyContent: "center", gap: 8 }}>
            {t.d > 0 && led(t.d, "dias")}
            {led(t.h, "horas")}
            {led(t.m, "min")}
            {led(t.s, "seg")}
          </div>
        </div>
      )}

      <div className="bz-in" style={{ textAlign: "left", animationDelay: ".26s" }}>
        {field(name, setName, "Seu nome")}
        {field(email, setEmail, "Seu email", "email")}
        <div style={{ background: "rgba(17,37,26,.6)", border: `1px solid ${C.line}`, borderRadius: 14, padding: "12px 12px 14px", margin: "4px 0 12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
            <Avatar user={preview} points={0} size={48} ring={3}></Avatar>
            <div style={{ fontFamily: F_BODY, fontSize: 11, color: C.dim, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em" }}>Monte sua figurinha</div>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 9 }}>
            {MASCOTS.map((m) => (
              <button key={m.id} onClick={() => setMascot(m.id)} aria-label={m.name} style={{
                width: 44, height: 44, borderRadius: 10, cursor: "pointer", fontSize: 20, padding: 0,
                background: mascot === m.id ? "rgba(242,206,107,.12)" : "rgba(10,24,18,.6)",
                border: `1.5px solid ${mascot === m.id ? "rgba(242,206,107,.55)" : C.line}`,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>{m.emoji || <b style={{ fontFamily: F_NUM, fontSize: 13, color: C.light }}>{initialsOf(name) || "AB"}</b>}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
            {SHIRTS.map((s) => (
              <button key={s} onClick={() => setShirt(s)} aria-label={`Camisa ${s}`} style={{
                width: 30, height: 30, borderRadius: 9, background: s, cursor: "pointer", padding: 0,
                border: shirt === s ? "2.5px solid #F4F7F2" : "2.5px solid transparent",
                boxShadow: shirt === s ? `0 0 0 1.5px ${C.gold}` : "none",
              }}></button>
            ))}
          </div>
        </div>
        {err && <p style={{ color: C.red, fontFamily: F_BODY, fontSize: 12, margin: "0 0 8px", fontWeight: 600 }}>{err}</p>}
        <button
          onClick={() => {
            if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email)) { setErr("Preencha nome e um email válido."); return; }
            onLogin(name.trim(), email.trim().toLowerCase(), { mascot, shirt });
          }}
          style={{ width: "100%", border: "none", borderRadius: 12, padding: 3, cursor: "pointer", background: HOLO, backgroundSize: "300% 100%" }} className="bz-foil">
          <span style={{ display: "block", background: `linear-gradient(180deg, #F8E3A4, ${C.gold2})`, borderRadius: 9, padding: "13px" }}>
            <Disp size={16} color={C.night}>Entrar em campo →</Disp>
          </span>
        </button>
        {nUsers > 0 && (
          <div style={{ textAlign: "center", fontFamily: F_BODY, fontSize: 12, color: C.dim, marginTop: 13, fontWeight: 600 }}>
            {nUsers} {nUsers === 1 ? "colega já colou a dele" : "colegas já colaram a deles"}
          </div>
        )}
        {!config?.adminEmail && (
          <p style={{ fontFamily: F_BODY, fontSize: 11, color: C.dim, marginTop: 12, marginBottom: 0, textAlign: "center" }}>
            Organizador? Entre normalmente — você assume o painel de admin em seguida.
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------------- admin (lógica original, pele nova) ---------------- */
function AdminPanel({ matches, setMatchesPersist, users, predictions }) {
  const [home, setHome] = useState("");
  const [away, setAway] = useState("");
  const [kick, setKick] = useState("");
  const [editing, setEditing] = useState(null);
  const [rh, setRh] = useState(0);
  const [ra, setRa] = useState(0);

  const input = (v, set, ph, type = "text") => (
    <input value={v} onChange={(e) => set(e.target.value)} placeholder={ph} type={type}
      style={{ flex: 1, minWidth: 120, background: "#0A1410", color: C.light, border: `1px solid ${C.line}`, borderRadius: 10, padding: "11px 12px", fontFamily: F_BODY, fontSize: 13, colorScheme: "dark" }}></input>
  );
  const addMatch = async () => {
    if (!home.trim() || !away.trim() || !kick) return;
    const m = { id: "m" + Date.now(), home: home.trim(), away: away.trim(), kickoff: new Date(kick).toISOString(), finished: false, scoreHome: null, scoreAway: null };
    await setMatchesPersist([...matches, m].sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff)));
    setHome(""); setAway(""); setKick("");
  };
  const setResult = async (id) => {
    await setMatchesPersist(matches.map((m) => m.id === id ? { ...m, finished: true, scoreHome: rh, scoreAway: ra } : m));
    setEditing(null);
  };
  const exportCSV = () => {
    const lines = ["nome,email,jogo,palpite,resultado,pontos"];
    for (const [em, ps] of Object.entries(predictions)) {
      for (const m of matches) {
        const p = ps[m.id];
        if (!p) continue;
        const s = scorePrediction(p, m);
        lines.push([(users[em] && users[em].name) || em, em, `${m.home} x ${m.away}`, `${p.h}x${p.a}`, m.finished ? `${m.scoreHome}x${m.scoreAway}` : "-", s ? s.total : "-"].join(","));
      }
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "bolao-palpites.csv";
    a.click();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ background: C.pitch, border: `1.5px solid ${C.line}`, borderRadius: 16, padding: 14 }}>
        <Disp size={13} color={C.gold} style={{ display: "block", marginBottom: 10 }}>Novo jogo</Disp>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {input(home, setHome, "Mandante")}
          {input(away, setAway, "Visitante")}
          {input(kick, setKick, "", "datetime-local")}
          <button onClick={addMatch} style={{ background: `linear-gradient(180deg, #F8E3A4, ${C.gold2})`, color: C.night, border: "none", borderRadius: 10, padding: "11px 18px", fontFamily: F_BODY, fontWeight: 800, fontSize: 13, cursor: "pointer" }}>Adicionar</button>
        </div>
        <p style={{ fontFamily: F_BODY, fontSize: 10.5, color: C.dim, margin: "8px 0 0", fontWeight: 600 }}>Jogos sem grupo contam como mata-mata (badges 🔮 e 👑).</p>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <Disp size={13}>Jogos ({matches.length}) · Participantes ({Object.keys(users).length})</Disp>
        <div style={{ display: "flex", gap: 6 }}>
          <button onClick={async () => {
            if (confirm("Restaurar a tabela oficial da Copa 2026? Isso recria os 72 jogos da fase de grupos (resultados lançados serão perdidos).")) {
              await setMatchesPersist(buildSeedMatches());
            }
          }} style={{ background: "none", border: `1px solid ${C.line}`, color: C.dim, borderRadius: 10, padding: "8px 12px", fontFamily: F_BODY, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>⚽ Tabela oficial</button>
          <button onClick={exportCSV} style={{ background: "none", border: `1px solid ${C.line}`, color: C.dim, borderRadius: 10, padding: "8px 12px", fontFamily: F_BODY, fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", gap: 5, alignItems: "center" }}>
            <Download size={13}></Download> CSV
          </button>
        </div>
      </div>

      {matches.map((m) => {
        const nPreds = Object.values(predictions).filter((ps) => ps[m.id]).length;
        return (
          <div key={m.id} style={{ background: C.pitch, border: `1.5px solid ${C.line}`, borderRadius: 14, padding: "11px 13px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: F_BODY, fontWeight: 700, color: C.light, fontSize: 13.5 }}>
                  {flag(m.home)} {m.home} × {m.away} {flag(m.away)} {m.finished && <b style={{ color: C.gold, fontFamily: F_NUM }}>· {m.scoreHome}–{m.scoreAway}</b>}
                </div>
                <div style={{ fontFamily: F_BODY, fontSize: 11, color: C.dim, fontWeight: 600 }}>
                  {m.group ? `Grupo ${m.group} · ` : "Mata-mata · "}{fmtKick(m.kickoff)}{m.venue ? ` · ${m.venue}` : ""} · {nPreds} palpite(s)
                </div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                {!m.finished && (
                  <button onClick={() => { setEditing(editing === m.id ? null : m.id); setRh(0); setRa(0); }}
                    style={{ background: `linear-gradient(180deg, #F8E3A4, ${C.gold2})`, color: C.night, border: "none", borderRadius: 9, padding: "8px 12px", fontFamily: F_BODY, fontWeight: 800, fontSize: 12, cursor: "pointer" }}>Lançar resultado</button>
                )}
                <button onClick={async () => { if (confirm(`Excluir ${m.home} × ${m.away}?`)) await setMatchesPersist(matches.filter((x) => x.id !== m.id)); }}
                  style={{ background: "none", border: `1px solid ${C.red}55`, color: C.red, borderRadius: 9, padding: "8px 10px", cursor: "pointer" }}>
                  <Trash2 size={13}></Trash2>
                </button>
              </div>
            </div>
            {editing === m.id && (
              <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 12, justifyContent: "center" }}>
                <Stepper value={rh} onChange={setRh}></Stepper>
                <Num v="×" size={16} color={C.dim} glow={false}></Num>
                <Stepper value={ra} onChange={setRa}></Stepper>
                <button onClick={() => setResult(m.id)} style={{ background: C.green, color: C.night, border: "none", borderRadius: 10, padding: "11px 16px", fontFamily: F_BODY, fontWeight: 800, fontSize: 13, cursor: "pointer" }}>Confirmar</button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}


/* ============================================================
   PARTE 5 — App (estado e persistência originais preservados)
   ============================================================ */

export default function App() {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null);
  const [users, setUsers] = useState({});
  const [matches, setMatches] = useState([]);
  const [predictions, setPredictions] = useState({});
  const [config, setConfig] = useState(null);
  const [tab, setTab] = useState("jogos");
  const [roundF, setRoundF] = useState(0);
  const [groupF, setGroupF] = useState("Todos");
  const [pinInput, setPinInput] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [adminOk, setAdminOk] = useState(false);
  const [toast, setToast] = useState(null);

  const loadAll = useCallback(async () => {
    const [u, m, p, cfg, sess] = await Promise.all([
      sGet("users", true, {}),
      sGet("matches", true, []),
      sGet("predictions", true, {}),
      sGet("config", true, null),
      sGet("session", false, null),
    ]);
    let mm = m;
    if (!mm || mm.length === 0) {
      mm = buildSeedMatches();
      await sSet("matches", mm, true);
    }
    setUsers(u); setMatches(mm); setPredictions(p); setConfig(cfg); setSession(sess);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
    const t = setInterval(loadAll, 30000);
    return () => clearInterval(t);
  }, [loadAll]);

  const login = async (name, email, avatar) => {
    const prev = users[email] || {};
    const u = { ...users, [email]: { name, email, joinedAt: prev.joinedAt || new Date().toISOString(), avatar: avatar || prev.avatar || DEFAULT_AVATAR } };
    await sSet("users", u, true);
    await sSet("session", email, false);
    setUsers(u); setSession(email);
  };

  const saveAvatar = async (avatar) => {
    const fresh = await sGet("users", true, {});
    const u = { ...fresh, [session]: { ...(fresh[session] || users[session]), avatar } };
    await sSet("users", u, true);
    setUsers(u);
  };

  const savePred = async (matchId, h, a) => {
    const fresh = await sGet("predictions", true, {});
    const mine = { ...(fresh[session] || {}), [matchId]: { h, a, ts: new Date().toISOString() } };
    const all = { ...fresh, [session]: mine };
    await sSet("predictions", all, true);
    setPredictions(all);
  };

  const setMatchesPersist = async (m) => { await sSet("matches", m, true); setMatches(m); };

  const claimOrEnterAdmin = async () => {
    if (!config?.adminEmail) {
      if (pinInput.length < 4) return;
      const cfg = { adminEmail: session, pin: pinInput };
      await sSet("config", cfg, true);
      setConfig(cfg); setAdminOk(true); setShowPin(false); setTab("admin");
    } else if (pinInput === config.pin) {
      setAdminOk(true); setShowPin(false); setTab("admin");
    }
    setPinInput("");
  };

  const myStats = useMemo(() => session ? computeStats(session, matches, predictions) : null, [session, matches, predictions]);
  const statsByEmail = useMemo(() => {
    const out = {};
    for (const em of Object.keys(users)) out[em] = computeStats(em, matches, predictions);
    return out;
  }, [users, matches, predictions]);

  /* toast de badge nova (marca como vista por dispositivo) */
  useEffect(() => {
    if (!session || loading || !myStats) return;
    (async () => {
      const seen = await sGet("badgesSeen", false, null);
      const unlocked = myStats.badgeStates.filter((b) => b.unlocked).map((b) => b.id);
      if (seen === null) { await sSet("badgesSeen", unlocked, false); return; }
      const fresh = unlocked.filter((id) => !seen.includes(id));
      if (fresh.length > 0) {
        setToast(BADGE_DEFS.find((b) => b.id === fresh[0]));
        await sSet("badgesSeen", unlocked, false);
      }
    })();
  }, [session, loading, myStats && myStats.badges.length]);

  if (loading) return (
    <div style={{ minHeight: "100vh", background: C.night, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14 }}>
      <style>{GLOBAL_CSS}</style>
      <div className="bz-flame" style={{ fontSize: 34 }}>⚽</div>
      <Disp size={15} color={C.dim}>Abrindo os portões do estádio…</Disp>
    </div>
  );

  const upcoming = matches.filter((m) => !m.finished);
  const done = matches.filter((m) => m.finished);
  const lv = myStats ? levelInfo(myStats.total) : null;
  const myPreds = (session && predictions[session]) || {};

  /* streak em risco: próximo jogo trava em <3h sem palpite */
  const now = Date.now();
  const nextUnpredicted = upcoming
    .filter((m) => new Date(m.kickoff).getTime() > now && !myPreds[m.id])
    .sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff))[0];
  const streakRisk = myStats && myStats.streak >= 2 && nextUnpredicted &&
    new Date(nextUnpredicted.kickoff).getTime() - now < 3 * 3600 * 1000;

  const tabs = [
    { id: "jogos", label: "Jogos", icon: Calendar },
    { id: "ranking", label: "Ranking", icon: Trophy },
    { id: "perfil", label: "Perfil", icon: Star },
    ...(adminOk ? [{ id: "admin", label: "Admin", icon: Shield }] : []),
  ];

  return (
    <div style={{
      minHeight: "100vh", paddingBottom: 60,
      background: `radial-gradient(560px 300px at 50% -14%, rgba(232,178,58,.10), transparent 65%), repeating-linear-gradient(90deg, rgba(39,84,58,.13) 0 1px, transparent 1px 49px), linear-gradient(175deg, ${C.pitch2} 0%, ${C.night} 55%)`,
      backgroundAttachment: "fixed",
    }}>
      <style>{GLOBAL_CSS}</style>
      {toast && <BadgeToast badge={toast} onDone={() => setToast(null)}></BadgeToast>}

      {!session ? (
        <div style={{ padding: "0 16px" }}>
          <AuthScreen onLogin={login} config={config} matches={matches} users={users}></AuthScreen>
        </div>
      ) : (
        <div style={{ maxWidth: 560, margin: "0 auto", padding: "0 14px" }}>
          <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 2px 14px", gap: 8 }}>
            <button onClick={() => setTab("perfil")} style={{ display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", minWidth: 0 }}>
              <Avatar user={users[session]} points={myStats.total} size={42} ring={3}></Avatar>
              <div style={{ minWidth: 0 }}>
                <Disp size={17} style={{ display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 160 }}>
                  {(users[session] && users[session].name) || "Bolão"}
                </Disp>
                <div style={{ fontFamily: F_BODY, fontSize: 10.5, color: C.dim, fontWeight: 700 }}>
                  <span style={{ color: C.gold }}>{lv.name}</span> · <span style={{ fontFamily: F_NUM }}>{myStats.total} pts</span>
                  {myStats.streak >= 3 && <span style={{ color: C.red }}> · <span className="bz-flame">🔥</span>{myStats.streak}</span>}
                </div>
              </div>
            </button>
            <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
              <button onClick={loadAll} title="Atualizar" style={{ background: "none", border: `1px solid ${C.line}`, color: C.dim, borderRadius: 10, padding: 9, cursor: "pointer" }}><RefreshCw size={14}></RefreshCw></button>
              {!adminOk && <button onClick={() => setShowPin(!showPin)} title="Admin" style={{ background: "none", border: `1px solid ${C.line}`, color: C.dim, borderRadius: 10, padding: 9, cursor: "pointer" }}><Settings size={14}></Settings></button>}
              <button onClick={async () => { await sSet("session", null, false); setSession(null); setAdminOk(false); }} title="Sair" style={{ background: "none", border: `1px solid ${C.line}`, color: C.dim, borderRadius: 10, padding: 9, cursor: "pointer" }}><LogOut size={14}></LogOut></button>
            </div>
          </header>

          {showPin && (
            <div style={{ background: C.pitch, border: `1.5px solid rgba(242,206,107,.4)`, borderRadius: 14, padding: 13, marginBottom: 14, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontFamily: F_BODY, fontSize: 12, color: C.dim, flex: 1, minWidth: 160, fontWeight: 600 }}>
                {config?.adminEmail ? "PIN do organizador:" : "Defina um PIN (4+ dígitos) e assuma o painel:"}
              </span>
              <input type="password" value={pinInput} onChange={(e) => setPinInput(e.target.value)} placeholder="PIN"
                style={{ width: 90, background: "#0A1410", color: C.light, border: `1px solid ${C.line}`, borderRadius: 9, padding: "9px 10px", fontFamily: F_NUM }}></input>
              <button onClick={claimOrEnterAdmin} style={{ background: `linear-gradient(180deg, #F8E3A4, ${C.gold2})`, color: C.night, border: "none", borderRadius: 9, padding: "9px 14px", fontFamily: F_BODY, fontWeight: 800, fontSize: 12, cursor: "pointer" }}>OK</button>
            </div>
          )}

          {streakRisk && (
            <div className="bz-in" style={{ display: "flex", alignItems: "center", gap: 10, background: "rgba(224,106,74,.1)", border: "1.5px solid rgba(224,106,74,.4)", borderRadius: 14, padding: "10px 13px", marginBottom: 14 }}>
              <span className="bz-flame" style={{ fontSize: 18 }}>🔥</span>
              <div style={{ fontFamily: F_BODY, fontSize: 12, color: C.light, fontWeight: 600, flex: 1 }}>
                <b style={{ color: C.red }}>Streak em risco!</b> {nextUnpredicted.home} × {nextUnpredicted.away} trava {fmtKick(nextUnpredicted.kickoff).split("·")[1]} e você ainda não palpitou.
              </div>
            </div>
          )}

          <nav style={{ display: "flex", gap: 5, marginBottom: 16, background: "rgba(17,37,26,.8)", border: `1px solid ${C.line}`, borderRadius: 16, padding: 5 }}>
            {tabs.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} style={{
                flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                background: tab === t.id ? `linear-gradient(180deg, #F8E3A4, ${C.gold2})` : "transparent",
                color: tab === t.id ? C.night : C.dim,
                border: "none", borderRadius: 12, padding: "10px 4px", fontFamily: F_BODY, fontWeight: 800,
                fontSize: 12, cursor: "pointer", transition: "all .15s", minHeight: 44, textTransform: "uppercase", letterSpacing: "0.04em",
              }}>
                <t.icon size={14}></t.icon> {t.label}
              </button>
            ))}
          </nav>

          {tab === "jogos" && (() => {
            const byFilter = (m) =>
              (roundF === 0 || m.round === roundF) &&
              (groupF === "Todos" || m.group === groupF);
            const up = upcoming.filter(byFilter);
            const dn = done.filter(byFilter);
            const chip = (active, label, onClick) => (
              <button key={label} onClick={onClick} style={{
                background: active ? `linear-gradient(180deg, #F8E3A4, ${C.gold2})` : "rgba(17,37,26,.8)",
                color: active ? C.night : C.dim,
                border: `1px solid ${active ? "transparent" : C.line}`, borderRadius: 999,
                padding: "8px 14px", fontFamily: F_BODY, fontWeight: 700, fontSize: 12,
                cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0, minHeight: 36,
              }}>{label}</button>
            );
            return (
              <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
                <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
                  {chip(roundF === 0, "Todas as rodadas", () => setRoundF(0))}
                  {[1, 2, 3].map((r) => chip(roundF === r, `${r}ª rodada`, () => setRoundF(r)))}
                </div>
                <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
                  {chip(groupF === "Todos", "Todos", () => setGroupF("Todos"))}
                  {["A","B","C","D","E","F","G","H","I","J","K","L"].map((g) =>
                    chip(groupF === g, `Grupo ${g}`, () => setGroupF(g)))}
                </div>
                {up.length === 0 && dn.length === 0 && (
                  <div style={{ textAlign: "center", padding: "30px 20px" }}>
                    <div style={{ fontSize: 34 }}>📋</div>
                    <p style={{ color: C.dim, fontFamily: F_BODY, fontSize: 13, fontWeight: 600 }}>Nenhum jogo neste filtro.</p>
                  </div>
                )}
                {up.map((m) => (
                  <MatchCard key={m.id} match={m} pred={myPreds[m.id]} myEmail={session} onSave={savePred} allPreds={predictions} users={users} statsByEmail={statsByEmail}></MatchCard>
                ))}
                {dn.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "8px 0 0" }}>
                      <span style={{ flex: 1, height: 1, background: C.line }}></span>
                      <Disp size={12} color={C.dim}>Encerrados</Disp>
                      <span style={{ flex: 1, height: 1, background: C.line }}></span>
                    </div>
                    {dn.slice().reverse().map((m) => (
                      <MatchCard key={m.id} match={m} pred={myPreds[m.id]} myEmail={session} onSave={savePred} allPreds={predictions} users={users} statsByEmail={statsByEmail}></MatchCard>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {tab === "ranking" && <Leaderboard users={users} matches={matches} predictions={predictions} myEmail={session}></Leaderboard>}
          {tab === "perfil" && <Profile email={session} users={users} matches={matches} predictions={predictions} onSaveAvatar={saveAvatar}></Profile>}
          {tab === "admin" && adminOk && <AdminPanel matches={matches} setMatchesPersist={setMatchesPersist} users={users} predictions={predictions}></AdminPanel>}
        </div>
      )}
    </div>
  );
}
