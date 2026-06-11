/* ============================================================
   DIREÇÃO A — perfil "carteira de jogador", badges, timeline,
   customizador de avatar e toast de badge desbloqueada.
   Depende de direcao-a.jsx + bolao-shared.jsx.
   ============================================================ */

function ASectionTitle({ children, right }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "22px 0 10px" }}>
      <h3 style={{ fontFamily: A_DISPLAY, color: A.light, fontSize: 15, textTransform: "uppercase", letterSpacing: "0.1em", margin: 0, fontWeight: 400 }}>{children}</h3>
      {right && <span style={{ fontFamily: A_NUM, fontSize: 11, color: A.dim }}>{right}</span>}
    </div>
  );
}

/* badge figurinha — estilo A: hairline + foil discreto */
function ABadge({ b, delay = 0 }) {
  const r = BZ_RARITY[b.rarity];
  return (
    <div className="bz-in" style={{ animationDelay: `${delay}s`, textAlign: "center" }}>
      <div style={{
        position: "relative", borderRadius: 8, padding: 2, overflow: "hidden",
        background: b.unlocked ? r.foil : "rgba(140,163,150,.18)",
        backgroundSize: b.unlocked ? "300% 100%" : "auto",
      }} className={b.unlocked && (b.rarity === "lendaria" || b.rarity === "epica") ? "bz-foil" : ""}>
        <div style={{
          background: b.unlocked ? `linear-gradient(170deg, ${A.pitch2}, ${A.night})` : "rgba(13,27,19,.9)",
          borderRadius: 6, padding: "12px 4px 10px", display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
        }}>
          <span style={{
            fontSize: 26, lineHeight: 1.2,
            filter: b.unlocked ? "none" : "grayscale(1) brightness(.45)",
            opacity: b.unlocked ? 1 : 0.8,
          }}>{b.emoji}</span>
          {!b.unlocked && <span style={{ position: "absolute", top: 7, right: 7, fontSize: 9, color: A.dim }}>🔒</span>}
        </div>
      </div>
      <div style={{ fontFamily: A_BODY, fontSize: 9.5, fontWeight: 600, color: b.unlocked ? A.light : A.dim, marginTop: 6, lineHeight: 1.25 }}>{b.name}</div>
      <div style={{ fontSize: 8.5, color: b.unlocked ? r.color : A.dim, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: 2 }}>{r.name}</div>
      <div style={{ fontSize: 8.5, color: A.dim, marginTop: 2, lineHeight: 1.3, minHeight: 22 }}>{b.unlocked ? b.desc : b.hint}</div>
    </div>
  );
}

/* item de timeline */
function ATimelineItem({ e, last, delay = 0 }) {
  const statusColor = e.status === "exact" ? A_GOLD : e.status === "winner" ? A.blue : A.red;
  const node = e.type === "match"
    ? <span style={{ width: 9, height: 9, borderRadius: "50%", background: statusColor, boxShadow: `0 0 calc(8px * var(--bz-glow,1)) ${statusColor}`, display: "block" }}></span>
    : <span style={{ fontSize: 12, lineHeight: 1, display: "block", transform: "translateX(-2px)" }}>{e.emoji}</span>;
  return (
    <div className="bz-in" style={{ display: "grid", gridTemplateColumns: "16px 1fr", gap: 12, animationDelay: `${delay}s` }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: e.type === "match" ? 16 : 4 }}>
        {node}
        {!last && <span style={{ flex: 1, width: 1, background: A.line, marginTop: 6 }}></span>}
      </div>
      {e.type === "match" ? (
        <div style={{
          background: `linear-gradient(170deg, ${A.pitch}, rgba(6,11,8,.4))`,
          border: `1px solid ${e.status === "exact" ? aGold(40) : A.line}`,
          borderLeft: `3px solid ${statusColor}`,
          borderRadius: 8, padding: "10px 12px", marginBottom: 14,
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12.5, color: A.light, fontWeight: 600 }}>
              {bzFlag(e.home)} {e.home} <ANum v={`${e.real[0]}–${e.real[1]}`} size={13} color={A.light} glow={false}></ANum> {e.away} {bzFlag(e.away)}
            </span>
            <ANum v={`+${e.pts}`} size={20} color={statusColor}></ANum>
          </div>
          <div style={{ fontSize: 11, color: A.dim, margin: "4px 0 8px" }}>
            seu palpite <b style={{ fontFamily: A_NUM, color: A.light }}>{e.pred[0]}×{e.pred[1]}</b>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {e.rows.map(([st, label, pts], i) => (
              <span key={i} style={{
                fontSize: 10, padding: "3px 8px", borderRadius: 3, fontFamily: A_BODY, fontWeight: 600,
                color: st === "ok" ? A.light : A.dim,
                background: st === "ok" ? "rgba(61,166,107,.14)" : "rgba(217,92,61,.10)",
                border: `1px solid ${st === "ok" ? "rgba(61,166,107,.35)" : "rgba(217,92,61,.25)"}`,
              }}>{st === "ok" ? "✓" : "✗"} {label}{pts ? ` ${pts}` : ""}</span>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ marginBottom: 14, paddingTop: 1 }}>
          <span style={{
            fontSize: 11, fontWeight: 600, color: e.type === "streak" ? A.red : A_GOLD,
            textTransform: "uppercase", letterSpacing: "0.1em",
            border: `1px dashed ${e.type === "streak" ? "rgba(217,92,61,.45)" : aGold(45)}`,
            borderRadius: 4, padding: "5px 10px", display: "inline-block",
          }}>{e.label}</span>
        </div>
      )}
    </div>
  );
}

