"use client";

import { useEffect, useMemo, useState } from "react";
import NavBar from "../Components/NavBar";

type Pickup = {
  year: number;
  week: number;
  type: string;
  bid: number;
  playerId: number;
  player: string;
  position: string;
  teamId: number;
  team: string;
  manager: string;
  startedPoints: number;
  startedWeeks: number;
  rosteredWeeks: number;
};

const YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019];
const HIT_WEEKS = 4; // started 4+ weeks = a "hit"

const clean = (s: string) => (s ?? "").replace(/\s+/g, " ").trim();
const key = (s: string) => clean(s).toLowerCase();

export default function WaiversPage() {
  const [season, setSeason] = useState<string>("2025");
  const [pickups, setPickups] = useState<Pickup[]>([]);
  const [loading, setLoading] = useState(true);
  const [hideKDST, setHideKDST] = useState(true);

  useEffect(() => {
    setLoading(true);
    const years = season === "all" ? YEARS : [Number(season)];

    Promise.all(
      years.map((y) =>
        fetch(`/api/waivers?year=${y}`)
          .then((r) => (r.ok ? r.json() : { pickups: [] }))
          .catch(() => ({ pickups: [] }))
      )
    )
      .then((results) => {
        const all = results.flatMap((r) => (r.pickups ?? []) as Pickup[]);
        all.sort((a, b) => b.startedPoints - a.startedPoints);
        setPickups(all);
      })
      .finally(() => setLoading(false));
  }, [season]);

  const shown = useMemo(
    () =>
      hideKDST ? pickups.filter((p) => p.position !== "K" && p.position !== "D/ST") : pickups,
    [pickups, hideKDST]
  );

  const managers = useMemo(() => {
    const map = new Map<
      string,
      { manager: string; adds: number; points: number; hits: number; best: Pickup | null }
    >();
    for (const p of pickups) {
      const k = key(p.manager);
      const m = map.get(k) ?? { manager: clean(p.manager), adds: 0, points: 0, hits: 0, best: null };
      m.adds++;
      m.points += p.startedPoints;
      if (p.startedWeeks >= HIT_WEEKS) m.hits++;
      if (!m.best || p.startedPoints > m.best.startedPoints) m.best = p;
      map.set(k, m);
    }
    return [...map.values()].sort((a, b) => b.points - a.points);
  }, [pickups]);

  const king = managers[0];
    const minPickups = season === "all" ? 50 : 10;
  const efficient = [...managers]
    .filter((m) => m.adds >= minPickups)
    .sort((a, b) => b.points / b.adds - a.points / a.adds)[0];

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
  const label = season === "all" ? "All-Time" : season;

  const PosBadge = ({ pos }: { pos: string }) => (
    <span
      className="wv-pos"
      style={{ color: posColor(pos), borderColor: `${posColor(pos)}88`, background: `${posColor(pos)}1a` }}
    >
      {pos}
    </span>
  );

  return (
    <>
      <NavBar />

      <style>{`
        .wv-panel {
          background:
            radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg, #0b1220, #04070d);
          border: 1px solid rgba(250,204,21,0.3);
          border-radius: 16px;
          box-shadow: inset 0 0 30px rgba(0,0,0,0.6);
          padding: 22px;
          margin-top: 22px;
        }
        .wv-panel h2 { margin: 0; }
        .wv-led { font-family: 'DotGothic16', monospace; letter-spacing: 1px; }
        .wv-label {
          font-family: 'Oswald', sans-serif;
          font-size: 13px;
          letter-spacing: 3px;
          text-transform: uppercase;
          color: #94a3b8;
        }
        .wv-dial { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
        .wv-year {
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
        .wv-year:hover { color: #facc15; border-color: rgba(250,204,21,0.5); }
        .wv-year.on {
          color: #facc15;
          border-color: #facc15;
          text-shadow: 0 0 10px rgba(250,204,21,0.8);
          box-shadow: 0 0 16px rgba(250,204,21,0.25), inset 0 0 12px rgba(250,204,21,0.12);
        }
        .wv-switch {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          margin-top: 14px;
          cursor: pointer;
          user-select: none;
          color: #cbd5e1;
        }
        .wv-track {
          width: 44px;
          height: 24px;
          border-radius: 999px;
          background: #1e293b;
          border: 1px solid #334155;
          position: relative;
          transition: all .15s;
        }
        .wv-track::after {
          content: "";
          position: absolute;
          top: 2px;
          left: 2px;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: #64748b;
          transition: all .15s;
        }
        .wv-track.on { background: rgba(34,197,94,0.2); border-color: #22c55e; }
        .wv-track.on::after { left: 22px; background: #22c55e; box-shadow: 0 0 10px #22c55e; }
        .wv-duo {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
          gap: 18px;
        }
        .wv-hero { position: relative; overflow: hidden; }
        .wv-hero::before {
          content: attr(data-icon);
          position: absolute;
          right: -10px;
          bottom: -30px;
          font-size: 150px;
          opacity: 0.07;
          pointer-events: none;
        }
        .wv-name {
          font-family: 'Oswald', sans-serif;
          font-size: clamp(26px, 3.5vw, 36px);
          text-transform: uppercase;
          margin: 8px 0 14px;
        }
        .wv-tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
        .wv-tile {
          background: #04070d;
          border: 1px solid #1e293b;
          border-radius: 10px;
          padding: 10px;
          text-align: center;
        }
        .wv-tile .wv-led { font-size: 26px; }
        .wv-tile .wv-label { font-size: 11px; letter-spacing: 2px; }
        .wv-table { width: 100%; border-collapse: separate; border-spacing: 0; margin-top: 14px; }
        .wv-table th {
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
        .wv-table td { padding: 10px; border-top: 1px solid #1e293b; vertical-align: middle; }
        .wv-table tbody tr:nth-child(even) { background: rgba(255,255,255,0.02); }
        .wv-table tbody tr:hover { background: rgba(250,204,21,0.06); }
        .wv-player { font-family: 'Oswald', sans-serif; font-size: 17px; color: #f8fafc; }
        .wv-pos {
          display: inline-block;
          font-family: 'Oswald', sans-serif;
          font-size: 11px;
          letter-spacing: 1px;
          padding: 1px 7px;
          border-radius: 6px;
          border: 1px solid;
          vertical-align: middle;
          margin-left: 6px;
        }
        .wv-type {
          display: inline-block;
          font-size: 12px;
          padding: 2px 8px;
          border-radius: 999px;
          border: 1px solid #334155;
          color: #94a3b8;
          margin-left: 6px;
        }
        .wv-bar { height: 6px; background: #1e293b; border-radius: 999px; overflow: hidden; margin-top: 4px; width: 90px; }
        .wv-bar > div { height: 100%; background: linear-gradient(90deg, #15803d, #22c55e); box-shadow: 0 0 8px #22c55e; }
      `}</style>

      <main style={{ maxWidth: 1200, margin: "0 auto", padding: 30 }}>
        <h1>🧲 Waiver Wire Heroes</h1>
        <p style={{ color: "#94a3b8" }}>
          The best pickups in PJP BOYS history, judged by points scored in the starting lineup of the
          team that grabbed them.
        </p>

        <div className="wv-label" style={{ marginTop: 16 }}>📅 Select Season</div>
        <div className="wv-dial">
          <button
            className={`wv-year${season === "all" ? " on" : ""}`}
            onClick={() => setSeason("all")}
          >
            🏆 ALL-TIME
          </button>
          {YEARS.map((y) => (
            <button
              key={y}
              className={`wv-year${season === String(y) ? " on" : ""}`}
              onClick={() => setSeason(String(y))}
            >
              {y}
            </button>
          ))}
        </div>

        <div className="wv-switch" onClick={() => setHideKDST(!hideKDST)} role="switch" aria-checked={hideKDST}>
          <span className={`wv-track${hideKDST ? " on" : ""}`} />
          Hide kickers &amp; defenses in Top Pickups
        </div>

        {season === "2026" && (
          <p style={{ color: "#facc15", marginTop: 10 }}>
            ⚠️ The 2026 season isn&apos;t finished, so these may still change.
          </p>
        )}

        {loading ? (
          <div className="wv-panel wv-led" style={{ color: "#facc15" }}>
            LOADING PICKUPS{season === "all" ? " FOR EVERY SEASON (20–30 SEC)" : ""}...
          </div>
        ) : pickups.length === 0 ? (
          <div className="wv-panel">No pickups found for this season.</div>
        ) : (
          <>
            <div className="wv-duo">
              {king && (
                <div
                  className="wv-panel wv-hero"
                  data-icon="👑"
                  style={{ borderColor: "#facc15", boxShadow: "0 0 24px rgba(250,204,21,0.15), inset 0 0 30px rgba(0,0,0,0.6)" }}
                >
                  <div className="wv-label" style={{ color: "#facc15" }}>👑 Waiver Wire King · {label}</div>
                  <div className="wv-name" style={{ color: "#facc15", textShadow: "0 0 16px rgba(250,204,21,0.6)" }}>
                    {fixName(king.manager)}
                  </div>
                  <div className="wv-tiles">
                    <div className="wv-tile">
                      <div className="wv-led" style={{ color: "#22c55e" }}>{Math.round(king.points)}</div>
                      <div className="wv-label">Start Pts</div>
                    </div>
                    <div className="wv-tile">
                      <div className="wv-led" style={{ color: "#f8fafc" }}>{king.adds}</div>
                      <div className="wv-label">Pickups</div>
                    </div>
                    <div className="wv-tile">
                      <div className="wv-led" style={{ color: "#38bdf8" }}>{king.hits}</div>
                      <div className="wv-label">Hits</div>
                    </div>
                  </div>
                  {king.best && (
                    <p style={{ color: "#94a3b8", margin: "12px 0 0" }}>
                      Best: <b style={{ color: "#f8fafc" }}>{king.best.player}</b>{" "}
                      <span className="wv-led" style={{ color: "#22c55e" }}>
                        {king.best.startedPoints} PTS
                      </span>
                      {season === "all" ? ` · ${king.best.year}` : ""}
                    </p>
                  )}
                </div>
              )}

              {efficient && (
                <div
                  className="wv-panel wv-hero"
                  data-icon="🎯"
                  style={{ borderColor: "#22c55e", boxShadow: "0 0 24px rgba(34,197,94,0.15), inset 0 0 30px rgba(0,0,0,0.6)" }}
                >
                  <div className="wv-label" style={{ color: "#22c55e" }}>🎯 Efficiency Crown · {label}</div>
                  <div className="wv-name" style={{ color: "#22c55e", textShadow: "0 0 16px rgba(34,197,94,0.6)" }}>
                    {fixName(efficient.manager)}
                  </div>
                  <div className="wv-tiles">
                    <div className="wv-tile">
                      <div className="wv-led" style={{ color: "#22c55e" }}>
                        {(efficient.points / efficient.adds).toFixed(1)}
                      </div>
                      <div className="wv-label">Pts / Pickup</div>
                    </div>
                    <div className="wv-tile">
                      <div className="wv-led" style={{ color: "#f8fafc" }}>{efficient.adds}</div>
                      <div className="wv-label">Pickups</div>
                    </div>
                    <div className="wv-tile">
                      <div className="wv-led" style={{ color: "#38bdf8" }}>
                        {Math.round((efficient.hits / efficient.adds) * 100)}%
                      </div>
                      <div className="wv-label">Hit Rate</div>
                    </div>
                  </div>
                  <p style={{ color: "#64748b", fontSize: 13, margin: "12px 0 0" }}>
                    Minimum {minPickups} pickups to qualify.
                  </p>
                </div>
              )}
            </div>

            <div className="wv-panel">
              <h2>💎 Top Pickups</h2>
              <div style={{ overflowX: "auto" }}>
                <table className="wv-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Player</th>
                      <th>Manager</th>
                      {season === "all" && <th>Year</th>}
                      <th>Added</th>
                      <th>Starts</th>
                      <th>Start Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.slice(0, 25).map((p, i) => (
                      <tr key={`${p.year}-${p.teamId}-${p.playerId}`}>
                        <td className="wv-led" style={{ color: "#facc15", fontSize: 18 }}>
                          {i < 3 ? MEDALS[i] : i + 1}
                        </td>
                        <td>
                          <span className="wv-player">{p.player}</span>
                          <PosBadge pos={p.position} />
                        </td>
                        <td>
                          <span style={{ color: "#f8fafc" }}>{fixName(p.manager)}</span>
                          <div style={{ fontSize: 12, color: "#64748b" }}>{clean(p.team)}</div>
                        </td>
                        {season === "all" && (
                          <td className="wv-led" style={{ color: "#94a3b8" }}>{p.year}</td>
                        )}
                        <td style={{ whiteSpace: "nowrap" }}>
                          <span className="wv-led" style={{ color: "#cbd5e1" }}>WK {p.week}</span>
                          <span className="wv-type">{p.type}</span>
                        </td>
                        <td className="wv-led" style={{ color: "#cbd5e1", fontSize: 17 }}>{p.startedWeeks}</td>
                        <td
                          className="wv-led"
                          style={{ color: "#22c55e", fontSize: 20, textShadow: "0 0 10px rgba(34,197,94,0.6)" }}
                        >
                          {p.startedPoints}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="wv-panel">
              <h2>📊 Manager Pickup Leaderboard</h2>
              <div style={{ overflowX: "auto" }}>
                <table className="wv-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Manager</th>
                      <th>Pickups</th>
                      <th>Hits</th>
                      <th>Hit Rate</th>
                      <th>Pts/Pickup</th>
                      <th>Start Pts</th>
                      <th>Best Pickup</th>
                    </tr>
                  </thead>
                  <tbody>
                    {managers.map((m, i) => {
                      const rate = m.adds ? Math.round((m.hits / m.adds) * 100) : 0;
                      return (
                        <tr key={m.manager}>
                          <td className="wv-led" style={{ color: "#facc15", fontSize: 18 }}>
                            {i < 3 ? MEDALS[i] : i + 1}
                          </td>
                          <td className="wv-player">{fixName(m.manager)}</td>
                          <td className="wv-led">{m.adds}</td>
                          <td className="wv-led">{m.hits}</td>
                          <td>
                            <span className="wv-led" style={{ color: "#cbd5e1" }}>{rate}%</span>
                            <div className="wv-bar">
                              <div style={{ width: `${Math.min(100, rate * 2)}%` }} />
                            </div>
                          </td>
                          <td className="wv-led">{m.adds ? (m.points / m.adds).toFixed(1) : "0.0"}</td>
                          <td
                            className="wv-led"
                            style={{ color: "#22c55e", fontSize: 20, textShadow: "0 0 10px rgba(34,197,94,0.6)" }}
                          >
                            {Math.round(m.points)}
                          </td>
                          <td>
                            {m.best ? (
                              <>
                                <span style={{ color: "#f8fafc" }}>{m.best.player}</span>{" "}
                                <span className="wv-led" style={{ color: "#64748b", fontSize: 13 }}>
                                  {m.best.startedPoints}
                                  {season === "all" ? ` · ${m.best.year}` : ""}
                                </span>
                              </>
                            ) : (
                              "–"
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <p style={{ color: "#64748b", fontSize: 13, marginTop: 14 }}>
              Only points scored in the starting lineup count; bench points don&apos;t. A &quot;hit&quot; is a pickup
              that started {HIT_WEEKS}+ weeks. If a team picked up the same player twice in one season,
              only the first pickup counts.
            </p>
          </>
        )}
      </main>
    </>
  );
}