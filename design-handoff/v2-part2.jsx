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
