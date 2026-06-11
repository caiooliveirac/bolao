/* ============================================================
   DIREÇÃO B — perfil "cromo de jogador", coleção de badges,
   timeline, customizador de avatar e toast holográfico.
   Depende de direcao-b.jsx + bolao-shared.jsx.
   ============================================================ */

function BSectionTitle({ children, right }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "22px 0 10px" }}>
      <BDisp size={15}>{children}</BDisp>
      {right && <span style={{ fontFamily: B_NUM, fontSize: 11, color: B.dim }}>{right}</span>}
    </div>
  );
}

/* badge como cromo de álbum */
function BBadge({ b, delay = 0 }) {
  const r = BZ_RARITY[b.rarity];
  return (
    <div className="bz-in-pop" style={{ animationDelay: `${delay}s`, textAlign: "center" }}>
      {b.unlocked ? (
        <BSticker foil={r.foil} radius={8} tilt={delay % 0.12 > 0.06 ? 1.5 : -1.5} className={b.rarity === "lendaria" || b.rarity === "epica" ? "bz-foil" : ""}>
          <div style={{ background: `linear-gradient(170deg, ${B.pitch2}, ${B.night})`, padding: "13px 2px 11px", display: "flex", justifyContent: "center" }}>
            <span style={{ fontSize: 27, lineHeight: 1.2 }}>{b.emoji}</span>
          </div>
        </BSticker>
      ) : (
        <div style={{
          borderRadius: 12, border: `1.5px dashed ${B.line}`, padding: "14px 2px 12px",
          background: "rgba(17,37,26,.5)", position: "relative",
          display: "flex", justifyContent: "center",
        }}>
          <span style={{ fontSize: 27, lineHeight: 1.2, filter: "grayscale(1) brightness(.4)", opacity: 0.75 }}>{b.emoji}</span>
          <span style={{ position: "absolute", top: 6, right: 7, fontSize: 9, color: B.dim }}>🔒</span>
        </div>
      )}
      <div style={{ fontSize: 9.5, fontWeight: 800, color: b.unlocked ? B.light : B.dim, marginTop: 7, lineHeight: 1.25, textTransform: "uppercase", letterSpacing: "0.02em" }}>{b.name}</div>
      <div style={{ fontSize: 8.5, color: b.unlocked ? r.color : B.dim, textTransform: "uppercase", letterSpacing: "0.12em", marginTop: 2, fontWeight: 700 }}>{r.name}</div>
      <div style={{ fontSize: 8.5, color: B.dim, marginTop: 2, lineHeight: 1.3, minHeight: 22 }}>{b.unlocked ? b.desc : b.hint}</div>
    </div>
  );
}

function BTimelineItem({ e, last, delay = 0 }) {
  const statusColor = e.status === "exact" ? B_GOLD : e.status === "winner" ? B.blue : B.red;
  return (
    <div className="bz-in" style={{ display: "grid", gridTemplateColumns: "18px 1fr", gap: 10, animationDelay: `${delay}s` }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: e.type === "match" ? 16 : 4 }}>
        {e.type === "match"
          ? <span style={{ width: 10, height: 10, borderRadius: "50%", background: statusColor, border: "2px solid #F4F7F2", display: "block", boxSizing: "border-box" }}></span>
          : <span style={{ fontSize: 13, lineHeight: 1 }}>{e.emoji}</span>}
        {!last && <span style={{ flex: 1, width: 2, background: `${B.line}88`, marginTop: 6, borderRadius: 2 }}></span>}
      </div>
      {e.type === "match" ? (
        <div style={{
          background: `linear-gradient(170deg, ${B.pitch}, rgba(10,24,18,.5))`,
          border: `1.5px solid ${e.status === "exact" ? bGold(50) : B.line}`,
          borderRadius: 14, padding: "11px 13px", marginBottom: 14,
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12.5, color: B.light, fontWeight: 700 }}>
              {bzFlag(e.home)} {e.home} <BNum v={`${e.real[0]}–${e.real[1]}`} size={13} color={B.light} glow={false}></BNum> {e.away} {bzFlag(e.away)}
            </span>
            <BNum v={`+${e.pts}`} size={20} color={statusColor}></BNum>
          </div>
          <div style={{ fontSize: 11, color: B.dim, margin: "4px 0 8px", fontWeight: 600 }}>
            seu palpite <b style={{ fontFamily: B_NUM, color: B.light }}>{e.pred[0]}×{e.pred[1]}</b>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {e.rows.map(([st, label, pts], i) => (
              <span key={i} style={{
                fontSize: 10, padding: "3px 10px", borderRadius: 999, fontWeight: 700,
                color: st === "ok" ? B.light : B.dim,
                background: st === "ok" ? "rgba(70,184,120,.16)" : "rgba(224,106,74,.12)",
                border: `1px solid ${st === "ok" ? "rgba(70,184,120,.4)" : "rgba(224,106,74,.3)"}`,
              }}>{st === "ok" ? "✓" : "✗"} {label}{pts ? ` ${pts}` : ""}</span>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ marginBottom: 14 }}>
          <span style={{
            fontSize: 10.5, fontWeight: 800, color: B.night, textTransform: "uppercase", letterSpacing: "0.08em",
            background: e.type === "streak" ? `linear-gradient(90deg, #F2CE6B, ${e.emoji === "🔥" ? "#E06A4A" : "#E8B23A"})` : "linear-gradient(90deg, #F2CE6B, #E8B23A)",
            borderRadius: 999, padding: "5px 12px", display: "inline-block",
          }}>{e.label}</span>
        </div>
      )}
    </div>
  );
}

