"use client";

import { useEffect, useState } from "react";
import NavBar from "../Components/NavBar";
import { decimalOdds, fmtLine } from "../lib/odds";


type SideM = { team: string; manager: string; points: number; ml: string | null; spread: number | null; spreadOdds: string | null; tt: { line: number; over: string; under: string } | null };
type Data = { markets: Market[]; props?: Prop[]; futures?: Fut[]; year?: number; managers: string[]; leaderboard: Row[]; myBets: Bet[]; recent: Bet[]; allBets?: Bet[] | null; error?: string };
type Market = { gameId: number; status: string; home: SideM; away: SideM; total: { line: number; over: string; under: string } | null };
type Leg = { gameId: number; type: string; pick: string; odds: string; label: string; matchup?: string; result?: string | null; live?: { now: string; state: string } | null };
type Bet = { id: string; user: string; name: string; legs: Leg[]; stake: number; payout: number; status: string; placedAt: number };
type Row = { slug: string; name: string; balance: number; won: number; lost: number; atRisk: number; biggestHit: number };
type Prop = { gameId: number; side: "home" | "away"; playerId: number; name: string; pos: string; market: string; label: string; proj: number; actual: number; line: number; over: string; under: string | null; locked: boolean };
type Me = { slug: string; name: string; pin: string };
type Fut = { teamId: number; team: string; manager: string; prob: number; odds: string };

