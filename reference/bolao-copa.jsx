import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Trophy, Flame, Target, TrendingUp, Lock, Plus, Minus, Check, X,
  Shield, LogOut, RefreshCw, Calendar, Users, Download, Trash2,
  ChevronDown, ChevronUp, Medal, Zap, Star, Settings, Pencil
} from "lucide-react";

/* ============================================================
   BOLÃO DA COPA — design "placar de estádio à noite"
   Paleta: noite #0A1410 / campo #123524 / refletor #F2F5F0
           dourado #E8B23A / cartão #D94A38 / linha #1E4D33
   ============================================================ */

const C = {
  night: "#0A1410",
  pitch: "#10241A",
  pitch2: "#143020",
  line: "#1E4D33",
  light: "#F2F5F0",
  dim: "#8FA89A",
  gold: "#E8B23A",
  red: "#D94A38",
  green: "#3FA46A",
};

const FONT_DISPLAY = "'Oswald', 'Arial Narrow', sans-serif";
const FONT_BODY = "'Inter', system-ui, sans-serif";
const FONT_NUM = "'Space Grotesk', 'Courier New', monospace";

/* ---------------- storage helpers ---------------- */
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

/* ---------------- scoring ---------------- */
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
  return {
    total: base + bonus, base, bonus, exact, winnerOk, diffOk, dist,
  };
}

/* ---------------- Copa 2026: fase de grupos oficial (horários de Brasília, UTC-3) ---------------- */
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

function computeStats(email, matches, predictions) {
  const preds = predictions[email] || {};
  const finished = matches
    .filter((m) => m.finished)
    .sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));
  let total = 0, exacts = 0, winners = 0, played = 0, streak = 0, bestStreak = 0;
  const rows = [];
  for (const m of finished) {
    const p = preds[m.id];
    const s = scorePrediction(p, m);
    if (p) played++;
    if (s) {
      total += s.total;
      if (s.exact) exacts++;
      if (s.winnerOk) winners++;
      if (s.total > 0) { streak++; bestStreak = Math.max(bestStreak, streak); }
      else streak = 0;
      rows.push({ match: m, pred: p, score: s });
    } else if (p === undefined && m.finished) {
      streak = 0;
    }
  }
  const badges = [];
  if (exacts >= 1) badges.push({ icon: "🥇", name: "Mão de Ouro", desc: "Acertou um placar exato" });
  if (exacts >= 5) badges.push({ icon: "🎯", name: "Artilheiro", desc: "5+ placares exatos" });
  if (bestStreak >= 3) badges.push({ icon: "🔥", name: "Em Chamas", desc: "3+ jogos pontuando em sequência" });
  if (played >= 5 && winners / Math.max(played, 1) >= 0.8)
    badges.push({ icon: "📈", name: "Consistente", desc: "80%+ de vencedores certos" });
  return { total, exacts, winners, played, streak, bestStreak, badges, rows };
}

/* ---------------- pequenos componentes ---------------- */
function Digit({ value, size = 56, color = C.light }) {
  return (
    <span
      style={{
        fontFamily: FONT_NUM, fontWeight: 700, fontSize: size, lineHeight: 1,
        color, fontVariantNumeric: "tabular-nums",
        textShadow: `0 0 18px ${color}33`,
      }}
    >
      {value}
    </span>
  );
}

function Pill({ children, color = C.dim, bg = "transparent", border = C.line }) {
  return (
    <span style={{
      fontFamily: FONT_BODY, fontSize: 11, fontWeight: 600, letterSpacing: "0.06em",
      textTransform: "uppercase", color, background: bg,
      border: `1px solid ${border}`, borderRadius: 999, padding: "3px 10px",
      display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap",
    }}>{children}</span>
  );
}

