/* ============================================================
   DIREÇÃO B — "ÁLBUM 26"
   Coleção de figurinhas premium: verde profundo + foil holográfico,
   bordas de cromo com recorte branco, display pesado em itálico
   (Archivo 900) + Chakra Petch como LED. Mais quente e lúdica.
   ============================================================ */

const B = {
  night: "#0A1812", pitch: "#11251A", pitch2: "#16301F", line: "#27543A",
  light: "#F4F7F2", dim: "#93AC9E", red: "#E06A4A", green: "#46B878", blue: "#5BA8E8",
};
const B_GOLD = "var(--bz-gold, #E8B23A)";
const bGold = (p) => `color-mix(in srgb, ${B_GOLD} ${p}%, transparent)`;
const B_DISPLAY = "'Archivo', sans-serif";
const B_NUM = "'Chakra Petch', monospace";
const B_BODY = "'Archivo', system-ui, sans-serif";
const B_HOLO = "linear-gradient(115deg, #E8B23A, #FF8A5C 22%, #7BF7FF 48%, #8AF2A4 68%, #E8B23A 90%)";

function BDisp({ children, size = 20, color = B.light, style = {} }) {
  return <span style={{ fontFamily: B_DISPLAY, fontWeight: 900, fontStyle: "italic", fontSize: size, color, textTransform: "uppercase", letterSpacing: "-0.01em", lineHeight: 1.02, ...style }}>{children}</span>;
}

function BNum({ v, size = 40, color = B.light, glow = true, style = {} }) {
  return (
    <span style={{
      fontFamily: B_NUM, fontWeight: 700, fontSize: size, lineHeight: 1, color,
      fontVariantNumeric: "tabular-nums",
      textShadow: glow ? `0 0 calc(${Math.round(size * 0.5)}px * var(--bz-glow, 1)) ${color === B.light ? "rgba(244,247,242,.35)" : bGold(45)}` : "none",
      ...style,
    }}>{v}</span>
  );
}

function BPill({ children, color = B.dim, bg = "rgba(10,24,18,.6)", border }) {
  return (
    <span style={{
      fontFamily: B_BODY, fontSize: 10, fontWeight: 700, letterSpacing: "0.1em",
      textTransform: "uppercase", color, background: bg,
      border: `1px solid ${border || B.line}`, borderRadius: 999, padding: "4px 11px",
      display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap",
    }}>{children}</span>
  );
}

/* figurinha: recorte branco + foil */
function BSticker({ children, foil = B_HOLO, tilt = 0, radius = 14, style = {}, className = "" }) {
  return (
    <div className={className} style={{ transform: `rotate(${tilt}deg)`, borderRadius: radius + 6, padding: 3, background: foil, backgroundSize: "300% 100%", boxShadow: "0 10px 28px rgba(0,0,0,.45)", ...style }}>
      <div style={{ borderRadius: radius + 3, padding: 3, background: "#F4F7F2" }}>
        <div style={{ borderRadius: radius, overflow: "hidden", position: "relative" }}>{children}</div>
      </div>
    </div>
  );
}

function BBackdrop({ children, style = {} }) {
  return (
    <div style={{
      position: "relative", width: "100%", height: "100%", overflow: "hidden",
      background: `
        radial-gradient(560px 300px at 50% -14%, rgba(232,178,58,.10), transparent 65%),
        repeating-linear-gradient(90deg, rgba(39,84,58,.16) 0 1px, transparent 1px 49px),
        linear-gradient(175deg, ${B.pitch2} 0%, ${B.night} 55%)`,
      fontFamily: B_BODY, ...style,
    }}>
      <div style={{ position: "relative", zIndex: 1, height: "100%" }}>{children}</div>
    </div>
  );
}