const card: React.CSSProperties = { background: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px, linear-gradient(180deg, #0b1220, #04070d)", border: "1px solid rgba(34,197,94,0.3)", borderRadius: 12, padding: 16, marginTop: 12, boxShadow: "inset 0 0 30px rgba(0,0,0,0.6)" };
const h2: React.CSSProperties = { fontSize: 22, fontWeight: 700, margin: "24px 0 0" };
const input: React.CSSProperties = { background: "#0f172a", color: "white", border: "1px solid #334155", borderRadius: 8, padding: "8px 10px" };
const goBtn: React.CSSProperties = { background: "#eab308", color: "#0f172a", fontWeight: 800, border: "none", borderRadius: 8, padding: "8px 16px", cursor: "pointer" };
const smallBtn: React.CSSProperties = { background: "linear-gradient(180deg, #0f1a2e, #070b14)", color: "#facc15", border: "1px solid rgba(250,204,21,0.35)", borderRadius: 6, padding: "4px 10px", cursor: "pointer" };
const td: React.CSSProperties = { padding: "8px 6px" };

function decToAmerican(d: number) {
  if (d <= 1) return "—";
  return d >= 2 ? `+${Math.round((d - 1) * 100)}` : `-${Math.round(100 / (d - 1))}`;
}

function BetCard({ b, showName }: { b: Bet; showName?: boolean }) {
  const color = b.status === "won" ? "#22c55e" : b.status === "lost" ? "#ef4444" : b.status === "push" ? "#94a3b8" : "#eab308";
    const icon = (l: Leg) => {
    if (l.result) return l.result === "win" ? "✅" : l.result === "loss" ? "❌" : "➖";
    const s = l.live?.state;
    return s === "won" ? "✅" : s === "lost" ? "❌" : s === "ahead" ? "🟢" : s === "behind" ? "🔴" : "⏳";
  };
  const liveColor = (s?: string) =>
    s === "won" || s === "ahead" ? "#22c55e" : s === "lost" || s === "behind" ? "#ef4444" : "#94a3b8";
  const hits = b.legs.filter((l) => l.result === "win" || l.live?.state === "won").length;
  return (
    <div style={{ ...card, borderColor: color }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
        <span>
          {showName && <b>{b.name} · </b>}
                    {b.legs.length > 1 ? `🔗 ${b.legs.length}-leg parlay` : "Straight bet"}
          {b.status === "pending" && b.legs.length > 1 && (
            <span style={{ color: "#22c55e", marginLeft: 6 }}>· {hits}/{b.legs.length} hit</span>
          )}
        </span>
        <b style={{ color, textTransform: "uppercase" }}>{b.status}</b>
      </div>
      {b.legs.map((l, i) => (
        <div key={i} style={{ fontSize: 13, marginTop: 4 }}>
          {icon(l)} {l.label} <span style={{ color: "#94a3b8" }}>({l.odds})</span>
          {!l.result && l.live && (
            <span style={{ color: liveColor(l.live.state), fontWeight: 700 }}> · {l.live.now}</span>
          )}
        </div>
      ))}
      <div style={{ fontSize: 13, color: "#94a3b8", marginTop: 6 }}>
        Bet {b.stake.toLocaleString()} → {b.status === "lost" ? "0" : b.payout.toLocaleString()} PJP Bucks
      </div>
    </div>
  );
}

export default function GamblersPage() {
  const [data, setData] = useState<Data | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [slip, setSlip] = useState<Leg[]>([]);
  const [stake, setStake] = useState("50");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [openProps, setOpenProps] = useState<Record<number, boolean>>({});
  const load = () => {
    const saved = localStorage.getItem("pjp-me");
    const s = saved ? (JSON.parse(saved) as Me).slug : "";
    const admin = new URLSearchParams(window.location.search).get("admin") ?? "";
    const q = new URLSearchParams();
    if (s) q.set("user", s);
    if (admin) q.set("admin", admin);
    return fetch(`/api/bets?${q.toString()}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => setData({ error: "x" } as Data));
  };

  useEffect(() => {
    const saved = localStorage.getItem("pjp-me");
    if (saved) setMe(JSON.parse(saved));
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, []);

  const post = async (body: object) => {
    const r = await fetch("/api/bets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return r.json();
  };

  const login = async () => {
    setBusy(true);
    setMsg("");
    const d = await post({ action: "login", name, pin });
    setBusy(false);
    if (!d.ok) return setMsg(`❌ ${d.error}`);
    const m = { slug: d.slug, name: d.name, pin };
    localStorage.setItem("pjp-me", JSON.stringify(m));
    setMe(m);
    setMsg(`✅ Welcome to the book, ${d.name}!`);
    load();
  };

  const logout = () => {
    localStorage.removeItem("pjp-me");
    setMe(null);
    setSlip([]);
    load();
  };

  const mkey = (l: Leg) =>
        l.type === "fut" ? "fut" :
      l.type === "pp" ? `${l.gameId}-pp-${l.pick.split(":").slice(0, 2).join(":")}`
    : l.type === "tt" ? `${l.gameId}-tt-${l.pick.split("-")[0]}`
    : l.type === "ml" || l.type === "sp" ? `${l.gameId}-side`
    : `${l.gameId}-${l.type}`;

  const toggle = (leg: Leg) => {
    setSlip((s) => {
      const same = s.find((l) => l.gameId === leg.gameId && l.type === leg.type && l.pick === leg.pick);
      if (same) return s.filter((l) => l !== same);
      return [...s.filter((l) => mkey(l) !== mkey(leg)), leg];
    });
  };

  const place = async () => {
    if (!me) return;
    setBusy(true);
    setMsg("");
    const d = await post({
      action: "bet",
      name: me.name,
      pin: me.pin,
      stake: Number(stake),
      legs: slip.map(({ gameId, type, pick }) => ({ gameId, type, pick })),
    });
    setBusy(false);
    if (!d.ok) return setMsg(`❌ ${d.error}`);
    setMsg(`✅ Bet placed! Pays ${d.bet.payout.toLocaleString()} PJP Bucks if it hits`);
    setSlip([]);
    load();
  };

  if (!data)
    return (
      <>
        <NavBar />
        <main style={{ padding: 24 }}>Loading the sportsbook...</main>
      </>
    );
  if (data.error)
    return (
      <>
        <NavBar />
        <main style={{ padding: 24 }}>Couldn&apos;t load the sportsbook.</main>
      </>
    );

  const myRow = me ? data.leaderboard.find((r) => r.slug === me.slug) : null;
  const dec = slip.reduce((x, l) => x * decimalOdds(l.odds), 1);
  const stakeNum = Math.floor(Number(stake)) || 0;
  const picked = (g: number, t: string, p: string) => slip.some((l) => l.gameId === g && l.type === t && l.pick === p);

  const btn = (m: Market, type: string, pick: string, top: string, odds: string | null, label: string) => {
    const on = picked(m.gameId, type, pick);
    const closed = !odds || m.status === "final";
    return (
      <button
        key={type + pick}
        disabled={closed}
        onClick={() =>
          odds && toggle({ gameId: m.gameId, type, pick, odds, label, matchup: `${m.home.team} vs ${m.away.team}` })
        }
        style={{
          flex: 1,
          minWidth: 80,
          padding: "6px 4px",
          borderRadius: 8,
          border: on ? "2px solid #facc15" : "1px solid rgba(148,163,184,0.2)",
          background: on ? "rgba(250,204,21,0.15)" : "linear-gradient(180deg, #0f1a2e, #070b14)",
          boxShadow: on ? "0 0 14px rgba(250,204,21,0.45)" : "none",
          color: "white",
          cursor: closed ? "not-allowed" : "pointer",
          opacity: closed ? 0.4 : 1,
          transition: "all .15s",
        }}
      >
        <div style={{ fontSize: 12, color: "#94a3b8" }}>{top}</div>
        <div style={{ fontWeight: 700, fontFamily: '"Rajdhani", sans-serif', fontSize: 17, color: on ? "#facc15" : odds?.startsWith("+") ? "#22c55e" : "#f8fafc" }}>{odds ?? "—"}</div>
      </button>
    );
  };

  return (
    <>
      <NavBar />
      <main style={{ maxWidth: 1100, margin: "0 auto", padding: 16 }}>
        <h1 style={{ fontSize: 32, fontWeight: 800, margin: "8px 0 0" }}>🎰 PJP BOYS Sportsbook</h1>
        <p style={{ color: "#94a3b8", marginTop: 4 }}>
          The PJP BOYS sportsbook. Play money only: everyone starts with 1,000 PJP Bucks. Odds update live every minute.
        </p>

        <div style={card}>
          {me ? (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
              <div>
                Signed in as <b>{me.name}</b> · 💰{" "}
                              <b style={{ fontFamily: '"DotGothic16", monospace', fontSize: 30, color: "#facc15", textShadow: "0 0 8px rgba(250,204,21,0.8), 0 0 20px rgba(250,160,21,0.4)", verticalAlign: "middle" }}>{(myRow?.balance ?? 0).toLocaleString()}</b> PJP Bucks
              </div>
              <button onClick={logout} style={smallBtn}>Sign out</button>
            </div>
          ) : (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <select value={name} onChange={(e) => setName(e.target.value)} style={input}>
                <option value="">Pick your name...</option>
                {data.managers.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              <input
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="4-digit PIN"
                inputMode="numeric"
                type="password"
                style={{ ...input, width: 120 }}
              />
              <button onClick={login} disabled={busy} style={goBtn}>Sign in</button>
              <span style={{ color: "#94a3b8", fontSize: 12 }}>First time? The PIN you enter becomes yours.</span>
            </div>
          )}
          {msg && <div style={{ marginTop: 8 }}>{msg}</div>}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
          <div>
                        <h2 style={h2}>🏆 {data.year ?? ""} Title Futures</h2>
            <div style={card}>
              {(data.futures ?? []).length === 0 ? (
                <div style={{ color: "#94a3b8" }}>Futures open at the semifinals and close when a champion is crowned.</div>
              ) : (
                (data.futures ?? []).map((f) => {
                  const on = slip.some((l) => l.type === "fut" && l.pick === String(f.teamId));
                  return (
                    <div
                      key={f.teamId}
                      style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 8 }}
                    >
                      <div>
                        <b>{f.team}</b>
                        <div style={{ fontSize: 12, color: "#94a3b8" }}>
                          {f.manager} · {Math.round(f.prob * 100)}% title chance
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          toggle({
                            gameId: 0,
                            type: "fut",
                            pick: String(f.teamId),
                            odds: f.odds,
                            label: `${f.team} to win the title`,
                            matchup: "🏆 Futures",
                          })
                        }
                        style={{
                          minWidth: 90,
                          padding: "6px 10px",
                          borderRadius: 8,
                          border: on ? "2px solid #eab308" : "1px solid #334155",
                          background: on ? "rgba(234,179,8,0.15)" : "#0f172a",
                          color: "white",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {f.odds}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
            <h2 style={h2}>📋 This Week&apos;s Lines</h2>
            {data.markets.length === 0 && <div style={card}>No open matchups right now.</div>}
            {data.markets.filter((m) => m.status === "final").length > 0 && (
              <div style={{ ...card, padding: "10px 16px" }}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, color: "#22c55e", marginBottom: 4 }}>FINALS</div>
                {data.markets.filter((m) => m.status === "final").map((m) => {
                  const hw = m.home.points >= m.away.points;
                  return (
                    <div key={m.gameId} style={{ fontSize: 14, marginTop: 4, color: "#94a3b8" }}>
                      <b style={{ color: hw ? "#f8fafc" : "#64748b" }}>{m.home.team} {m.home.points.toFixed(2)}</b>
                      {"  –  "}
                      <b style={{ color: !hw ? "#f8fafc" : "#64748b" }}>{m.away.team} {m.away.points.toFixed(2)}</b>
                    </div>
                  );
                })}
              </div>
            )}
            {data.markets.filter((m) => m.status !== "final").map((m) => (
              <div key={m.gameId} style={card}>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: 1,
                    color: m.status === "live" ? "#ef4444" : m.status === "final" ? "#22c55e" : "#94a3b8",
                  }}
                >
                  {m.status === "live" ? "🔴 LIVE" : m.status === "final" ? "FINAL · CLOSED" : "UPCOMING"}
                </div>
                {(["home", "away"] as const).map((side) => {
                  const s = m[side];
                  return (
                    <div key={side} style={{ marginTop: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <b>{s.team}</b>
                        <span style={{ color: "#94a3b8" }}>{s.points.toFixed(2)}</span>
                      </div>
                      <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                        {btn(m, "ml", side, "Win", s.ml, `${s.team} to win`)}
                        {btn(
                          m,
                          "sp",
                          side,
                          s.spread === null ? "Spread" : fmtLine(s.spread),
                          s.spreadOdds,
                          `${s.team} ${s.spread === null ? "" : fmtLine(s.spread)}`
                        )}
                                    </div>
                      {s.tt && (
                        <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                          {btn(m, "tt", `${side}-over`, `Team Over ${s.tt.line.toFixed(1)}`, s.tt.over, `${s.team} Over ${s.tt.line.toFixed(1)}`)}
                          {btn(m, "tt", `${side}-under`, `Team Under ${s.tt.line.toFixed(1)}`, s.tt.under, `${s.team} Under ${s.tt.line.toFixed(1)}`)}
                        </div>
                      )}
                    </div>
                  );
                })}
                                {m.total && (
                  <div style={{ marginTop: 14, paddingTop: 10, borderTop: "1px dashed #475569" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 12,
                        fontWeight: 700,
                        letterSpacing: 1,
                        color: "#eab308",
                        marginBottom: 6,
                      }}
                    >
                      <span>🎯 GAME TOTAL · BOTH TEAMS</span>
                      <span style={{ color: "#94a3b8", fontWeight: 400, letterSpacing: 0 }}>
                        Now {(m.home.points + m.away.points).toFixed(2)}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      {btn(m, "ou", "over", `Over ${m.total.line.toFixed(1)}`, m.total.over, `Game Total Over ${m.total.line.toFixed(1)}`)}
                      {btn(m, "ou", "under", `Under ${m.total.line.toFixed(1)}`, m.total.under, `Game Total Under ${m.total.line.toFixed(1)}`)}
                    </div>
                  </div>
                )}
                  {(() => {
                  const list = (data.props ?? []).filter((p) => p.gameId === m.gameId);
                  if (list.length === 0) return null;
                  const open = !!openProps[m.gameId];
                  const openCount = new Set(list.filter((p) => !p.locked).map((p) => p.playerId)).size;
                  return (
                    <div style={{ marginTop: 14, paddingTop: 10, borderTop: "1px dashed #475569" }}>
                      <button
                        onClick={() => setOpenProps((o) => ({ ...o, [m.gameId]: !open }))}
                        style={{ ...smallBtn, width: "100%", textAlign: "left", fontWeight: 700, padding: "8px 10px" }}
                      >
                        {open ? "▾" : "▸"} 🏈 PLAYER PROPS · {openCount} players open
                      </button>
                      {open &&
                        (["home", "away"] as const).map((side) => {
                          const ids = [...new Set(list.filter((p) => p.side === side).map((p) => p.playerId))];
                          const fp = (id: number) => list.find((p) => p.playerId === id && p.market === "fpts")?.proj ?? 0;
                          ids.sort((a, b) => fp(b) - fp(a));
                          return (
                            <div key={side} style={{ marginTop: 10 }}>
                              <div style={{ fontSize: 12, color: "#eab308", fontWeight: 700, letterSpacing: 1 }}>
                                {m[side].team.toUpperCase()}
                              </div>
                              {ids.map((id) => {
                                const rows = list.filter((p) => p.playerId === id);
                                const first = rows[0];
                                return (
                                  <div key={id} style={{ marginTop: 8, padding: 8, background: "#0b1220", borderRadius: 8 }}>
                                    <div style={{ fontSize: 13, marginBottom: 4 }}>
                                      <b>{first.name}</b> <span style={{ color: "#94a3b8" }}>{first.pos}</span>
                                      {first.locked && " 🔒"}
                                    </div>
                                    {rows.map((p) => (
                                      <div key={p.market} style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                                        <div style={{ width: 110, fontSize: 12, color: "#94a3b8" }}>
                                          {p.label}
                                          <div style={{ fontSize: 11 }}>
                                            Proj {p.proj < 5 ? p.proj.toFixed(2) : p.proj.toFixed(1)}
                                            {p.locked ? ` · Now ${p.actual.toFixed(1)}` : ""}
                                          </div>
                                        </div>
                                        {p.under === null ? (
                                          btn(m, "pp", `${p.playerId}:${p.market}:over`, "Yes", p.locked ? null : p.over, `${p.name} Anytime TD`)
                                        ) : (
                                          <>
                                            {btn(m, "pp", `${p.playerId}:${p.market}:over`, `O ${p.line.toFixed(1)}`, p.locked ? null : p.over, `${p.name} Over ${p.line.toFixed(1)} ${p.label}`)}
                                            {btn(m, "pp", `${p.playerId}:${p.market}:under`, `U ${p.line.toFixed(1)}`, p.locked ? null : p.under, `${p.name} Under ${p.line.toFixed(1)} ${p.label}`)}
                                          </>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })}
                    </div>
                  );
                })()}
              </div>
            ))}
          </div>

          <div>
            <h2 style={h2}>🧾 Bet Slip</h2>
            <div style={card}>
              {slip.length === 0 ? (
                <div style={{ color: "#94a3b8" }}>
                  Tap any odds to add a pick. Picks from different matchups become a parlay.
                </div>
              ) : (
                <>
                  {slip.map((l) => (
                    <div
                      key={`${l.gameId}${l.type}${l.pick}`}
                      style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid #334155" }}
                    >
                      <div>
                        <b>{l.label}</b>
                        <div style={{ fontSize: 12, color: "#94a3b8" }}>{l.matchup}</div>
                      </div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <b>{l.odds}</b>
                        <button onClick={() => toggle(l)} style={smallBtn}>✕</button>
                      </div>
                    </div>
                  ))}
                  <div style={{ marginTop: 10, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span>
                      {slip.length > 1 ? `🔗 ${slip.length}-leg parlay` : "Straight bet"} · <b>{decToAmerican(dec)}</b>
                    </span>
                    <input
                      value={stake}
                      onChange={(e) => setStake(e.target.value.replace(/\D/g, ""))}
                      inputMode="numeric"
                      style={{ ...input, width: 90 }}
                    />
                  </div>
                  <div style={{ marginTop: 8, color: "#94a3b8" }}>
                    Pays: <b style={{ color: "#22c55e" }}>{Math.round(stakeNum * dec).toLocaleString()}</b> PJP Bucks (includes your bet)
                  </div>
                  <button
                    onClick={place}
                    disabled={!me || busy || stakeNum < 1}
                    style={{ ...goBtn, width: "100%", marginTop: 10, opacity: !me ? 0.5 : 1 }}
                  >
                    {me ? "Place Bet" : "Sign in to bet"}
                  </button>
                </>
              )}
            </div>

            {me && (
              <>
                <h2 style={h2}>🎟️ My Bets</h2>
                {data.myBets.length === 0 ? (
                  <div style={card}>No bets yet.</div>
                ) : (
                  data.myBets.map((b) => <BetCard key={b.id} b={b} />)
                )}
              </>
            )}
          </div>
        </div>

        <h2 style={h2}>🏆 Leaderboard</h2>
        <div style={{ ...card, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ color: "#94a3b8", textAlign: "left" }}>
                <th style={td}>#</th>
                <th style={td}>Manager</th>
                <th style={td}>Bankroll</th>
                <th style={td}>W-L</th>
                <th style={td}>At Risk</th>
                <th style={td}>Biggest Hit</th>
              </tr>
            </thead>
            <tbody>
              {data.leaderboard.map((r, i) => (
                <tr key={r.slug} style={{ borderTop: "1px solid #334155" }}>
                  <td style={td}>{i === 0 ? "👑" : i + 1}</td>
                  <td style={td}>{r.name}</td>
                                    <td style={{ ...td, fontFamily: '"DotGothic16", monospace', fontSize: 22, color: i === 0 ? "#facc15" : "#e2e8f0", textShadow: i === 0 ? "0 0 8px rgba(250,204,21,0.7)" : "none" }}>{r.balance.toLocaleString()}</td>
                  <td style={{ ...td, fontWeight: 700, color: r.won > r.lost ? "#22c55e" : r.won < r.lost ? "#ef4444" : "#e2e8f0" }}>{r.won}-{r.lost}</td>
                  <td style={td}>{r.atRisk.toLocaleString()}</td>
                  <td style={td}>{r.biggestHit ? r.biggestHit.toLocaleString() : "—"}</td>
                </tr>
              ))}
              {data.leaderboard.length === 0 && (
                <tr>
                  <td colSpan={6} style={td}>Nobody has signed up yet. Be the first degenerate!</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {data.allBets && (
          <>
            <h2 style={h2}>🕵️ All Bets (Admin) · {data.allBets.length}</h2>
            {data.allBets.map((b) => <BetCard key={b.id} b={b} showName />)}
          </>
        )}
        <h2 style={h2}>🗣️ Bet Feed</h2>
        {data.recent.length === 0 ? (
          <div style={card}>No bets placed yet.</div>
        ) : (
          data.recent.map((b) => <BetCard key={b.id} b={b} showName />)
        )}
      </main>
    </>
  );
}