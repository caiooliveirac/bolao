/* ============================================================
   DIREÇÃO A — "TRANSMISSÃO"
   Broadcast premium de noite de jogo: quase-preto esverdeado,
   refletores, hairlines, Anton condensada + Space Grotesk tabular.
   Motion cirúrgico e snappy, brilho contido.
   ============================================================ */

const A = {
  night: "#060B08", pitch: "#0D1B13", pitch2: "#122418", line: "#1E3D2B",
  light: "#F2F5F0", dim: "#8CA396", red: "#D95C3D", green: "#3DA66B", blue: "#5BA8E8",
};
const A_GOLD = "var(--bz-gold, #E8B23A)";
const aGold = (p) => `color-mix(in srgb, ${A_GOLD} ${p}%, transparent)`;
const A_DISPLAY = "'Anton', 'Arial Narrow', sans-serif";
const A_NUM = "'Space Grotesk', monospace";
const A_BODY = "'IBM Plex Sans', system-ui, sans-serif";

function ANum({ v, size = 40, color = A.light, glow = true, style = {} }) {
  return (
    <span style={{
      fontFamily: A_NUM, fontWeight: 700, fontSize: size, lineHeight: 1, color,
      fontVariantNumeric: "tabular-nums", letterSpacing: "-0.01em",
      textShadow: glow ? `0 0 calc(${Math.round(size * 0.45)}px * var(--bz-glow, 1)) ${color === A.light ? "rgba(242,245,240,.30)" : aGold(38)}` : "none",
      ...style,
    }}>{v}</span>
  );
}

function APill({ children, color = A.dim, bg = "transparent", border }) {
  return (
    <span style={{
      fontFamily: A_BODY, fontSize: 10, fontWeight: 600, letterSpacing: "0.12em",
      textTransform: "uppercase", color, background: bg,
      border: `1px solid ${border || A.line}`, borderRadius: 3, padding: "4px 9px",
      display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap",
    }}>{children}</span>
  );
}

/* fundo: refletores + linhas de campo */
function ABackdrop({ children, height, style = {} }) {
  return (
    <div style={{
      position: "relative", width: "100%", height: height || "100%", overflow: "hidden",
      background: `
        radial-gradient(420px 240px at 18% -8%, rgba(242,245,240,.07), transparent 70%),
        radial-gradient(420px 240px at 82% -8%, rgba(242,245,240,.05), transparent 70%),
        radial-gradient(900px 520px at 50% -12%, ${A.pitch2} 0%, ${A.night} 62%)`,
      fontFamily: A_BODY, ...style,
    }}>
      <svg width="390" height="260" viewBox="0 0 390 260" style={{ position: "absolute", bottom: -120, left: 0, opacity: 0.14 }} aria-hidden="true">
        <circle cx="195" cy="130" r="86" fill="none" stroke={A.line} strokeWidth="1.5"></circle>
        <line x1="0" y1="130" x2="390" y2="130" stroke={A.line} strokeWidth="1.5"></line>
        <circle cx="195" cy="130" r="4" fill={A.line}></circle>
      </svg>
      <div style={{ position: "relative", zIndex: 1, height: "100%" }}>{children}</div>
    </div>
  );
}

function AInput({ placeholder, type = "text" }) {
  return (
    <input placeholder={placeholder} type={type} style={{
      width: "100%", boxSizing: "border-box", background: "rgba(6,11,8,.7)", color: A.light,
      border: `1px solid ${A.line}`, borderRadius: 6, padding: "14px 14px",
      fontFamily: A_BODY, fontSize: 14, marginBottom: 10, outline: "none",
    }}></input>
  );
}

