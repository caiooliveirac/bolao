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

/*__FLAGS__*/

/*__WC_SEED__*/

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
