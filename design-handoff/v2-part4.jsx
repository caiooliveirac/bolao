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