function Stepper({ value, onChange, disabled }) {
  const btn = (d, Icon) => (
    <button
      onClick={() => onChange(Math.max(0, Math.min(15, value + d)))}
      disabled={disabled}
      style={{
        width: 34, height: 28, display: "flex", alignItems: "center", justifyContent: "center",
        background: disabled ? "transparent" : C.pitch2, color: disabled ? C.line : C.dim,
        border: `1px solid ${C.line}`, borderRadius: 8, cursor: disabled ? "default" : "pointer",
      }}
      aria-label={d > 0 ? "Aumentar" : "Diminuir"}
    >
      <Icon size={14} />
    </button>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      {btn(1, Plus)}
      <Digit value={value} size={46} color={disabled ? C.dim : C.gold} />
      {btn(-1, Minus)}
    </div>
  );
}

function fmtKick(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) +
    " · " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

/* ---------------- card de jogo (palpite) ---------------- */
function MatchCard({ match, pred, myEmail, onSave, allPreds, users }) {
  const locked = match.finished || new Date(match.kickoff) <= new Date();
  const [h, setH] = useState(pred ? pred.h : 0);
  const [a, setA] = useState(pred ? pred.a : 0);
  const [saved, setSaved] = useState(false);
  const [open, setOpen] = useState(false);
  const score = scorePrediction(pred, match);
  const dirty = !pred || pred.h !== h || pred.a !== a;

  const othersVisible = locked;
  const others = useMemo(() => {
    if (!othersVisible) return [];
    return Object.entries(allPreds)
      .filter(([em, ps]) => em !== myEmail && ps[match.id])
      .map(([em, ps]) => ({
        name: users[em]?.name || em,
        p: ps[match.id],
        s: scorePrediction(ps[match.id], match),
      }));
  }, [othersVisible, allPreds, match, myEmail, users]);

  return (
    <div style={{
      background: `linear-gradient(160deg, ${C.pitch} 0%, ${C.night} 100%)`,
      border: `1px solid ${score?.exact ? C.gold : C.line}`,
      borderRadius: 16, padding: "18px 16px", position: "relative", overflow: "hidden",
    }}>
      {/* linha central do campo */}
      <div style={{
        position: "absolute", left: "50%", top: 0, bottom: 0, width: 1,
        background: `linear-gradient(${C.line}, transparent)`, opacity: 0.5,
      }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4, gap: 6, flexWrap: "wrap" }}>
        <Pill>{match.group ? `Grupo ${match.group} · ` : ""}{fmtKick(match.kickoff)}</Pill>
        {match.finished ? (
          <Pill color={C.night} bg={C.gold} border={C.gold}>Encerrado {match.scoreHome}–{match.scoreAway}</Pill>
        ) : locked ? (
          <Pill color={C.red} border={C.red}><Lock size={11} /> Palpites travados</Pill>
        ) : (
          <Pill color={C.green} border={C.green}>Aberto</Pill>
        )}
      </div>
      {match.venue && (
        <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: C.dim, marginBottom: 12, paddingLeft: 2 }}>
          📍 {match.venue}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto 1fr", alignItems: "center", gap: 10 }}>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 34, lineHeight: 1.1 }}>{flag(match.home)}</div>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 17, color: C.light, textTransform: "uppercase", letterSpacing: "0.02em" }}>
            {match.home}
          </div>
        </div>
        <Stepper value={h} onChange={setH} disabled={locked} />
        <span style={{ fontFamily: FONT_NUM, color: C.dim, fontSize: 22, padding: "0 2px" }}>×</span>
        <Stepper value={a} onChange={setA} disabled={locked} />
        <div>
          <div style={{ fontSize: 34, lineHeight: 1.1 }}>{flag(match.away)}</div>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 17, color: C.light, textTransform: "uppercase", letterSpacing: "0.02em" }}>
            {match.away}
          </div>
        </div>
      </div>

      {!locked && (
        <div style={{ display: "flex", justifyContent: "center", marginTop: 12 }}>
          <button
            onClick={async () => { await onSave(match.id, h, a); setSaved(true); setTimeout(() => setSaved(false), 1600); }}
            disabled={!dirty && pred}
            style={{
              fontFamily: FONT_BODY, fontWeight: 600, fontSize: 13,
              background: dirty ? C.gold : C.pitch2, color: dirty ? C.night : C.dim,
              border: "none", borderRadius: 10, padding: "9px 22px", cursor: dirty ? "pointer" : "default",
              transition: "all .2s",
            }}
          >
            {saved ? "Palpite salvo ✓" : pred ? (dirty ? "Atualizar palpite" : "Palpite registrado") : "Confirmar palpite"}
          </button>
        </div>
      )}

      {score && (
        <div style={{
          marginTop: 14, padding: "10px 12px", borderRadius: 10,
          background: score.total > 0 ? `${C.green}14` : `${C.red}14`,
          border: `1px solid ${score.total > 0 ? C.green : C.red}33`,
          display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8,
        }}>
          <div style={{ fontFamily: FONT_BODY, fontSize: 12.5, color: C.dim, display: "flex", gap: 10, flexWrap: "wrap" }}>
            <span style={{ color: score.exact ? C.gold : C.dim }}>{score.exact ? <Check size={13} style={{ display: "inline" }} /> : <X size={13} style={{ display: "inline" }} />} placar exato</span>
            <span style={{ color: score.winnerOk ? C.green : C.dim }}>{score.winnerOk ? <Check size={13} style={{ display: "inline" }} /> : <X size={13} style={{ display: "inline" }} />} vencedor</span>
            {score.bonus > 0 && <span style={{ color: C.gold }}>+{score.bonus} proximidade</span>}
          </div>
          <Digit value={`+${score.total}`} size={24} color={score.total > 0 ? C.gold : C.red} />
        </div>
      )}

      {locked && (
        <div style={{ marginTop: 10 }}>
          <button onClick={() => setOpen(!open)} style={{
            background: "none", border: "none", color: C.dim, fontFamily: FONT_BODY,
            fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", gap: 4,
          }}>
            {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />} Palpites da galera ({others.length})
          </button>
          {open && (
            <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 5 }}>
              {others.length === 0 && <span style={{ color: C.dim, fontSize: 12, fontFamily: FONT_BODY }}>Ninguém mais palpitou neste jogo.</span>}
              {others.map((o, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", fontFamily: FONT_BODY, fontSize: 12.5, color: C.light, background: C.pitch2, borderRadius: 8, padding: "6px 10px" }}>
                  <span>{o.name}</span>
                  <span style={{ fontFamily: FONT_NUM, color: C.dim }}>
                    {o.p.h}×{o.p.a} {o.s && <b style={{ color: o.s.total > 0 ? C.gold : C.red }}> +{o.s.total}</b>}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- ranking ---------------- */
function Leaderboard({ users, matches, predictions, myEmail }) {
  const board = useMemo(() => {
    return Object.values(users)
      .map((u) => ({ ...u, stats: computeStats(u.email, matches, predictions) }))
      .sort((a, b) => b.stats.total - a.stats.total || b.stats.exacts - a.stats.exacts);
  }, [users, matches, predictions]);

  const podium = board.slice(0, 3);
  const rest = board.slice(3);
  const medal = [C.gold, "#B8C4BD", "#B07A4A"];
  const order = podium.length === 3 ? [1, 0, 2] : podium.map((_, i) => i);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 12, margin: "10px 0 24px" }}>
        {order.map((idx) => {
          const u = podium[idx];
          if (!u) return null;
          const h = idx === 0 ? 110 : idx === 1 ? 84 : 68;
          return (
            <div key={u.email} style={{ textAlign: "center", width: 100 }}>
              <div style={{ fontFamily: FONT_BODY, fontSize: 12.5, fontWeight: 600, color: u.email === myEmail ? C.gold : C.light, marginBottom: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {u.name}
              </div>
              <div style={{
                height: h, borderRadius: "10px 10px 0 0",
                background: `linear-gradient(180deg, ${medal[idx]}30, ${C.pitch})`,
                border: `1px solid ${medal[idx]}55`, borderBottom: "none",
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2,
              }}>
                <Medal size={18} color={medal[idx]} />
                <Digit value={u.stats.total} size={26} color={medal[idx]} />
                <span style={{ fontFamily: FONT_BODY, fontSize: 10, color: C.dim }}>{idx + 1}º lugar</span>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {rest.map((u, i) => (
          <div key={u.email} style={{
            display: "flex", alignItems: "center", gap: 12, padding: "10px 14px",
            background: u.email === myEmail ? `${C.gold}10` : C.pitch,
            border: `1px solid ${u.email === myEmail ? C.gold + "44" : C.line}`, borderRadius: 12,
          }}>
            <span style={{ fontFamily: FONT_NUM, color: C.dim, width: 26, fontSize: 14 }}>{i + 4}º</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: FONT_BODY, fontWeight: 600, fontSize: 14, color: C.light }}>{u.name}</div>
              <div style={{ fontFamily: FONT_BODY, fontSize: 11.5, color: C.dim }}>
                {u.stats.exacts} exatos · {u.stats.winners} vencedores · {u.stats.badges.map((b) => b.icon).join(" ")}
              </div>
            </div>
            <Digit value={u.stats.total} size={22} color={C.light} />
          </div>
        ))}
        {board.length === 0 && <p style={{ color: C.dim, fontFamily: FONT_BODY, textAlign: "center" }}>Ninguém pontuou ainda. O placar abre quando o primeiro jogo terminar.</p>}
      </div>
    </div>
  );
}

/* ---------------- meu desempenho ---------------- */
function MyStats({ email, matches, predictions }) {
  const st = computeStats(email, matches, predictions);
  const lv = levelInfo(st.total);
  const statBox = (label, value, Icon, color) => (
    <div style={{ flex: 1, minWidth: 90, background: C.pitch, border: `1px solid ${C.line}`, borderRadius: 12, padding: "12px 10px", textAlign: "center" }}>
      <Icon size={16} color={color} style={{ marginBottom: 4 }} />
      <div><Digit value={value} size={26} color={C.light} /></div>
      <div style={{ fontFamily: FONT_BODY, fontSize: 10.5, color: C.dim, textTransform: "uppercase", letterSpacing: "0.06em", marginTop: 2 }}>{label}</div>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ background: `linear-gradient(135deg, ${C.pitch2}, ${C.night})`, border: `1px solid ${C.line}`, borderRadius: 16, padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
          <span style={{ fontFamily: FONT_DISPLAY, fontSize: 22, color: C.gold, textTransform: "uppercase", letterSpacing: "0.04em" }}>{lv.name}</span>
          <span style={{ fontFamily: FONT_NUM, color: C.dim, fontSize: 13 }}>{st.total} / {lv.next} pts</span>
        </div>
        <div style={{ height: 8, background: C.night, borderRadius: 999, border: `1px solid ${C.line}` }}>
          <div style={{ height: "100%", width: `${lv.pct}%`, borderRadius: 999, background: `linear-gradient(90deg, ${C.gold}, #F6D27A)`, transition: "width .6s" }} />
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {statBox("Pontos", st.total, Trophy, C.gold)}
        {statBox("Exatos", st.exacts, Target, C.green)}
        {statBox("Sequência", st.streak, Flame, C.red)}
        {statBox("Recorde", st.bestStreak, TrendingUp, C.light)}
      </div>

      {st.badges.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {st.badges.map((b) => (
            <div key={b.name} style={{ background: `${C.gold}12`, border: `1px solid ${C.gold}44`, borderRadius: 12, padding: "8px 12px", fontFamily: FONT_BODY, fontSize: 12.5, color: C.light }}>
              <span style={{ fontSize: 16, marginRight: 6 }}>{b.icon}</span>
              <b>{b.name}</b> <span style={{ color: C.dim }}>— {b.desc}</span>
            </div>
          ))}
        </div>
      )}

      <div>
        <h3 style={{ fontFamily: FONT_DISPLAY, color: C.light, fontSize: 16, textTransform: "uppercase", letterSpacing: "0.06em", margin: "4px 0 10px" }}>Histórico</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {st.rows.slice().reverse().map(({ match, pred, score }) => (
            <div key={match.id} style={{ display: "flex", alignItems: "center", gap: 10, background: C.pitch, border: `1px solid ${C.line}`, borderRadius: 10, padding: "8px 12px", fontFamily: FONT_BODY, fontSize: 13 }}>
              {score.total > 0 ? <Check size={15} color={C.green} /> : <X size={15} color={C.red} />}
              <span style={{ flex: 1, color: C.light }}>{flag(match.home)} {match.home} {match.scoreHome}–{match.scoreAway} {match.away} {flag(match.away)}</span>
              <span style={{ fontFamily: FONT_NUM, color: C.dim }}>palpite {pred.h}×{pred.a}</span>
              <b style={{ fontFamily: FONT_NUM, color: score.total > 0 ? C.gold : C.red }}>+{score.total}</b>
            </div>
          ))}
          {st.rows.length === 0 && <p style={{ color: C.dim, fontFamily: FONT_BODY, fontSize: 13 }}>Seus resultados aparecem aqui quando os jogos que você palpitou terminarem.</p>}
        </div>
      </div>
    </div>
  );
}

/* ---------------- admin ---------------- */
function AdminPanel({ matches, setMatchesPersist, users, predictions }) {
  const [home, setHome] = useState("");
  const [away, setAway] = useState("");
  const [kick, setKick] = useState("");
  const [editing, setEditing] = useState(null); // matchId em edição de resultado
  const [rh, setRh] = useState(0);
  const [ra, setRa] = useState(0);

  const input = (v, set, ph, type = "text") => (
    <input
      value={v} onChange={(e) => set(e.target.value)} placeholder={ph} type={type}
      style={{
        flex: 1, minWidth: 120, background: C.night, color: C.light, border: `1px solid ${C.line}`,
        borderRadius: 10, padding: "10px 12px", fontFamily: FONT_BODY, fontSize: 13, colorScheme: "dark",
      }}
    />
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
        lines.push([users[em]?.name || em, em, `${m.home} x ${m.away}`, `${p.h}x${p.a}`, m.finished ? `${m.scoreHome}x${m.scoreAway}` : "-", s ? s.total : "-"].join(","));
      }
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "bolao-palpites.csv";
    a.click();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ background: C.pitch, border: `1px solid ${C.line}`, borderRadius: 14, padding: 16 }}>
        <h3 style={{ fontFamily: FONT_DISPLAY, color: C.gold, fontSize: 15, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 10px" }}>Novo jogo</h3>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {input(home, setHome, "Mandante")}
          {input(away, setAway, "Visitante")}
          {input(kick, setKick, "", "datetime-local")}
          <button onClick={addMatch} style={{ background: C.gold, color: C.night, border: "none", borderRadius: 10, padding: "10px 18px", fontFamily: FONT_BODY, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
            Adicionar
          </button>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <h3 style={{ fontFamily: FONT_DISPLAY, color: C.light, fontSize: 15, textTransform: "uppercase", letterSpacing: "0.06em", margin: 0 }}>
          Jogos ({matches.length}) · Participantes ({Object.keys(users).length})
        </h3>
        <div style={{ display: "flex", gap: 6 }}>
          <button onClick={async () => {
            if (confirm("Restaurar a tabela oficial da Copa 2026? Isso recria os 72 jogos da fase de grupos (resultados lançados serão perdidos).")) {
              await setMatchesPersist(buildSeedMatches());
            }
          }} style={{ background: "none", border: `1px solid ${C.line}`, color: C.dim, borderRadius: 10, padding: "7px 12px", fontFamily: FONT_BODY, fontSize: 12, cursor: "pointer" }}>
            ⚽ Restaurar tabela oficial
          </button>
          <button onClick={exportCSV} style={{ background: "none", border: `1px solid ${C.line}`, color: C.dim, borderRadius: 10, padding: "7px 12px", fontFamily: FONT_BODY, fontSize: 12, cursor: "pointer", display: "flex", gap: 5, alignItems: "center" }}>
            <Download size={13} /> Exportar CSV
          </button>
        </div>
      </div>

      {matches.map((m) => {
        const nPreds = Object.values(predictions).filter((ps) => ps[m.id]).length;
        return (
          <div key={m.id} style={{ background: C.pitch, border: `1px solid ${C.line}`, borderRadius: 12, padding: "12px 14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontFamily: FONT_BODY, fontWeight: 600, color: C.light, fontSize: 14 }}>
                  {flag(m.home)} {m.home} × {m.away} {flag(m.away)} {m.finished && <b style={{ color: C.gold }}>· {m.scoreHome}–{m.scoreAway}</b>}
                </div>
                <div style={{ fontFamily: FONT_BODY, fontSize: 11.5, color: C.dim }}>
                  {m.group ? `Grupo ${m.group} · ` : ""}{fmtKick(m.kickoff)}{m.venue ? ` · ${m.venue}` : ""} · {nPreds} palpite(s)
                </div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                {!m.finished && (
                  <button onClick={() => { setEditing(editing === m.id ? null : m.id); setRh(0); setRa(0); }}
                    style={{ background: C.gold, color: C.night, border: "none", borderRadius: 8, padding: "7px 12px", fontFamily: FONT_BODY, fontWeight: 600, fontSize: 12, cursor: "pointer" }}>
                    Lançar resultado
                  </button>
                )}
                <button onClick={async () => { if (confirm(`Excluir ${m.home} × ${m.away}?`)) await setMatchesPersist(matches.filter((x) => x.id !== m.id)); }}
                  style={{ background: "none", border: `1px solid ${C.red}55`, color: C.red, borderRadius: 8, padding: "7px 9px", cursor: "pointer" }}>
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
            {editing === m.id && (
              <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 12, justifyContent: "center" }}>
                <Stepper value={rh} onChange={setRh} />
                <span style={{ color: C.dim, fontFamily: FONT_NUM, fontSize: 20 }}>×</span>
                <Stepper value={ra} onChange={setRa} />
                <button onClick={() => setResult(m.id)} style={{ background: C.green, color: C.night, border: "none", borderRadius: 10, padding: "10px 16px", fontFamily: FONT_BODY, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
                  Confirmar
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- login ---------------- */
function AuthScreen({ onLogin, config, onClaimAdmin }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const field = (v, set, ph, type = "text") => (
    <input value={v} onChange={(e) => set(e.target.value)} placeholder={ph} type={type}
      style={{ width: "100%", boxSizing: "border-box", background: C.night, color: C.light, border: `1px solid ${C.line}`, borderRadius: 12, padding: "13px 14px", fontFamily: FONT_BODY, fontSize: 14, marginBottom: 10 }} />
  );
  return (
    <div style={{ maxWidth: 380, margin: "0 auto", paddingTop: 40, textAlign: "center" }}>
      <div style={{ fontFamily: FONT_DISPLAY, fontSize: 13, letterSpacing: "0.35em", color: C.gold, textTransform: "uppercase", marginBottom: 6 }}>Copa 2026</div>
      <h1 style={{ fontFamily: FONT_DISPLAY, fontSize: 52, color: C.light, margin: "0 0 4px", textTransform: "uppercase", letterSpacing: "0.02em", lineHeight: 1 }}>
        Bolão<span style={{ color: C.gold }}>.</span>
      </h1>
      <p style={{ fontFamily: FONT_BODY, color: C.dim, fontSize: 13.5, margin: "0 0 26px" }}>
        Chute o placar, some pontos, suba no ranking da firma.
      </p>
      <div style={{ background: C.pitch, border: `1px solid ${C.line}`, borderRadius: 16, padding: 20, textAlign: "left" }}>
        {field(name, setName, "Seu nome")}
        {field(email, setEmail, "Seu email", "email")}
        {err && <p style={{ color: C.red, fontFamily: FONT_BODY, fontSize: 12, margin: "0 0 8px" }}>{err}</p>}
        <button
          onClick={() => {
            if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email)) { setErr("Preencha nome e um email válido."); return; }
            onLogin(name.trim(), email.trim().toLowerCase());
          }}
          style={{ width: "100%", background: C.gold, color: C.night, border: "none", borderRadius: 12, padding: "13px", fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 16, textTransform: "uppercase", letterSpacing: "0.08em", cursor: "pointer" }}>
          Entrar em campo
        </button>
        {!config?.adminEmail && (
          <p style={{ fontFamily: FONT_BODY, fontSize: 11.5, color: C.dim, marginTop: 12, marginBottom: 0 }}>
            Primeiro acesso do organizador? Entre normalmente — você poderá assumir o painel de admin em seguida.
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------------- app ---------------- */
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

  const login = async (name, email) => {
    const u = { ...users, [email]: { name, email, joinedAt: users[email]?.joinedAt || new Date().toISOString() } };
    await sSet("users", u, true);
    await sSet("session", email, false);
    setUsers(u); setSession(email);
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

  if (loading) return (
    <div style={{ minHeight: "100vh", background: C.night, display: "flex", alignItems: "center", justifyContent: "center", color: C.dim, fontFamily: FONT_BODY }}>
      Abrindo os portões do estádio…
    </div>
  );

  const isAdmin = adminOk && (config?.adminEmail === session || !config);
  const upcoming = matches.filter((m) => !m.finished);
  const done = matches.filter((m) => m.finished);
  const myStats = session ? computeStats(session, matches, predictions) : null;
  const lv = myStats ? levelInfo(myStats.total) : null;

  const tabs = [
    { id: "jogos", label: "Jogos", icon: Calendar },
    { id: "ranking", label: "Ranking", icon: Trophy },
    { id: "eu", label: "Meu jogo", icon: Star },
    ...(adminOk ? [{ id: "admin", label: "Admin", icon: Shield }] : []),
  ];

  return (
    <div style={{ minHeight: "100vh", background: `radial-gradient(1200px 500px at 50% -10%, ${C.pitch2} 0%, ${C.night} 60%)`, paddingBottom: 60 }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@500;700&family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;700&display=swap');
        * { -webkit-tap-highlight-color: transparent; }
        button:focus-visible, input:focus-visible { outline: 2px solid ${C.gold}; outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
      `}</style>

      {!session ? (
        <div style={{ padding: "0 16px" }}>
          <AuthScreen onLogin={login} config={config} />
        </div>
      ) : (
        <div style={{ maxWidth: 560, margin: "0 auto", padding: "0 14px" }}>
          {/* header */}
          <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 2px 14px" }}>
            <div>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 24, color: C.light, textTransform: "uppercase", lineHeight: 1 }}>
                Bolão<span style={{ color: C.gold }}>.</span>
              </div>
              <div style={{ fontFamily: FONT_BODY, fontSize: 11.5, color: C.dim }}>
                {users[session]?.name} · <span style={{ color: C.gold }}>{lv.name}</span> · {myStats.total} pts
                {myStats.streak >= 3 && <span style={{ color: C.red }}> · 🔥{myStats.streak}</span>}
              </div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button onClick={loadAll} title="Atualizar" style={{ background: "none", border: `1px solid ${C.line}`, color: C.dim, borderRadius: 10, padding: 8, cursor: "pointer" }}><RefreshCw size={14} /></button>
              {!adminOk && <button onClick={() => setShowPin(!showPin)} title="Admin" style={{ background: "none", border: `1px solid ${C.line}`, color: C.dim, borderRadius: 10, padding: 8, cursor: "pointer" }}><Settings size={14} /></button>}
              <button onClick={async () => { await sSet("session", null, false); setSession(null); setAdminOk(false); }} title="Sair" style={{ background: "none", border: `1px solid ${C.line}`, color: C.dim, borderRadius: 10, padding: 8, cursor: "pointer" }}><LogOut size={14} /></button>
            </div>
          </header>

          {showPin && (
            <div style={{ background: C.pitch, border: `1px solid ${C.gold}44`, borderRadius: 12, padding: 14, marginBottom: 14, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontFamily: FONT_BODY, fontSize: 12.5, color: C.dim, flex: 1, minWidth: 160 }}>
                {config?.adminEmail ? "PIN do organizador:" : "Defina um PIN (4+ dígitos) e assuma o painel de admin:"}
              </span>
              <input type="password" value={pinInput} onChange={(e) => setPinInput(e.target.value)} placeholder="PIN"
                style={{ width: 90, background: C.night, color: C.light, border: `1px solid ${C.line}`, borderRadius: 8, padding: "8px 10px", fontFamily: FONT_NUM }} />
              <button onClick={claimOrEnterAdmin} style={{ background: C.gold, color: C.night, border: "none", borderRadius: 8, padding: "8px 14px", fontFamily: FONT_BODY, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>OK</button>
            </div>
          )}

          {/* tabs */}
          <nav style={{ display: "flex", gap: 6, marginBottom: 18, background: C.pitch, border: `1px solid ${C.line}`, borderRadius: 14, padding: 5 }}>
            {tabs.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} style={{
                flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                background: tab === t.id ? C.gold : "transparent", color: tab === t.id ? C.night : C.dim,
                border: "none", borderRadius: 10, padding: "9px 4px", fontFamily: FONT_BODY, fontWeight: 600,
                fontSize: 12.5, cursor: "pointer", transition: "all .15s",
              }}>
                <t.icon size={14} /> {t.label}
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
                background: active ? C.gold : C.pitch, color: active ? C.night : C.dim,
                border: `1px solid ${active ? C.gold : C.line}`, borderRadius: 999,
                padding: "6px 13px", fontFamily: FONT_BODY, fontWeight: 600, fontSize: 12,
                cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0,
              }}>{label}</button>
            );
            return (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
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
                  <p style={{ color: C.dim, fontFamily: FONT_BODY, textAlign: "center", fontSize: 13.5 }}>
                    Nenhum jogo neste filtro.
                  </p>
                )}
                {up.map((m) => (
                  <MatchCard key={m.id} match={m} pred={predictions[session]?.[m.id]} myEmail={session} onSave={savePred} allPreds={predictions} users={users} />
                ))}
                {dn.length > 0 && (
                  <>
                    <h3 style={{ fontFamily: FONT_DISPLAY, color: C.dim, fontSize: 13, textTransform: "uppercase", letterSpacing: "0.12em", margin: "10px 0 0", textAlign: "center" }}>— Encerrados —</h3>
                    {dn.slice().reverse().map((m) => (
                      <MatchCard key={m.id} match={m} pred={predictions[session]?.[m.id]} myEmail={session} onSave={savePred} allPreds={predictions} users={users} />
                    ))}
                  </>
                )}
              </div>
            );
          })()}

          {tab === "ranking" && <Leaderboard users={users} matches={matches} predictions={predictions} myEmail={session} />}
          {tab === "eu" && <MyStats email={session} matches={matches} predictions={predictions} />}
          {tab === "admin" && adminOk && <AdminPanel matches={matches} setMatchesPersist={setMatchesPersist} users={users} predictions={predictions} />}
        </div>
      )}
    </div>
  );
}