/* ---------------- B4 · PERFIL ---------------- */
function BPerfil() {
  const p = BZ_PROFILE;
  const pct = (p.points / 125) * 100;
  const statPill = (label, v, c = B.light, delay = 0) => (
    <div className="bz-in" style={{ background: "rgba(17,37,26,.7)", border: `1px solid ${B.line}`, borderRadius: 14, padding: "11px 6px", textAlign: "center", animationDelay: `${delay}s` }}>
      <BNum v={v} size={22} color={c}></BNum>
      <div style={{ fontSize: 8.5, color: B.dim, textTransform: "uppercase", letterSpacing: "0.12em", marginTop: 5, fontWeight: 700 }}>{label}</div>
    </div>
  );
  return (
    <BBackdrop style={{ padding: "22px 16px 26px" }}>
      {/* cromo de jogador */}
      <div style={{ display: "flex", justifyContent: "center" }}>
        <BSticker className="bz-in-pop bz-foil" foil={B_HOLO} tilt={-1.5} style={{ width: 270 }}>
          <div style={{ background: `linear-gradient(170deg, ${B.pitch2}, ${B.night})`, padding: "18px 16px 16px", textAlign: "center", position: "relative" }}>
            <div style={{ position: "absolute", top: 10, left: 12, fontFamily: B_NUM, fontSize: 10, color: B.dim }}>Nº {String(p.rank).padStart(2, "0")}</div>
            <div style={{ position: "absolute", top: 10, right: 12, fontSize: 12 }} className="bz-flame">🔥<b style={{ fontFamily: B_NUM, fontSize: 11, color: B.red }}>{p.streak}</b></div>
            <div style={{ display: "flex", justifyContent: "center", marginTop: 4 }}>
              <div className="bz-framepulse"><BzAvatar size={92} ring={4} mascot={p.mascot} shirt={p.shirt} frameIdx={p.levelIdx}></BzAvatar></div>
            </div>
            <BDisp size={22} style={{ display: "block", marginTop: 10 }}>{p.name}</BDisp>
            <div style={{ display: "inline-flex", gap: 6, marginTop: 8 }}>
              <BPill color={B_GOLD} border={bGold(50)}>{BZ_LEVELS[p.levelIdx]}</BPill>
              <BPill>#{p.rank} de {p.totalPlayers}</BPill>
            </div>
            {/* XP */}
            <div style={{ marginTop: 14, textAlign: "left" }}>
              <div style={{ position: "relative", height: 10, background: "#0A1410", borderRadius: 999, border: `1px solid ${B.line}` }}>
                <div className="bz-grow" style={{ position: "absolute", inset: 1, width: `${pct}%`, background: B_HOLO, backgroundSize: "300% 100%", borderRadius: 999 }}></div>
                {[1, 2, 3, 4].map((i) => <span key={i} style={{ position: "absolute", left: `${i * 20}%`, top: 2, bottom: 2, width: 1.5, background: "rgba(10,20,16,.8)", borderRadius: 2 }}></span>)}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 5 }}>
                <span style={{ fontSize: 9, color: B.dim, fontWeight: 700 }}>{p.points} pts</span>
                <span style={{ fontSize: 9, color: B_GOLD, fontWeight: 700 }}>faltam {p.nextAt - p.points} p/ {BZ_LEVELS[p.levelIdx + 1]}</span>
              </div>
            </div>
          </div>
        </BSticker>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 18 }}>
        {statPill("Pontos", p.points, B_GOLD, 0.15)}
        {statPill("Exatos", p.exatos, B.light, 0.21)}
        {statPill("Taxa", `${p.taxa}%`, B.green, 0.27)}
        {statPill("M. rodada", p.melhorRodada, B.light, 0.33)}
        {statPill("Sequência", p.streak, B.red, 0.39)}
        {statPill("Recorde", p.best, B.light, 0.45)}
      </div>

      <BSectionTitle right="4 / 8 coladas">Álbum de conquistas</BSectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 9 }}>
        {BZ_BADGES.map((b, i) => <BBadge key={b.id} b={b} delay={0.3 + i * 0.06}></BBadge>)}
      </div>

      <BSectionTitle right="rodada 1">Linha do tempo</BSectionTitle>
      <div>
        {BZ_TIMELINE.map((e, i) => (
          <BTimelineItem key={i} e={e} last={i === BZ_TIMELINE.length - 1} delay={0.5 + i * 0.1}></BTimelineItem>
        ))}
      </div>
    </BBackdrop>
  );
}