/* ---------------- A4 · PERFIL ---------------- */
function APerfil() {
  const p = BZ_PROFILE;
  const pct = (p.points / 125) * 100;
  const stat = (label, v, c = A.light, delay = 0) => (
    <div className="bz-in" style={{ background: `linear-gradient(170deg, ${A.pitch}, rgba(6,11,8,.4))`, border: `1px solid ${A.line}`, borderRadius: 8, padding: "12px 8px", textAlign: "center", animationDelay: `${delay}s` }}>
      <ANum v={v} size={24} color={c}></ANum>
      <div style={{ fontSize: 9, color: A.dim, textTransform: "uppercase", letterSpacing: "0.12em", marginTop: 5 }}>{label}</div>
    </div>
  );
  return (
    <ABackdrop style={{ padding: "20px 16px 26px" }}>
      {/* carteira de jogador */}
      <div className="bz-in" style={{
        background: `linear-gradient(160deg, ${A.pitch2}, rgba(6,11,8,.55))`,
        border: `1px solid ${A.line}`, borderTop: `2px solid ${aGold(70)}`,
        borderRadius: 12, padding: "18px 16px", position: "relative", overflow: "hidden",
      }}>
        <div className="bz-sweepbar" aria-hidden="true"></div>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <div className="bz-framepulse"><BzAvatar size={84} ring={4} mascot={p.mascot} shirt={p.shirt} frameIdx={p.levelIdx}></BzAvatar></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: A_DISPLAY, fontSize: 24, color: A.light, textTransform: "uppercase", lineHeight: 1.05, fontWeight: 400 }}>{p.name}</div>
            <div style={{ display: "flex", gap: 6, marginTop: 7, flexWrap: "wrap" }}>
              <APill color={A_GOLD} border={aGold(40)}>{BZ_LEVELS[p.levelIdx]}</APill>
              <APill>#{p.rank} de {p.totalPlayers}</APill>
              <APill color={A.red} border="rgba(217,92,61,.4)"><span className="bz-flame" style={{ display: "inline-block" }}>🔥</span> {p.streak}</APill>
            </div>
          </div>
        </div>
        {/* XP com marcos de nível */}
        <div style={{ marginTop: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 10, color: A.dim, textTransform: "uppercase", letterSpacing: "0.12em" }}>Progresso</span>
            <span style={{ fontFamily: A_NUM, fontSize: 11, color: A.dim }}>{p.points} pts · faltam {p.nextAt - p.points} p/ {BZ_LEVELS[p.levelIdx + 1]}</span>
          </div>
          <div style={{ position: "relative", height: 8, background: "rgba(6,11,8,.8)", borderRadius: 2, border: `1px solid ${A.line}` }}>
            <div className="bz-grow" style={{ position: "absolute", inset: 0, width: `${pct}%`, background: `linear-gradient(90deg, ${aGold(55)}, #F2CE6B)`, borderRadius: 2, boxShadow: `0 0 calc(10px * var(--bz-glow,1)) ${aGold(40)}` }}></div>
            {[1, 2, 3, 4].map((i) => (
              <span key={i} style={{ position: "absolute", left: `${i * 20}%`, top: -2, bottom: -2, width: 1, background: A.line }}></span>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 5 }}>
            {BZ_LEVELS.map((l, i) => (
              <span key={l} style={{ fontSize: 7.5, letterSpacing: "0.06em", textTransform: "uppercase", color: i <= p.levelIdx ? A_GOLD : A.dim, fontWeight: i === p.levelIdx ? 700 : 400 }}>{l}</span>
            ))}
          </div>
        </div>
      </div>

      {/* stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 14 }}>
        {stat("Pontos", p.points, A_GOLD, 0.1)}
        {stat("Exatos", p.exatos, A.light, 0.16)}
        {stat("Taxa de acerto", `${p.taxa}%`, A.green, 0.22)}
        {stat("Melhor rodada", p.melhorRodada, A.light, 0.28)}
        {stat("Sequência", p.streak, A.red, 0.34)}
        {stat("Recorde", p.best, A.light, 0.4)}
      </div>

      {/* badges */}
      <ASectionTitle right="4 de 8 desbloqueadas">Coleção</ASectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {BZ_BADGES.map((b, i) => <ABadge key={b.id} b={b} delay={0.3 + i * 0.06}></ABadge>)}
      </div>

      {/* timeline */}
      <ASectionTitle right="rodada 1">Linha do tempo</ASectionTitle>
      <div>
        {BZ_TIMELINE.map((e, i) => (
          <ATimelineItem key={i} e={e} last={i === BZ_TIMELINE.length - 1} delay={0.5 + i * 0.1}></ATimelineItem>
        ))}
      </div>
    </ABackdrop>
  );
}

