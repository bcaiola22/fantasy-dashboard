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

   const POS: Record<string, string> = {
    QB: "#ef4444",
    RB: "#22c55e",
    WR: "#38bdf8",
    TE: "#f97316",
    K: "#a78bfa",
    "D/ST": "#94a3b8",
  };
  const posColor = (p: string) => POS[p] ?? "#94a3b8";
  const MEDALS = ["🥇", "🥈", "🥉"];
  const fixName = (s: string) => clean(s).replace(/\b\w/g, (c) => c.toUpperCase());
  const maxNet = Math.max(1, ...managers.map((m) => Math.abs(m.net)));

  const TradeCard = ({ t, rank }: { t: Trade; rank?: number }) => {
    const [a, b] = t.sides;
    const isEven = t.margin === 0 || a.points === b.points;

    const sideBox = (s: Side, other: Side) => {
      const won = !isEven && s.points > other.points;
      const c = isEven ? "#facc15" : won ? "#22c55e" : "#ef4444";
      return (
        <div
          className="tr-side"
          style={{
            borderColor: `${c}88`,
            background: `${c}0d`,
            opacity: won || isEven ? 1 : 0.8,
            boxShadow: won ? `0 0 18px ${c}33` : "none",
          }}
        >
          <div className="tr-side-head">
            <div style={{ minWidth: 0 }}>
              <div className="tr-mgr">{fixName(s.manager)}</div>
              <div className="tr-team">{clean(s.team)}</div>
            </div>
            <span className="tr-badge" style={{ color: c, borderColor: `${c}88` }}>
              {isEven ? "EVEN" : won ? "WON" : "LOST"}
            </span>
          </div>

          <div className="tr-label">Received</div>
          {s.received.map((p) => (
            <div key={p.playerId} className="tr-piece">
              <span style={{ minWidth: 0 }}>
                <span className="tr-player">{p.player}</span>
                <span
                  className="tr-pos"
                  style={{ color: posColor(p.position), borderColor: `${posColor(p.position)}88`, background: `${posColor(p.position)}1a` }}
                >
                  {p.position}
                </span>
              </span>
              <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                <span className="tr-led" style={{ color: "#cbd5e1" }}>{p.startedPoints}</span>
                <span style={{ color: "#64748b", fontSize: 12 }}> · {p.startedWeeks} st</span>
              </span>
            </div>
          ))}

          <div className="tr-total">
            <span className="tr-label" style={{ margin: 0 }}>Total</span>
            <span className="tr-led" style={{ color: c, fontSize: 26, textShadow: `0 0 12px ${c}` }}>
              {s.points}
            </span>
          </div>
        </div>
      );
    };

    return (
      <div className="tr-ticket">
        <div className="tr-ticket-head">
          <span>
            {rank !== undefined && (
              <span className="tr-led" style={{ color: "#ef4444", marginRight: 10 }}>#{rank}</span>
            )}
            <span className="tr-led" style={{ color: "#facc15" }}>
              {t.year} · WK {t.week}
            </span>
          </span>
          {!isEven && t.winner && (
            <span style={{ color: "#94a3b8", fontSize: 14 }}>
              Won by <b style={{ color: "#22c55e" }}>{fixName(t.winner)}</b>{" "}
              <span className="tr-led" style={{ color: "#22c55e" }}>+{t.margin}</span>
            </span>
          )}
        </div>
        <div className="tr-duel">
          {sideBox(a, b)}
          <div className="tr-swap">⇄</div>
          {sideBox(b, a)}
        </div>
      </div>
    );
  };

  return (
    <>
      <NavBar />

      <style>{`
        .tr-panel {
          background:
            radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg, #0b1220, #04070d);
          border: 1px solid rgba(250,204,21,0.3);
          border-radius: 16px;
          box-shadow: inset 0 0 30px rgba(0,0,0,0.6);
          padding: 22px;
          margin-top: 22px;
        }
        .tr-panel h2 { margin: 0; }
        .tr-led { font-family: 'DotGothic16', monospace; letter-spacing: 1px; }
        .tr-label {
          font-family: 'Oswald', sans-serif;
          font-size: 12px;
          letter-spacing: 3px;
          text-transform: uppercase;
          color: #94a3b8;
          margin: 10px 0 4px;
        }
        .tr-dial { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
        .tr-year {
          font-family: 'DotGothic16', monospace;
          font-size: 19px;
          letter-spacing: 2px;
          padding: 8px 14px;
          border-radius: 10px;
          border: 1px solid #334155;
          background: #04070d;
          color: #64748b;
          cursor: pointer;
          transition: all .15s;
        }
        .tr-year:hover { color: #facc15; border-color: rgba(250,204,21,0.5); }
        .tr-year.on {
          color: #facc15;
          border-color: #facc15;
          text-shadow: 0 0 10px rgba(250,204,21,0.8);
          box-shadow: 0 0 16px rgba(250,204,21,0.25), inset 0 0 12px rgba(250,204,21,0.12);
        }
        .tr-select {
          background: #04070d;
          color: #f8fafc;
          border: 1px solid rgba(250,204,21,0.45);
          border-radius: 10px;
          padding: 9px 14px;
          font-size: 16px;
          min-width: 220px;
          margin-left: 10px;
        }
        .tr-table { width: 100%; border-collapse: separate; border-spacing: 0; margin-top: 14px; }
        .tr-table th {
          font-family: 'Oswald', sans-serif;
          font-size: 12px;
          letter-spacing: 2px;
          text-transform: uppercase;
          color: #facc15;
          background: rgba(250,204,21,0.06);
          border-bottom: 1px solid rgba(250,204,21,0.3);
          padding: 11px 10px;
          text-align: left;
        }
        .tr-table td { padding: 10px; border-top: 1px solid #1e293b; vertical-align: middle; }
        .tr-table tbody tr:nth-child(even) { background: rgba(255,255,255,0.02); }
        .tr-table tbody tr:hover { background: rgba(250,204,21,0.06); }
        .tr-netbar {
          position: relative;
          height: 8px;
          width: 160px;
          background: #1e293b;
          border-radius: 999px;
          margin-top: 4px;
        }
        .tr-netbar::before {
          content: "";
          position: absolute;
          left: 50%;
          top: -2px;
          bottom: -2px;
          width: 1px;
          background: #64748b;
        }
        .tr-netbar > div { position: absolute; top: 0; bottom: 0; border-radius: 999px; }
        .tr-ticket {
          background: #04070d;
          border: 1px solid #1e293b;
          border-radius: 14px;
          padding: 14px;
          margin-top: 14px;
        }
        .tr-ticket-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          padding-bottom: 10px;
          border-bottom: 1px dashed #334155;
          margin-bottom: 12px;
        }
        .tr-duel { display: grid; grid-template-columns: 1fr auto 1fr; gap: 12px; align-items: stretch; }
        @media (max-width: 760px) {
          .tr-duel { grid-template-columns: 1fr; }
          .tr-swap { transform: rotate(90deg); }
        }
        .tr-swap {
          align-self: center;
          justify-self: center;
          font-size: 26px;
          color: #facc15;
          text-shadow: 0 0 12px rgba(250,204,21,0.7);
        }
        .tr-side { border: 1px solid; border-radius: 12px; padding: 12px 14px; display: flex; flex-direction: column; }
        .tr-side-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
        .tr-mgr { font-family: 'Oswald', sans-serif; font-size: 18px; color: #f8fafc; text-transform: uppercase; }
        .tr-team { font-size: 12px; color: #64748b; }
        .tr-badge {
          font-family: 'Oswald', sans-serif;
          font-size: 11px;
          letter-spacing: 2px;
          padding: 2px 9px;
          border-radius: 999px;
          border: 1px solid;
        }
        .tr-piece {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          padding: 5px 0;
          border-top: 1px solid #1e293b;
        }
        .tr-player { color: #f8fafc; font-weight: 600; }
        .tr-pos {
          display: inline-block;
          font-family: 'Oswald', sans-serif;
          font-size: 10px;
          letter-spacing: 1px;
          padding: 0 6px;
          border-radius: 5px;
          border: 1px solid;
          margin-left: 6px;
          vertical-align: middle;
        }
        .tr-total {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: auto;
          padding-top: 10px;
          border-top: 1px solid #334155;
        }
      `}</style>

      <main style={{ maxWidth: 1200, margin: "0 auto", padding: 30 }}>
        <h1>🔄 Trade History</h1>
        <p style={{ color: "#94a3b8" }}>
          Every PJP BOYS trade, judged by points each side&apos;s new players scored in their starting lineup after the deal.
        </p>

        <div className="tr-label" style={{ marginTop: 16 }}>📅 Select Season</div>
        <div className="tr-dial">
          <button
            className={`tr-year${season === "all" ? " on" : ""}`}
            onClick={() => { setSeason("all"); setFilter("all"); }}
          >
            🏆 ALL-TIME
          </button>
          {YEARS.map((y) => (
            <button
              key={y}
              className={`tr-year${season === String(y) ? " on" : ""}`}
              onClick={() => { setSeason(String(y)); setFilter("all"); }}
            >
              {y}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", marginTop: 14 }}>
          <span className="tr-label" style={{ margin: 0 }}>👤 Manager</span>
          <select className="tr-select" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">Everyone</option>
            {managerNames.map((n) => (
              <option key={n} value={key(n)}>{fixName(n)}</option>
            ))}
          </select>
        </div>

        {season === "2026" && (
          <p style={{ color: "#facc15", marginTop: 10 }}>
            ⚠️ The 2026 season isn&apos;t finished, so trade results may still change.
          </p>
        )}

        {loading ? (
          <div className="tr-panel tr-led" style={{ color: "#facc15" }}>
            LOADING TRADES{season === "all" ? " FOR EVERY SEASON (20–30 SEC)" : ""}...
          </div>
        ) : trades.length === 0 ? (
          <div className="tr-panel">No trades found.</div>
        ) : (
          <>
            <div className="tr-panel">
              <h2>📊 Trade Records</h2>
              <div style={{ overflowX: "auto" }}>
                <table className="tr-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Manager</th>
                      <th>Trades</th>
                      <th>Won-Lost</th>
                      <th>Net Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {managers.map((m, i) => {
                      const c = m.net >= 0 ? "#22c55e" : "#ef4444";
                      const w = (Math.abs(m.net) / maxNet) * 50;
                      return (
                        <tr key={m.manager}>
                          <td className="tr-led" style={{ color: "#facc15", fontSize: 18 }}>
                            {i < 3 ? MEDALS[i] : i + 1}
                          </td>
                          <td style={{ fontFamily: "'Oswald', sans-serif", fontSize: 17, color: "#f8fafc" }}>
                            {fixName(m.manager)}
                          </td>
                          <td className="tr-led">{m.trades}</td>
                          <td className="tr-led">
                            <span style={{ color: "#22c55e" }}>{m.won}</span>
                            <span style={{ color: "#64748b" }}>-</span>
                            <span style={{ color: "#ef4444" }}>{m.lost}</span>
                          </td>
                          <td>
                            <span className="tr-led" style={{ color: c, fontSize: 20, textShadow: `0 0 10px ${c}99` }}>
                              {m.net >= 0 ? "+" : ""}{Math.round(m.net)}
                            </span>
                            <div className="tr-netbar">
                              <div
                                style={{
                                  background: c,
                                  boxShadow: `0 0 8px ${c}`,
                                  width: `${w}%`,
                                  left: m.net >= 0 ? "50%" : `${50 - w}%`,
                                }}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="tr-panel" style={{ borderColor: "#ef444488" }}>
              <h2>🚨 Most Lopsided Trades</h2>
              {lopsided.map((t, i) => (
                <TradeCard key={`l-${i}`} t={t} rank={i + 1} />
              ))}
            </div>

            <div className="tr-panel">
              <h2>
                📜 All Trades <span className="tr-led" style={{ color: "#facc15" }}>({shown.length})</span>
              </h2>
              {shown.map((t, i) => (
                <TradeCard key={`a-${i}`} t={t} />
              ))}
            </div>

            <p style={{ color: "#64748b", fontSize: 13, marginTop: 14 }}>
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