/* ---------------- B5 · CUSTOMIZADOR ---------------- */
function BAvatarEditor() {
  const [mascot, setMascot] = React.useState("mascote");
  const [shirt, setShirt] = React.useState("#46B878");
  const [frameIdx, setFrameIdx] = React.useState(2);
  const myLevel = BZ_PROFILE.levelIdx;
  return (
    <BBackdrop style={{ padding: "22px 18px 26px" }}>
      <div className="bz-in" style={{ textAlign: "center" }}>
        <span style={{ fontSize: 10.5, letterSpacing: "0.3em", color: B_GOLD, textTransform: "uppercase", fontWeight: 800 }}>Monte sua figurinha</span>
        <div style={{ display: "flex", justifyContent: "center", margin: "16px 0 4px" }}>
          <BSticker foil={BZ_FRAMES[frameIdx].grad} tilt={-2} radius={16} className="bz-in-pop">
            <div style={{ background: `linear-gradient(170deg, ${B.pitch2}, ${B.night})`, padding: "16px 22px 12px", textAlign: "center" }}>
              <BzAvatar size={96} ring={4} mascot={mascot} shirt={shirt} frameIdx={frameIdx} initials="RL"></BzAvatar>
              <BDisp size={15} style={{ display: "block", marginTop: 10 }}>Rafa Lima</BDisp>
              <div style={{ fontSize: 8.5, color: B.dim, letterSpacing: "0.18em", textTransform: "uppercase", marginTop: 3, fontWeight: 700 }}>{BZ_FRAMES[frameIdx].name}</div>
            </div>
          </BSticker>
        </div>
      </div>

      <BSectionTitle>Mascote</BSectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {BZ_MASCOTS.map((m) => (
          <button key={m.id} onClick={() => setMascot(m.id)} style={{
            background: mascot === m.id ? bGold(14) : "rgba(17,37,26,.7)", cursor: "pointer",
            border: `1.5px solid ${mascot === m.id ? bGold(60) : B.line}`, borderRadius: 12,
            padding: "10px 2px 8px", display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
          }}>
            <span style={{ fontSize: 24 }}>{m.emoji || <b style={{ fontFamily: B_NUM, fontSize: 17, color: B.light }}>RL</b>}</span>
            <span style={{ fontSize: 9, color: mascot === m.id ? B_GOLD : B.dim, fontWeight: 700 }}>{m.name}</span>
          </button>
        ))}
      </div>

      <BSectionTitle>Cor da camisa</BSectionTitle>
      <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
        {BZ_SHIRTS.map((s) => (
          <button key={s.c} onClick={() => setShirt(s.c)} aria-label={s.id} style={{
            width: 38, height: 38, borderRadius: 12, background: s.c, cursor: "pointer",
            border: shirt === s.c ? "3px solid #F4F7F2" : "3px solid transparent",
            boxShadow: shirt === s.c ? `0 0 0 1.5px ${bGold(80)}` : "none", padding: 0,
          }}></button>
        ))}
      </div>

      <BSectionTitle right={`seu nível: ${BZ_LEVELS[myLevel]}`}>Moldura</BSectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {BZ_FRAMES.map((f, i) => {
          const locked = i > myLevel;
          return (
            <button key={f.id} onClick={() => !locked && setFrameIdx(i)} disabled={locked} style={{
              background: frameIdx === i ? bGold(14) : "rgba(17,37,26,.7)", position: "relative",
              border: `1.5px solid ${frameIdx === i ? bGold(60) : B.line}`, borderRadius: 12,
              padding: "10px 4px 8px", cursor: locked ? "default" : "pointer",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 5,
              opacity: locked ? 0.55 : 1,
            }}>
              <span style={{ width: 30, height: 30, borderRadius: 10, background: f.grad, display: "block", filter: locked ? "grayscale(.8)" : "none" }}></span>
              <span style={{ fontSize: 9, color: frameIdx === i ? B_GOLD : B.dim, fontWeight: 700 }}>{f.name}</span>
              {locked && <span style={{ position: "absolute", top: 6, right: 7, fontSize: 9 }}>🔒</span>}
            </button>
          );
        })}
      </div>
      <div style={{ fontSize: 10.5, color: B.dim, marginTop: 8, fontWeight: 600 }}>Suba de nível para desbloquear molduras raras.</div>

      <button style={{ width: "100%", marginTop: 18, border: "none", borderRadius: 12, padding: 3, cursor: "pointer", background: B_HOLO, backgroundSize: "300% 100%" }} className="bz-foil">
        <span style={{ display: "block", background: `linear-gradient(180deg, #F2CE6B, #E8B23A)`, borderRadius: 9, padding: "13px" }}>
          <BDisp size={15} color={B.night}>Colar no álbum</BDisp>
        </span>
      </button>
    </BBackdrop>
  );
}