/* ---------------- A5 · CUSTOMIZADOR DE AVATAR ---------------- */
function AAvatarEditor() {
  const [mascot, setMascot] = React.useState("craque");
  const [shirt, setShirt] = React.useState("#F2C53D");
  const [frameIdx, setFrameIdx] = React.useState(2);
  const myLevel = BZ_PROFILE.levelIdx;
  const swatch = (s) => (
    <button key={s.c} onClick={() => setShirt(s.c)} aria-label={s.id} style={{
      width: 36, height: 36, borderRadius: "50%", background: s.c, cursor: "pointer",
      border: shirt === s.c ? `2px solid ${A.light}` : "2px solid transparent",
      outline: shirt === s.c ? `1px solid ${aGold(70)}` : "none", outlineOffset: 2, padding: 0,
    }}></button>
  );
  return (
    <ABackdrop style={{ padding: "22px 18px 26px" }}>
      <div className="bz-in" style={{ textAlign: "center" }}>
        <div style={{ fontSize: 10.5, letterSpacing: "0.3em", color: A_GOLD, textTransform: "uppercase", fontWeight: 600 }}>Sua figurinha</div>
        <div style={{ display: "flex", justifyContent: "center", margin: "16px 0 8px" }}>
          <div className="bz-framepulse"><BzAvatar size={120} ring={5} mascot={mascot} shirt={shirt} frameIdx={frameIdx} initials="RL"></BzAvatar></div>
        </div>
        <div style={{ fontFamily: A_DISPLAY, fontSize: 22, color: A.light, textTransform: "uppercase", fontWeight: 400 }}>Rafa Lima</div>
        <div style={{ fontSize: 11, color: A.dim, marginTop: 3 }}>moldura <b style={{ color: A_GOLD }}>{BZ_FRAMES[frameIdx].name}</b></div>
      </div>

      <ASectionTitle>Mascote</ASectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {BZ_MASCOTS.map((m) => (
          <button key={m.id} onClick={() => setMascot(m.id)} style={{
            background: mascot === m.id ? aGold(12) : A.pitch, cursor: "pointer",
            border: `1px solid ${mascot === m.id ? aGold(55) : A.line}`, borderRadius: 8,
            padding: "10px 2px 8px", display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
          }}>
            <span style={{ fontSize: 24 }}>{m.emoji || <b style={{ fontFamily: A_NUM, fontSize: 17, color: A.light }}>RL</b>}</span>
            <span style={{ fontSize: 9, color: mascot === m.id ? A_GOLD : A.dim, fontFamily: A_BODY, fontWeight: 600 }}>{m.name}</span>
          </button>
        ))}
      </div>

      <ASectionTitle>Cor da camisa</ASectionTitle>
      <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>{BZ_SHIRTS.map(swatch)}</div>

      <ASectionTitle right={`seu nível: ${BZ_LEVELS[myLevel]}`}>Moldura</ASectionTitle>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {BZ_FRAMES.map((f, i) => {
          const locked = i > myLevel;
          return (
            <button key={f.id} onClick={() => !locked && setFrameIdx(i)} disabled={locked} style={{
              background: frameIdx === i ? aGold(12) : A.pitch, position: "relative",
              border: `1px solid ${frameIdx === i ? aGold(55) : A.line}`, borderRadius: 8,
              padding: "10px 4px 8px", cursor: locked ? "default" : "pointer",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 5,
              opacity: locked ? 0.55 : 1,
            }}>
              <span style={{ width: 30, height: 30, borderRadius: "50%", background: f.grad, display: "block", filter: locked ? "grayscale(.8)" : "none" }}></span>
              <span style={{ fontSize: 9, color: frameIdx === i ? A_GOLD : A.dim, fontFamily: A_BODY, fontWeight: 600 }}>{f.name}</span>
              {locked && <span style={{ position: "absolute", top: 6, right: 7, fontSize: 9 }}>🔒</span>}
            </button>
          );
        })}
      </div>
      <div style={{ fontSize: 10.5, color: A.dim, marginTop: 8 }}>Molduras são desbloqueadas conforme você sobe de nível.</div>

      <button style={{
        width: "100%", marginTop: 18, background: `linear-gradient(180deg, #F2CE6B, #E8B23A)`, color: A.night,
        border: "none", borderRadius: 6, padding: "14px", fontFamily: A_DISPLAY, fontWeight: 400,
        fontSize: 16, textTransform: "uppercase", letterSpacing: "0.1em", cursor: "pointer",
      }}>Salvar figurinha</button>
    </ABackdrop>
  );
}

