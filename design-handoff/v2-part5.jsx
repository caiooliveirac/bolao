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