/* ---------------- B6 · TOAST DE BADGE ---------------- */
function BToast() {
  const [run, setRun] = React.useState(0);
  const b = BZ_BADGES[2];
  const r = BZ_RARITY[b.rarity];
  return (
    <BBackdrop style={{ padding: 16 }}>
      <div style={{ opacity: 0.3, pointerEvents: "none", filter: "saturate(.7)" }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center", padding: "8px 4px 16px" }}>
          <BzAvatar size={42} ring={3} mascot="mascote" shirt="#46B878" frameIdx={2}></BzAvatar>
          <div>
            <BDisp size={15}>Rafa Lima</BDisp>
            <div style={{ fontSize: 11, color: B.dim, fontWeight: 600 }}>Titular · 62 pts</div>
          </div>
        </div>
        {[0, 1].map((i) => <div key={i} style={{ height: 64, background: B.pitch, border: `1px solid ${B.line}`, borderRadius: 14, marginBottom: 10 }}></div>)}
      </div>

      <div key={run} className="bz-toastin" style={{ position: "absolute", top: 14, left: 14, right: 14, zIndex: 10 }}>
        <BSticker foil={r.foil} radius={12} className="bz-foil">
          <div style={{ background: `linear-gradient(170deg, ${B.pitch2}, ${B.night})`, padding: "12px 14px", display: "flex", gap: 12, alignItems: "center", position: "relative", overflow: "hidden" }}>
            <div className="bz-shine" aria-hidden="true"></div>
            <div className="bz-medalflip" style={{ width: 48, height: 48, borderRadius: 10, background: "#0A1410", border: `1px solid ${r.color}55`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 25, flexShrink: 0 }}>{b.emoji}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 9, letterSpacing: "0.22em", textTransform: "uppercase", color: r.color, fontWeight: 800 }}>Figurinha nova!</div>
              <BDisp size={17} style={{ display: "block", marginTop: 2 }}>{b.name}</BDisp>
              <div style={{ fontSize: 10.5, color: B.dim, marginTop: 2, fontWeight: 600 }}>{b.desc} · <b style={{ color: r.color }}>{r.name}</b></div>
            </div>
          </div>
        </BSticker>
      </div>

      <button onClick={() => setRun(run + 1)} style={{ position: "absolute", bottom: 14, left: 16, right: 16, background: "none", border: `1px dashed ${B.line}`, color: B.dim, borderRadius: 10, padding: 8, fontSize: 11, cursor: "pointer", fontFamily: B_BODY, fontWeight: 600 }}>↺ repetir desbloqueio</button>
    </BBackdrop>
  );
}

Object.assign(window, { BSectionTitle, BBadge, BTimelineItem, BPerfil, BAvatarEditor, BToast });