/* ---------------- A1 · LOGIN ---------------- */
function ALogin() {
  const match = bzNextMatch();
  const t = useBzCountdown(match.kickoff);
  const block = (v, label) => (
    <div style={{ textAlign: "center", minWidth: 56 }}>
      <div style={{ background: "rgba(6,11,8,.75)", border: `1px solid ${A.line}`, borderRadius: 6, padding: "8px 4px 6px" }}>
        <ANum v={String(v).padStart(2, "0")} size={26} color={A_GOLD}></ANum>
      </div>
      <div style={{ fontSize: 9, letterSpacing: "0.14em", color: A.dim, textTransform: "uppercase", marginTop: 5, fontFamily: A_BODY }}>{label}</div>
    </div>
  );
  return (
    <ABackdrop>
      <div style={{ padding: "34px 22px 0", textAlign: "center" }}>
        <div className="bz-in" style={{ fontFamily: A_BODY, fontSize: 10.5, letterSpacing: "0.42em", color: A_GOLD, textTransform: "uppercase", fontWeight: 600 }}>Copa 2026</div>
        <h1 className="bz-in" style={{ fontFamily: A_DISPLAY, fontSize: 58, color: A.light, margin: "4px 0 2px", textTransform: "uppercase", letterSpacing: "0.01em", lineHeight: 1, animationDelay: ".06s", fontWeight: 400 }}>
          Bolão<span style={{ color: A_GOLD }}>.</span>
        </h1>
        <p className="bz-in" style={{ color: A.dim, fontSize: 13, margin: "2px 0 22px", animationDelay: ".12s" }}>Chute o placar. Suba no ranking da firma.</p>

        {/* hero do próximo jogo */}
        <div className="bz-in" style={{
          background: `linear-gradient(170deg, ${A.pitch2}, rgba(6,11,8,.4))`,
          border: `1px solid ${A.line}`, borderTop: `2px solid ${aGold(70)}`,
          borderRadius: 10, padding: "16px 14px 18px", animationDelay: ".18s",
          position: "relative", overflow: "hidden",
        }}>
          <div className="bz-sweepbar" aria-hidden="true"></div>
          <APill color={A_GOLD} border={aGold(35)}>Próximo jogo · Grupo {match.group}</APill>
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 8, margin: "16px 0 4px" }}>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 42, lineHeight: 1 }}>{bzFlag(match.home)}</div>
              <div style={{ fontFamily: A_DISPLAY, fontSize: 17, color: A.light, textTransform: "uppercase", marginTop: 6, fontWeight: 400 }}>{match.home}</div>
            </div>
            <span style={{ fontFamily: A_NUM, color: A.dim, fontSize: 18, padding: "0 6px" }}>vs</span>
            <div style={{ textAlign: "left" }}>
              <div style={{ fontSize: 42, lineHeight: 1 }}>{bzFlag(match.away)}</div>
              <div style={{ fontFamily: A_DISPLAY, fontSize: 17, color: A.light, textTransform: "uppercase", marginTop: 6, fontWeight: 400 }}>{match.away}</div>
            </div>
          </div>
          <div style={{ fontSize: 11.5, color: A.dim, marginBottom: 14 }}>{match.venue} · hoje</div>
          <div style={{ display: "flex", justifyContent: "center", gap: 8 }}>
            {t.d > 0 && block(t.d, "dias")}
            {block(t.h, "horas")}
            {block(t.m, "min")}
            {block(t.s, "seg")}
          </div>
        </div>

        {/* formulário */}
        <div className="bz-in" style={{ marginTop: 18, textAlign: "left", animationDelay: ".26s" }}>
          <AInput placeholder="Seu nome"></AInput>
          <AInput placeholder="Seu email" type="email"></AInput>
          <button style={{
            width: "100%", background: `linear-gradient(180deg, #F2CE6B, ${A_GOLD.includes("var") ? "#E8B23A" : A_GOLD})`,
            color: A.night, border: "none", borderRadius: 6, padding: "15px",
            fontFamily: A_DISPLAY, fontSize: 18, textTransform: "uppercase", letterSpacing: "0.1em",
            cursor: "pointer", boxShadow: `0 4px 24px ${aGold(28)}`, fontWeight: 400,
          }}>Entrar em campo</button>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 14 }}>
            <div style={{ display: "flex" }}>
              <BzAvatar size={22} ring={2} mascot="goleiro" shirt="#3D7BD9" frameIdx={1}></BzAvatar>
              <BzAvatar size={22} ring={2} mascot="torcida" shirt="#D95C3D" frameIdx={2} style={{ marginLeft: -7 }}></BzAvatar>
              <BzAvatar size={22} ring={2} mascot="narrador" shirt="#3DA66B" frameIdx={3} style={{ marginLeft: -7 }}></BzAvatar>
            </div>
            <span style={{ fontSize: 12, color: A.dim }}>23 colegas já estão jogando</span>
          </div>
        </div>
      </div>
    </ABackdrop>
  );
}