/* ---------------- A6 · TOAST DE BADGE DESBLOQUEADA ---------------- */
function AToast() {
  const [run, setRun] = React.useState(0);
  const b = BZ_BADGES[2]; // Fiel da Rodada (rara)
  const r = BZ_RARITY[b.rarity];
  return (
    <ABackdrop style={{ padding: "16px" }}>
      {/* contexto de fundo, escurecido */}
      <div style={{ opacity: 0.3, pointerEvents: "none", filter: "saturate(.7)" }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center", padding: "8px 4px 16px" }}>
          <BzAvatar size={42} ring={3} mascot="craque" shirt="#F2C53D" frameIdx={2}></BzAvatar>
          <div>
            <div style={{ fontFamily: A_DISPLAY, fontSize: 16, color: A.light, textTransform: "uppercase", fontWeight: 400 }}>Rafa Lima</div>
            <div style={{ fontSize: 11, color: A.dim }}>Titular · 62 pts</div>
          </div>
        </div>
        {[0, 1].map((i) => (
          <div key={i} style={{ height: 64, background: A.pitch, border: `1px solid ${A.line}`, borderRadius: 8, marginBottom: 10 }}></div>
        ))}
      </div>

      {/* toast premium */}
      <div key={run} className="bz-toastin" style={{
        position: "absolute", top: 14, left: 14, right: 14, zIndex: 10,
        background: `linear-gradient(170deg, ${A.pitch2}, ${A.night})`,
        border: `1px solid ${r.color}66`, borderRadius: 10, padding: "12px 14px",
        display: "flex", gap: 12, alignItems: "center", overflow: "hidden",
        boxShadow: `0 12px 40px rgba(0,0,0,.6), 0 0 calc(24px * var(--bz-glow,1)) ${r.color}22`,
      }}>
        <div className="bz-shine" aria-hidden="true"></div>
        <div className="bz-medalflip" style={{ borderRadius: 8, padding: 2, background: r.foil, backgroundSize: "300% 100%" }}>
          <div style={{ width: 46, height: 46, borderRadius: 6, background: A.night, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>{b.emoji}</div>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 9, letterSpacing: "0.22em", textTransform: "uppercase", color: r.color, fontWeight: 700 }}>Badge desbloqueada</div>
          <div style={{ fontFamily: A_DISPLAY, fontSize: 18, color: A.light, textTransform: "uppercase", lineHeight: 1.1, marginTop: 2, fontWeight: 400 }}>{b.name}</div>
          <div style={{ fontSize: 10.5, color: A.dim, marginTop: 2 }}>{b.desc} · <b style={{ color: r.color }}>{r.name}</b></div>
        </div>
      </div>

      <button onClick={() => setRun(run + 1)} style={{ position: "absolute", bottom: 14, left: 16, right: 16, background: "none", border: `1px dashed ${A.line}`, color: A.dim, borderRadius: 6, padding: 8, fontSize: 11, cursor: "pointer", fontFamily: A_BODY }}>↺ repetir desbloqueio</button>
    </ABackdrop>
  );
}

Object.assign(window, { ASectionTitle, ABadge, ATimelineItem, APerfil, AAvatarEditor, AToast });
