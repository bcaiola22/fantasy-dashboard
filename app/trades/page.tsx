"use client";

import { useEffect, useMemo, useState } from "react";
import NavBar from "../Components/NavBar";

type Piece = { playerId: number; player: string; position: string; startedPoints: number; startedWeeks: number };
type Side = { teamId: number; team: string; manager: string; received: Piece[]; points: number };
type Trade = { year: number; week: number; sides: Side[]; winner: string | null; margin: number };

const YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019];
const clean = (s: string) => (s ?? "").replace(/\s+/g, " ").trim();
const key = (s: string) => clean(s).toLowerCase();

export default function TradesPage() {
  const [season, setSeason] = useState("2025");
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    setLoading(true);
    const years = season === "all" ? YEARS : [Number(season)];
    Promise.all(
      years.map((y) =>
        fetch(`/api/trades?year=${y}`)
          .then((r) => (r.ok ? r.json() : { trades: [] }))
          .catch(() => ({ trades: [] }))
      )
    )
      .then((res) => {
        const all: Trade[] = res.flatMap((r) => r.trades ?? []);
        // Only real two-team trades where both sides got someone
        setTrades(all.filter((t) => t.sides.length === 2));
      })
      .finally(() => setLoading(false));
  }, [season]);

  const managers = useMemo(() => {
    const map = new Map<string, { manager: string; trades: number; won: number; lost: number; net: number }>();
    for (const t of trades) {
      const [a, b] = t.sides;
      for (const [me, them] of [[a, b], [b, a]] as [Side, Side][]) {
        const k = key(me.manager);
        const m = map.get(k) ?? { manager: clean(me.manager), trades: 0, won: 0, lost: 0, net: 0 };
        m.trades++;
        if (me.points > them.points) m.won++;
        else if (me.points < them.points) m.lost++;
        m.net += me.points - them.points;
        map.set(k, m);
      }
    }
    return [...map.values()].sort((x, y) => y.net - x.net);
  }, [trades]);

  const managerNames = managers.map((m) => m.manager).sort((a, b) => a.localeCompare(b));

  const shown = trades
    .filter((t) => filter === "all" || t.sides.some((s) => key(s.manager) === filter))
    .sort((a, b) => b.year - a.year || b.week - a.week);

  const lopsided = [...trades].sort((a, b) => b.margin - a.margin).slice(0, 5);

  const card: React.CSSProperties = {
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: 12,
    padding: 24,
    marginTop: 24,
  };
  const th: React.CSSProperties = { padding: 8, textAlign: "left", color: "#94a3b8" };
  const td: React.CSSProperties = { padding: 8 };
  const select: React.CSSProperties = {
    background: "#0f172a",
    color: "white",
    border: "1px solid #475569",
    borderRadius: 8,
    padding: "6px 10px",
  };

  const TradeCard = ({ t }: { t: Trade }) => (
    <div style={{ background: "#0f172a", borderRadius: 10, padding: 16, marginTop: 12 }}>
      <div style={{ color: "#94a3b8", fontSize: 14, marginBottom: 8 }}>
        {t.year} · Week {t.week} · won by <b style={{ color: "#22c55e" }}>{clean(t.winner ?? "")}</b> (+{t.margin} pts)
      </div>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        {t.sides.map((s, i) => {
          const won = i === 0 && t.margin > 0;
          return (
            <div
              key={s.teamId}
              style={{
                flex: "1 1 260px",
                border: `1px solid ${won ? "#22c55e" : "#ef4444"}`,
                borderRadius: 8,
                padding: 12,
              }}
            >
              <div style={{ fontWeight: 700 }}>
                {won ? "✅ " : "❌ "}
                {clean(s.manager)} received:
              </div>
              <div style={{ fontSize: 12, color: "#64748b", marginBottom: 6 }}>{clean(s.team)}</div>
              {s.received.map((p) => (
                <div key={p.playerId} style={{ fontSize: 15 }}>
                  {p.player} <span style={{ color: "#94a3b8" }}>({p.position})</span> —{" "}
                  <span style={{ color: "#22c55e" }}>{p.startedPoints}</span>
                  <span style={{ color: "#64748b", fontSize: 12 }}> in {p.startedWeeks} starts</span>
                </div>
              ))}
              <div style={{ marginTop: 6, fontWeight: 700 }}>Total: {s.points} pts</div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <NavBar />
      <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
        <h1 style={{ fontSize: 36, fontWeight: 700, margin: 0 }}>🔄 Trade History</h1>
        <p style={{ color: "#94a3b8" }}>
          Every PJP BOYS trade, judged by points each side&apos;s new players scored in their starting lineup after the deal.
        </p>

        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
          <label>
            📅 Season:{" "}
            <select value={season} onChange={(e) => { setSeason(e.target.value); setFilter("all"); }} style={select}>
              <option value="all">🏆 All-Time</option>
              {YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </label>
          <label>
            👤 Manager:{" "}
            <select value={filter} onChange={(e) => setFilter(e.target.value)} style={select}>
              <option value="all">Everyone</option>
              {managerNames.map((n) => (
                <option key={n} value={key(n)}>{n}</option>
              ))}
            </select>
          </label>
        </div>

        {season === "2026" && (
          <p style={{ color: "#eab308" }}>⚠️ The 2026 season isn&apos;t finished, so trade results may still change.</p>
        )}

        {loading ? (
          <div style={card}>Loading trades{season === "all" ? " for every season (this can take 20–30 seconds)" : ""}...</div>
        ) : trades.length === 0 ? (
          <div style={card}>No trades found.</div>
        ) : (
          <>
            <div style={card}>
              <h2 style={{ fontSize: 26, margin: 0 }}>📊 Trade Records</h2>
              <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #334155" }}>
                    <th style={th}>#</th>
                    <th style={th}>Manager</th>
                    <th style={th}>Trades</th>
                    <th style={th}>Won-Lost</th>
                    <th style={th}>Net Points</th>
                  </tr>
                </thead>
                <tbody>
                  {managers.map((m, i) => (
                    <tr key={m.manager} style={{ borderBottom: "1px solid #334155" }}>
                      <td style={td}>{i + 1}</td>
                      <td style={{ ...td, fontWeight: 600 }}>{m.manager}</td>
                      <td style={td}>{m.trades}</td>
                      <td style={td}>{m.won}-{m.lost}</td>
                      <td style={{ ...td, fontWeight: 700, color: m.net >= 0 ? "#22c55e" : "#ef4444" }}>
                        {m.net >= 0 ? "+" : ""}{Math.round(m.net)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ ...card, border: "1px solid #ef4444" }}>
              <h2 style={{ fontSize: 26, margin: 0 }}>🚨 Most Lopsided Trades</h2>
              {lopsided.map((t, i) => (
                <TradeCard key={`l-${i}`} t={t} />
              ))}
            </div>

            <div style={card}>
              <h2 style={{ fontSize: 26, margin: 0 }}>📜 All Trades ({shown.length})</h2>
              {shown.map((t, i) => (
                <TradeCard key={`a-${i}`} t={t} />
              ))}
            </div>

            <p style={{ color: "#64748b", fontSize: 13, marginTop: 12 }}>
              Trades are detected from weekly rosters: a player who moved from one team to another without a waiver
              or free-agent pickup. Only starting-lineup points for the new team count. Draft-day trades made before
              Week 1 may not appear.
            </p>
          </>
        )}
      </main>
    </>
  );
}