/* ---------------- stepper interativo ---------------- */
function AStepper({ value, onChange, disabled }) {
  const [flash, setFlash] = React.useState(false);
  const set = (d) => {
    onChange(Math.max(0, Math.min(15, value + d)));
    setFlash(true); setTimeout(() => setFlash(false), 250);
  };
  const btn = (d, label) => (
    <button onClick={() => set(d)} disabled={disabled} aria-label={d > 0 ? "Aumentar" : "Diminuir"} style={{
      width: 48, height: 30, display: "flex", alignItems: "center", justifyContent: "center",
      background: disabled ? "transparent" : A.pitch2, color: disabled ? A.line : A.dim,
      border: `1px solid ${A.line}`, borderRadius: 5, cursor: disabled ? "default" : "pointer",
      fontFamily: A_NUM, fontSize: 16, fontWeight: 700, padding: 0,
    }}>{label}</button>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      {btn(1, "+")}
      <div style={{
        background: "rgba(6,11,8,.8)", border: `1px solid ${flash ? aGold(60) : A.line}`,
        borderRadius: 6, width: 56, padding: "6px 0", textAlign: "center", transition: "border-color .25s",
      }}>
        <ANum v={value} size={40} color={disabled ? A.dim : A_GOLD}></ANum>
      </div>
      {btn(-1, "−")}
    </div>
  );
}

function ATeam({ name, side }) {
  return (
    <div style={{ textAlign: side === "h" ? "right" : "left" }}>
      <div style={{ fontSize: 36, lineHeight: 1 }}>{bzFlag(name)}</div>
      <div style={{ fontFamily: A_DISPLAY, fontSize: 16, color: A.light, textTransform: "uppercase", marginTop: 5, fontWeight: 400, letterSpacing: "0.02em" }}>{name}</div>
    </div>
  );
}