/* ---------------- B1 · LOGIN ---------------- */
function BLogin() {
  const match = bzNextMatch();
  const t = useBzCountdown(match.kickoff);
  const led = (v, label) => (
    <div style={{ textAlign: "center" }}>
      <div style={{ background: "#0A1410", border: `1px solid ${B.line}`, borderRadius: 10, padding: "9px 6px", minWidth: 52, boxShadow: "inset 0 2px 8px rgba(0,0,0,.6)" }}>
        <BNum v={String(v).padStart(2, "0")} size={26} color={B_GOLD}></BNum>
      </div>
      <div style={{ fontSize: 9, letterSpacing: "0.16em", color: B.dim, textTransform: "uppercase", marginTop: 5, fontWeight: 700 }}>{label}</div>
    </div>
  );
  const teamSticker = (name, tilt) => (
    <BSticker tilt={tilt} className="bz-in-pop" style={{ width: 116 }}>
      <div style={{ background: `linear-gradient(170deg, ${B.pitch2}, ${B.night})`, padding: "16px 6px 12px", textAlign: "center" }}>
        <div style={{ fontSize: 44, lineHeight: 1 }}>{bzFlag(name)}</div>
        <BDisp size={14} style={{ display: "block", marginTop: 8 }}>{name}</BDisp>
        <div style={{ fontSize: 8.5, color: B.dim, letterSpacing: "0.18em", textTransform: "uppercase", marginTop: 4, fontWeight: 700 }}>Grupo {match.group}</div>
      </div>
    </BSticker>
  );
  return (
    <BBackdrop>
      <div style={{ padding: "30px 22px 0", textAlign: "center" }}>
        <div className="bz-in" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <span style={{ height: 1, width: 26, background: bGold(60), display: "inline-block" }}></span>
          <span style={{ fontSize: 10.5, letterSpacing: "0.34em", color: B_GOLD, textTransform: "uppercase", fontWeight: 800 }}>Álbum 26</span>
          <span style={{ height: 1, width: 26, background: bGold(60), display: "inline-block" }}></span>
        </div>
        <h1 className="bz-in" style={{ margin: "6px 0 2px", animationDelay: ".06s" }}>
          <BDisp size={56} style={{ background: B_HOLO, backgroundSize: "300% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }} >Bolão</BDisp>
        </h1>
        <p className="bz-in" style={{ color: B.dim, fontSize: 13, margin: "0 0 20px", animationDelay: ".12s", fontWeight: 500 }}>Cole sua figurinha no álbum da firma.</p>

        {/* par de figurinhas do próximo jogo */}
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 0, marginBottom: 4 }}>
          <div className="bz-in" style={{ animationDelay: ".18s", zIndex: 2 }}>{teamSticker(match.home, -5)}</div>
          <div className="bz-in" style={{ animationDelay: ".22s", margin: "0 -10px", zIndex: 3, position: "relative" }}>
            <div style={{ width: 44, height: 44, borderRadius: "50%", background: "#0A1410", border: `2px solid ${bGold(80)}`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 calc(20px * var(--bz-glow,1)) ${bGold(30)}` }}>
              <BNum v="VS" size={14} color={B_GOLD} glow={false}></BNum>
            </div>
          </div>
          <div className="bz-in" style={{ animationDelay: ".26s", zIndex: 2 }}>{teamSticker(match.away, 5)}</div>
        </div>
        <div className="bz-in" style={{ fontSize: 11, color: B.dim, margin: "12px 0 12px", animationDelay: ".3s", fontWeight: 600 }}>{match.venue} · bola rola em</div>
        <div className="bz-in" style={{ display: "flex", justifyContent: "center", gap: 8, animationDelay: ".34s" }}>
          {t.d > 0 && led(t.d, "dias")}
          {led(t.h, "horas")}
          {led(t.m, "min")}
          {led(t.s, "seg")}
        </div>

        <div className="bz-in" style={{ marginTop: 18, textAlign: "left", animationDelay: ".4s" }}>
          <input placeholder="Seu nome" style={{ width: "100%", boxSizing: "border-box", background: "rgba(10,24,18,.8)", color: B.light, border: `1px solid ${B.line}`, borderRadius: 12, padding: "14px 16px", fontFamily: B_BODY, fontSize: 14, marginBottom: 10, outline: "none" }}></input>
          <input placeholder="Seu email" type="email" style={{ width: "100%", boxSizing: "border-box", background: "rgba(10,24,18,.8)", color: B.light, border: `1px solid ${B.line}`, borderRadius: 12, padding: "14px 16px", fontFamily: B_BODY, fontSize: 14, marginBottom: 12, outline: "none" }}></input>
          <button style={{
            width: "100%", border: "none", borderRadius: 12, padding: 3, cursor: "pointer",
            background: B_HOLO, backgroundSize: "300% 100%",
          }} className="bz-foil">
            <span style={{ display: "block", background: `linear-gradient(180deg, #F2CE6B, #E8B23A)`, borderRadius: 9, padding: "13px" }}>
              <BDisp size={17} color={B.night}>Entrar em campo →</BDisp>
            </span>
          </button>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 13 }}>
            <div style={{ display: "flex" }}>
              <BzAvatar size={22} ring={2} mascot="mascote" shirt="#46B878" frameIdx={1}></BzAvatar>
              <BzAvatar size={22} ring={2} mascot="retro" shirt="#8A6BD9" frameIdx={3} style={{ marginLeft: -7 }}></BzAvatar>
              <BzAvatar size={22} ring={2} mascot="tecnico" shirt="#3D7BD9" frameIdx={2} style={{ marginLeft: -7 }}></BzAvatar>
            </div>
            <span style={{ fontSize: 12, color: B.dim, fontWeight: 600 }}>23 colegas já colaram a deles</span>
          </div>
        </div>
      </div>
    </BBackdrop>
  );
}

/* ---------------- stepper B ---------------- */
function BStepper({ value, onChange, disabled }) {
  const btn = (d, label) => (
    <button onClick={() => onChange(Math.max(0, Math.min(15, value + d)))} disabled={disabled} aria-label={d > 0 ? "Aumentar" : "Diminuir"} style={{
      width: 48, height: 32, display: "flex", alignItems: "center", justifyContent: "center",
      background: disabled ? "transparent" : B.pitch2, color: disabled ? B.line : B.light,
      border: `1px solid ${B.line}`, borderRadius: 10, cursor: disabled ? "default" : "pointer",
      fontFamily: B_NUM, fontSize: 16, fontWeight: 700, padding: 0,
    }}>{label}</button>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      {btn(1, "▲")}
      <div style={{ background: "#0A1410", border: `1px solid ${B.line}`, borderRadius: 10, width: 56, padding: "8px 0", textAlign: "center", boxShadow: "inset 0 2px 10px rgba(0,0,0,.65)" }}>
        <BNum v={value} size={38} color={disabled ? B.dim : B_GOLD}></BNum>
      </div>
      {btn(-1, "▼")}
    </div>
  );
}

function BTeam({ name, side }) {
  return (
    <div style={{ textAlign: side === "h" ? "right" : "left" }}>
      <div style={{ fontSize: 36, lineHeight: 1 }}>{bzFlag(name)}</div>
      <BDisp size={15} style={{ display: "block", marginTop: 5 }}>{name}</BDisp>
    </div>
  );
}

/* ---------------- B2 · CARD ABERTO ---------------- */
function BCardOpen() {
  const [h, setH] = React.useState(2);
  const [a, setA] = React.useState(1);
  const [saved, setSaved] = React.useState(0);
  return (
    <BBackdrop style={{ padding: "20px 16px" }}>
      <BSticker className="bz-in" foil={`linear-gradient(135deg, ${B.line}, #3E7A55, ${B.line})`} tilt={0}>
        <div style={{ background: `linear-gradient(170deg, ${B.pitch}, ${B.night})`, padding: "14px 14px 16px", position: "relative" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <BPill>Grupo C · sáb 13 · 19:00</BPill>
            <BPill color={B.green} border={`${B.green}66`}><span style={{ width: 6, height: 6, borderRadius: "50%", background: B.green, display: "inline-block" }}></span> Aberto</BPill>
          </div>
          <div style={{ fontSize: 11, color: B.dim, margin: "8px 0 14px", fontWeight: 600 }}>Nova York/NJ · trava no apito inicial</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto 1fr", alignItems: "center", gap: 10 }}>
            <BTeam name="Brasil" side="h"></BTeam>
            <BStepper value={h} onChange={setH}></BStepper>
            <BNum v="×" size={16} color={B.dim} glow={false}></BNum>
            <BStepper value={a} onChange={setA}></BStepper>
            <BTeam name="Marrocos" side="a"></BTeam>
          </div>
          <div style={{ position: "relative", marginTop: 16 }}>
            {saved > 0 && <BzConfetti key={saved} n={12} colors={["#E8B23A", "#7BF7FF", "#8AF2A4"]}></BzConfetti>}
            <button onClick={() => setSaved(saved + 1)} style={{ width: "100%", background: `linear-gradient(180deg, #F2CE6B, #E8B23A)`, border: "none", borderRadius: 12, padding: "13px", cursor: "pointer" }}>
              <BDisp size={15} color={B.night}>Colar palpite no álbum</BDisp>
            </button>
            {saved > 0 && (
              <div key={`s${saved}`} className="bz-stamp" style={{
                position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                background: "#0A1410", borderRadius: 12, border: `2px solid transparent`,
                backgroundImage: `linear-gradient(#0A1410,#0A1410), ${B_HOLO}`, backgroundOrigin: "border-box", backgroundClip: "padding-box, border-box",
              }}>
                <BDisp size={15} style={{ background: B_HOLO, backgroundSize: "300% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>✓ Colada!</BDisp>
              </div>
            )}
          </div>
          <div style={{ fontSize: 11, color: B.dim, textAlign: "center", marginTop: 12, fontWeight: 600 }}>🔒 Palpites da galera abrem após o apito</div>
        </div>
      </BSticker>
    </BBackdrop>
  );
}

/* ---------------- B3 · CARD ENCERRADO ---------------- */
function BCardDone() {
  const [run, setRun] = React.useState(0);
  return (
    <BBackdrop style={{ padding: "20px 16px" }}>
      <div key={run}>
        <BSticker foil={BZ_RARITY.lendaria.foil} className="bz-foil">
          <div style={{ background: `linear-gradient(170deg, ${B.pitch}, ${B.night})`, padding: "14px 14px 16px", position: "relative", overflow: "hidden" }}>
            <BzConfetti n={16} colors={["#E8B23A", "#7BF7FF", "#8AF2A4"]}></BzConfetti>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <BPill>Grupo A · qui 11</BPill>
              <BPill color={B.night} bg={B_GOLD} border={B_GOLD}>Encerrado</BPill>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 10, margin: "16px 0 6px", perspective: 500 }}>
              <BTeam name="México" side="h"></BTeam>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                {[2, "–", 1].map((d, i) => (
                  <div key={i} className={d === "–" ? "" : "bz-flip"} style={{
                    animationDelay: `${0.25 + i * 0.18}s`,
                    background: d === "–" ? "transparent" : "#0A1410",
                    border: d === "–" ? "none" : `1px solid ${B.line}`,
                    borderRadius: 10, minWidth: d === "–" ? "auto" : 44, padding: d === "–" ? 0 : "8px 0", textAlign: "center",
                    boxShadow: d === "–" ? "none" : "inset 0 2px 8px rgba(0,0,0,.6)",
                  }}>
                    <BNum v={d} size={d === "–" ? 20 : 32} color={d === "–" ? B.dim : B.light}></BNum>
                  </div>
                ))}
              </div>
              <BTeam name="África do Sul" side="a"></BTeam>
            </div>
            <div style={{ textAlign: "center", fontSize: 11, color: B.dim, marginBottom: 12, fontWeight: 600 }}>
              seu palpite <b style={{ fontFamily: B_NUM, color: B.light }}>2×1</b> — na mosca!
            </div>
            <div style={{ background: "rgba(10,20,16,.55)", borderRadius: 12, padding: "4px 12px" }}>
              {[["✓", "Placar exato", "+10", B_GOLD], ["✓", "Vencedor", "incluso", B.green]].map(([s, label, pts, c], i) => (
                <div key={i} className="bz-row" style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: i === 0 ? `1px solid ${B.line}55` : "none", animationDelay: `${0.9 + i * 0.35}s`, fontSize: 13, fontWeight: 600 }}>
                  <span style={{ color: B.light }}><span style={{ color: c, marginRight: 8 }}>{s}</span>{label}</span>
                  <BNum v={pts} size={13} color={c} glow={false}></BNum>
                </div>
              ))}
            </div>
            <div className="bz-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 2px 2px", animationDelay: "1.7s" }}>
              <BDisp size={13} color={B.dim}>Total</BDisp>
              <div className="bz-stamp" style={{ animationDelay: "1.9s", borderRadius: 10, padding: 2, background: B_HOLO, backgroundSize: "300% 100%" }}>
                <div style={{ background: "#0A1410", borderRadius: 8, padding: "4px 14px" }}>
                  <BNum v="+10" size={26} color={B_GOLD}></BNum>
                </div>
              </div>
            </div>
            <div style={{ marginTop: 12, borderTop: `1px dashed ${B.line}`, paddingTop: 10 }}>
              <div style={{ fontSize: 10, letterSpacing: "0.14em", textTransform: "uppercase", color: B.dim, marginBottom: 8, fontWeight: 700 }}>Palpites da galera</div>
              {BZ_OTHERS.map((o, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12.5, color: B.light, padding: "5px 0", fontWeight: 600 }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <BzAvatar size={20} ring={2} mascot={["goleiro", "tecnico", "torcida"][i]} shirt={["#3D7BD9", "#46B878", "#8A6BD9"][i]} frameIdx={i}></BzAvatar>{o.name}
                  </span>
                  <span style={{ fontFamily: B_NUM, color: B.dim }}>{o.p} <b style={{ color: o.pts > 0 ? B_GOLD : B.red, marginLeft: 6 }}>+{o.pts}</b></span>
                </div>
              ))}
            </div>
          </div>
        </BSticker>
        <button onClick={() => setRun(run + 1)} style={{ marginTop: 12, width: "100%", background: "none", border: `1px dashed ${B.line}`, color: B.dim, borderRadius: 10, padding: 8, fontSize: 11, cursor: "pointer", fontFamily: B_BODY, fontWeight: 600 }}>↺ repetir animação de revelação</button>
      </div>
    </BBackdrop>
  );
}

Object.assign(window, { B, B_GOLD, bGold, B_DISPLAY, B_NUM, B_BODY, B_HOLO, BDisp, BNum, BPill, BSticker, BBackdrop, BStepper, BTeam, BLogin, BCardOpen, BCardDone });
