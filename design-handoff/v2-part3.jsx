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