/* ---------------- A2 · CARD DE PALPITE ABERTO ---------------- */
function ACardOpen() {
  const [h, setH] = React.useState(2);
  const [a, setA] = React.useState(1);
  const [saved, setSaved] = React.useState(0);
  return (
    <ABackdrop style={{ padding: "20px 16px" }}>
      <div className="bz-in" style={{
        background: `linear-gradient(170deg, ${A.pitch}, rgba(6,11,8,.5))`,
        border: `1px solid ${A.line}`, borderRadius: 10, padding: "16px 14px",
        position: "relative", overflow: "hidden",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <APill>Grupo C · sáb 13 jun · 19:00</APill>
          <APill color={A.green} border={`${A.green}55`}><span style={{ width: 5, height: 5, borderRadius: "50%", background: A.green, display: "inline-block" }}></span> Aberto</APill>
        </div>
        <div style={{ fontSize: 11, color: A.dim, margin: "8px 0 14px" }}>Nova York/NJ · trava no apito inicial</div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto 1fr", alignItems: "center", gap: 10 }}>
          <ATeam name="Brasil" side="h"></ATeam>
          <AStepper value={h} onChange={setH}></AStepper>
          <span style={{ fontFamily: A_NUM, color: A.dim, fontSize: 18 }}>×</span>
          <AStepper value={a} onChange={setA}></AStepper>
          <ATeam name="Marrocos" side="a"></ATeam>
        </div>

        <div style={{ position: "relative", marginTop: 16 }}>
          {saved > 0 && <BzConfetti key={saved} n={12}></BzConfetti>}
          <button onClick={() => setSaved(saved + 1)} style={{
            width: "100%", background: `linear-gradient(180deg, #F2CE6B, #E8B23A)`, color: A.night,
            border: "none", borderRadius: 6, padding: "13px", fontFamily: A_DISPLAY, fontWeight: 400,
            fontSize: 15, textTransform: "uppercase", letterSpacing: "0.1em", cursor: "pointer",
          }}>Confirmar palpite</button>
          {saved > 0 && (
            <div key={`s${saved}`} className="bz-stamp" style={{
              position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
              background: A.night, border: `1.5px solid ${aGold(80)}`, borderRadius: 6,
              fontFamily: A_DISPLAY, color: A_GOLD, fontSize: 15, textTransform: "uppercase", letterSpacing: "0.14em",
            }}>✓ Palpite carimbado</div>
          )}
        </div>
        <div style={{ fontSize: 11, color: A.dim, textAlign: "center", marginTop: 12 }}>
          🔒 Palpites da galera são revelados após o apito inicial
        </div>
      </div>
    </ABackdrop>
  );
}

/* ---------------- A3 · CARD ENCERRADO (revelação) ---------------- */
function ACardDone() {
  const [run, setRun] = React.useState(0);
  const rows = [
    ["ok", "Placar exato", "+10", A_GOLD],
    ["ok", "Vencedor", "incluso", A.green],
  ];
  return (
    <ABackdrop style={{ padding: "20px 16px" }}>
      <div key={run} style={{
        background: `linear-gradient(170deg, ${A.pitch}, rgba(6,11,8,.5))`,
        border: `1px solid ${aGold(45)}`, borderRadius: 10, padding: "16px 14px",
        position: "relative", overflow: "hidden",
      }}>
        <BzConfetti n={16}></BzConfetti>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
          <APill>Grupo A · qui 11 jun</APill>
          <APill color={A.night} bg={A_GOLD} border={A_GOLD}>Encerrado</APill>
        </div>

        {/* placar real: flip 3D */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 10, margin: "18px 0 4px", perspective: 500 }}>
          <ATeam name="México" side="h"></ATeam>
          <div style={{ display: "flex", gap: 7, alignItems: "center" }}>
            {[2, "–", 1].map((d, i) => (
              <div key={i} className={d === "–" ? "" : "bz-flip"} style={{
                animationDelay: `${0.25 + i * 0.18}s`,
                background: d === "–" ? "transparent" : "rgba(6,11,8,.85)",
                border: d === "–" ? "none" : `1px solid ${A.line}`,
                borderRadius: 6, minWidth: d === "–" ? "auto" : 44, padding: d === "–" ? 0 : "7px 0", textAlign: "center",
              }}>
                <ANum v={d} size={d === "–" ? 22 : 34} color={d === "–" ? A.dim : A.light}></ANum>
              </div>
            ))}
          </div>
          <ATeam name="África do Sul" side="a"></ATeam>
        </div>
        <div style={{ textAlign: "center", fontSize: 11, color: A.dim, marginBottom: 14 }}>
          seu palpite <b style={{ fontFamily: A_NUM, color: A.light }}>2×1</b>
        </div>

        {/* breakdown linha a linha */}
        <div style={{ borderTop: `1px solid ${A.line}`, paddingTop: 4 }}>
          {rows.map(([st, label, pts, c], i) => (
            <div key={i} className="bz-row" style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "9px 2px", borderBottom: `1px solid rgba(30,61,43,.5)`,
              animationDelay: `${0.9 + i * 0.35}s`, fontSize: 13,
            }}>
              <span style={{ color: A.light }}>
                <span style={{ color: c, marginRight: 8, fontFamily: A_NUM }}>{st === "ok" ? "✓" : "✗"}</span>{label}
              </span>
              <ANum v={pts} size={14} color={c} glow={false}></ANum>
            </div>
          ))}
          <div className="bz-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 2px 4px", animationDelay: "1.7s" }}>
            <span style={{ fontFamily: A_DISPLAY, textTransform: "uppercase", color: A.dim, fontSize: 13, letterSpacing: "0.1em" }}>Total</span>
            <div className="bz-stamp" style={{ animationDelay: "1.9s", border: `1.5px solid ${aGold(80)}`, borderRadius: 6, padding: "4px 14px", background: aGold(10) }}>
              <ANum v="+10" size={26} color={A_GOLD}></ANum>
            </div>
          </div>
        </div>

        {/* palpites da galera */}
        <div style={{ marginTop: 14, background: "rgba(6,11,8,.5)", border: `1px solid ${A.line}`, borderRadius: 8, padding: "10px 12px" }}>
          <div style={{ fontSize: 10, letterSpacing: "0.14em", textTransform: "uppercase", color: A.dim, marginBottom: 8 }}>Palpites da galera</div>
          {BZ_OTHERS.map((o, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12.5, color: A.light, padding: "5px 0", borderTop: i ? `1px solid rgba(30,61,43,.4)` : "none" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <BzAvatar size={20} ring={2} mascot={["goleiro", "tecnico", "torcida"][i]} shirt={["#3D7BD9", "#3DA66B", "#8A6BD9"][i]} frameIdx={i}></BzAvatar>{o.name}
              </span>
              <span style={{ fontFamily: A_NUM, color: A.dim }}>{o.p} <b style={{ color: o.pts > 0 ? A_GOLD : A.red, marginLeft: 6 }}>+{o.pts}</b></span>
            </div>
          ))}
        </div>
        <button onClick={() => setRun(run + 1)} style={{ marginTop: 12, width: "100%", background: "none", border: `1px dashed ${A.line}`, color: A.dim, borderRadius: 6, padding: 8, fontSize: 11, cursor: "pointer", fontFamily: A_BODY }}>↺ repetir animação de revelação</button>
      </div>
    </ABackdrop>
  );
}

Object.assign(window, { A, A_GOLD, aGold, A_DISPLAY, A_NUM, A_BODY, ANum, APill, ABackdrop, AStepper, ATeam, ALogin, ACardOpen, ACardDone });
