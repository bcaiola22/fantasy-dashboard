"use client";

import { useEffect, useMemo, useState } from "react";
import NavBar from "../Components/NavBar";

type Team = {
  teamId: number;
  team: string;
  manager: string;
  scores: (number | null)[];
  noTrade: (number | null)[];
  opps: (number | null)[];
};
type Data = { year: number; weeks: number[]; tradesOk: boolean; tradeCount: number; teams: Team[]; error?: string };
type Rec = { w: number; l: number; t: number };

const YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019];
const initials = (s: string) => s.split(" ").map((x) => x[0]).join("").slice(0, 3).toUpperCase();
const fmt = (r: Rec) => `${r.w}-${r.l}${r.t ? `-${r.t}` : ""}`;
const pct = (r: Rec) => (r.w + r.l + r.t ? (r.w + r.t / 2) / (r.w + r.l + r.t) : 0);

function add(r: Rec, a: number, b: number) {
  if (a > b) r.w++;
  else if (a < b) r.l++;
  else r.t++;
}

export default function WhatIfPage() {
  const [year, setYear] = useState(2025);
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [noTrades, setNoTrades] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);

  useEffect(() => {
    setLoading(true);
    setFocus(null);
    fetch(`/api/whatif?year=${year}`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ error: "x" } as Data))
      .finally(() => setLoading(false));
  }, [year]);

  const calc = useMemo(() => {
    if (!data || data.error || !data.teams) return null;
    const teams = data.teams;
    const byId = new Map(teams.map((t) => [t.teamId, t]));
    const score = (t: Team, w: number, nt: boolean) => (nt ? t.noTrade[w] : t.scores[w]);
    const W = data.weeks.length;

    const recordFor = (me: Team, sched: Team, nt: boolean): Rec => {
      const r = { w: 0, l: 0, t: 0 };
      for (let w = 0; w < W; w++) {
        let oppId = sched.opps[w];
        if (oppId == null) continue;
        if (oppId === me.teamId) oppId = sched.teamId; // I'd be playing the schedule's owner that week
        const opp = byId.get(oppId);
        const a = score(me, w, nt);
        const b = opp ? score(opp, w, nt) : null;
        if (a == null || b == null) continue;
        add(r, a, b);
      }
      return r;
    };

    const rows = teams.map((t) => {
      const actual = recordFor(t, t, noTrades);
      const real = recordFor(t, t, false);
      const untraded = recordFor(t, t, true);
      const allPlay = { w: 0, l: 0, t: 0 };
      let pts = 0;
      for (let w = 0; w < W; w++) {
        const a = score(t, w, noTrades);
        if (a == null) continue;
        pts += a;
        for (const o of teams) {
          if (o.teamId === t.teamId) continue;
          const b = score(o, w, noTrades);
          if (b != null) add(allPlay, a, b);
        }
      }
      const games = actual.w + actual.l + actual.t;
      const luck = actual.w + actual.t / 2 - pct(allPlay) * games;
      const tradeEffect = real.w + real.t / 2 - (untraded.w + untraded.t / 2);
      const swaps = teams.map((s) => recordFor(t, s, noTrades));
      return { t, actual, allPlay, pts, luck, tradeEffect, swaps };
    });

    rows.sort((a, b) => pct(b.allPlay) - pct(a.allPlay) || b.pts - a.pts);
    return { rows, teams };
  }, [data, noTrades]);

  const podium = calc?.rows.slice(0, 3) ?? [];
  const focusRow = calc?.rows.find((r) => r.t.teamId === focus) ?? null;

  return (
    <>
      <NavBar />
      <style>{`
        .wi { max-width: 1200px; margin: 0 auto; padding: 24px; }
        .wi-panel {
          background: radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg,#0b1220,#04070d);
          border: 1px solid rgba(250,204,21,0.3); border-radius: 14px;
          box-shadow: inset 0 0 30px rgba(0,0,0,0.6); padding: 22px; margin-top: 24px;
        }
        .wi-h2 { font-family: Oswald, sans-serif; font-size: 26px; text-transform: uppercase; letter-spacing: 1px; margin: 0; }
        .wi-sub { color: #94a3b8; margin: 4px 0 0; }
        .wi-year {
          background: #02050a; color: #94a3b8; border: 1px solid #334155; border-radius: 8px; padding: 6px 14px;
          font-family: "DotGothic16", monospace; font-size: 18px; cursor: pointer;
        }
        .wi-year.on { color: #facc15; border-color: #facc15; box-shadow: 0 0 12px rgba(250,204,21,0.4); text-shadow: 0 0 8px #facc15; }
        .wi-switch { display: inline-flex; border: 1px solid #334155; border-radius: 999px; overflow: hidden; }
        .wi-switch button {
          background: transparent; color: #94a3b8; border: none; padding: 8px 16px; cursor: pointer;
          font-family: Oswald, sans-serif; letter-spacing: 1px; text-transform: uppercase;
        }
        .wi-switch button.on { background: #facc15; color: #0b1220; font-weight: 700; }
        .wi-podium { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-top: 16px; }
        .wi-pod { background: #02050a; border: 1px solid #334155; border-radius: 12px; padding: 16px; text-align: center; }
        .wi-pod.first { border-color: #facc15; box-shadow: 0 0 20px rgba(250,204,21,0.3); }
        .wi-led { font-family: "DotGothic16", monospace; font-size: 30px; color: #facc15; text-shadow: 0 0 10px #facc15; }
        .wi-name { font-family: Oswald, sans-serif; font-size: 20px; text-transform: uppercase; }
        .wi-lbl { font-family: Oswald, sans-serif; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #64748b; }
        .wi-table { width: 100%; border-collapse: separate; border-spacing: 0; margin-top: 14px; }
        .wi-table th {
          color: #facc15 !important; font-family: Oswald, sans-serif; font-size: 13px; letter-spacing: 2px;
          text-transform: uppercase; text-align: left; padding: 10px; border-bottom: 1px solid rgba(250,204,21,0.4);
          background: rgba(250,204,21,0.05);
        }
        .wi-table td { padding: 10px; border-bottom: 1px solid #1e293b; }
        .wi-table tbody tr:nth-child(even) td { background: rgba(255,255,255,0.02); }
        .wi-table tbody tr:hover td { background: rgba(250,204,21,0.06); }
        .wi-scroll { overflow-x: auto; }
        .wi-grid th, .wi-grid td { text-align: center !important; padding: 8px 6px; font-family: "DotGothic16", monospace; }
        .wi-grid td:first-child, .wi-grid th:first-child { text-align: left !important; font-family: Rajdhani, sans-serif; white-space: nowrap; }
        .wi-cell { border-radius: 6px; padding: 4px 2px; }
        .wi-row-on td { background: rgba(250,204,21,0.1) !important; }
        .wi-pick {
          background: #02050a; color: white; border: 1px solid #475569; border-radius: 8px; padding: 8px 12px; font-size: 15px;
        }
      `}</style>

      <main className="wi">
        <h1 style={{ fontSize: 36, fontWeight: 700, margin: 0 }}>🔮 What If?</h1>
        <p className="wi-sub">
          Take luck out of the equation. Who really had the best team, and how would everyone have done with someone
          else&apos;s schedule?
        </p>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
          {YEARS.map((y) => (
            <button key={y} className={`wi-year${year === y ? " on" : ""}`} onClick={() => setYear(y)}>
              {y}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 16 }}>
          <div className="wi-switch">
            <button className={!noTrades ? "on" : ""} onClick={() => setNoTrades(false)}>With Trades</button>
            <button className={noTrades ? "on" : ""} onClick={() => setNoTrades(true)}>Without Trades</button>
          </div>
          {data && !data.error && (
            <span style={{ color: "#94a3b8", fontSize: 14 }}>
              {data.weeks.length} regular-season weeks · {data.tradeCount} trade{data.tradeCount === 1 ? "" : "s"}
              {!data.tradesOk && " (couldn't load trades)"}
            </span>
          )}
        </div>
        {year === 2026 && <p style={{ color: "#eab308" }}>⚠️ Only finished weeks are counted.</p>}

        {loading ? (
          <div className="wi-panel">Running the simulations for {year}... (this can take 15–30 seconds)</div>
        ) : !calc ? (
          <div className="wi-panel">Couldn&apos;t load {year}.</div>
        ) : (
          <>
            {/* TRUE CHAMPION */}
            <div className="wi-panel">
              <h2 className="wi-h2">👑 The True Champion</h2>
              <p className="wi-sub">
                Every team plays every other team, every week. No lucky matchups, no bad breaks.
              </p>
              <div className="wi-podium">
                {podium.map((r, i) => (
                  <div key={r.t.teamId} className={`wi-pod${i === 0 ? " first" : ""}`}>
                    <div style={{ fontSize: 32 }}>{["🥇", "🥈", "🥉"][i]}</div>
                    <div className="wi-name">{r.t.manager}</div>
                    <div style={{ color: "#94a3b8", fontSize: 13 }}>{r.t.team}</div>
                    <div className="wi-led" style={{ marginTop: 8 }}>{fmt(r.allPlay)}</div>
                    <div className="wi-lbl">All-Play · {(pct(r.allPlay) * 100).toFixed(1)}%</div>
                  </div>
                ))}
              </div>

              <div className="wi-scroll">
                <table className="wi-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Manager</th>
                      <th>Record</th>
                      <th>All-Play</th>
                      <th>Win %</th>
                      <th>Points</th>
                      <th>Luck</th>
                      <th>Trade Effect</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.rows.map((r, i) => (
                      <tr key={r.t.teamId}>
                        <td>{i + 1}</td>
                        <td style={{ fontWeight: 700 }}>
                          {r.t.manager}
                          <div style={{ color: "#64748b", fontSize: 12, fontWeight: 400 }}>{r.t.team}</div>
                        </td>
                        <td>{fmt(r.actual)}</td>
                        <td style={{ color: "#facc15", fontWeight: 700 }}>{fmt(r.allPlay)}</td>
                        <td>{(pct(r.allPlay) * 100).toFixed(1)}%</td>
                        <td>{r.pts.toFixed(1)}</td>
                        <td style={{ color: r.luck >= 0 ? "#22c55e" : "#ef4444", fontWeight: 700 }}>
                          {r.luck >= 0 ? "+" : ""}{r.luck.toFixed(1)} {r.luck >= 1.5 ? "🍀" : r.luck <= -1.5 ? "😭" : ""}
                        </td>
                        <td style={{ color: r.tradeEffect > 0 ? "#22c55e" : r.tradeEffect < 0 ? "#ef4444" : "#64748b" }}>
                          {r.tradeEffect > 0 ? "+" : ""}{r.tradeEffect} W
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ color: "#64748b", fontSize: 13, marginTop: 10 }}>
                <b>Luck</b> = actual wins minus the wins a team &quot;should&quot; have had based on its all-play win %.
                <b> Trade Effect</b> = how many more (or fewer) wins a team got because of its trades.
              </p>
            </div>

            {/* SCHEDULE SWAP */}
            <div className="wi-panel">
              <h2 className="wi-h2">🔄 Schedule Swap</h2>
              <p className="wi-sub">
                Each row is a team. Each column is whose schedule they play. The gold diagonal is what really happened.
              </p>

              <div style={{ marginTop: 12 }}>
                <select
                  className="wi-pick"
                  value={focus ?? ""}
                  onChange={(e) => setFocus(e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">🔍 Spotlight a team...</option>
                  {calc.rows.map((r) => (
                    <option key={r.t.teamId} value={r.t.teamId}>{r.t.manager}</option>
                  ))}
                </select>
              </div>

              {focusRow && (() => {
                const opts = focusRow.swaps
                  .map((s, j) => ({ s, who: calc.teams[j] }))
                  .filter((x) => x.who.teamId !== focusRow.t.teamId);
                const best = [...opts].sort((a, b) => pct(b.s) - pct(a.s))[0];
                const worst = [...opts].sort((a, b) => pct(a.s) - pct(b.s))[0];
                return (
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
                    <div className="wi-pod" style={{ flex: 1, borderColor: "#22c55e" }}>
                      <div className="wi-lbl">Best schedule to have</div>
                      <div className="wi-led" style={{ color: "#22c55e", textShadow: "0 0 10px #22c55e" }}>{fmt(best.s)}</div>
                      <div>with {best.who.manager}&apos;s schedule</div>
                    </div>
                    <div className="wi-pod" style={{ flex: 1 }}>
                      <div className="wi-lbl">What really happened</div>
                      <div className="wi-led">{fmt(focusRow.actual)}</div>
                      <div>their own schedule</div>
                    </div>
                    <div className="wi-pod" style={{ flex: 1, borderColor: "#ef4444" }}>
                      <div className="wi-lbl">Worst schedule to have</div>
                      <div className="wi-led" style={{ color: "#ef4444", textShadow: "0 0 10px #ef4444" }}>{fmt(worst.s)}</div>
                      <div>with {worst.who.manager}&apos;s schedule</div>
                    </div>
                  </div>
                );
              })()}

              <div className="wi-scroll">
                <table className="wi-table wi-grid">
                  <thead>
                    <tr>
                      <th>Team ↓ / Schedule →</th>
                      {calc.teams.map((s) => (
                        <th key={s.teamId} title={s.manager}>{initials(s.manager)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {calc.rows.map((r) => (
                      <tr key={r.t.teamId} className={focus === r.t.teamId ? "wi-row-on" : ""}>
                        <td style={{ fontWeight: 700 }}>{r.t.manager}</td>
                        {r.swaps.map((s, j) => {
                          const own = calc.teams[j].teamId === r.t.teamId;
                          const diff = s.w - r.actual.w;
                          const bg = own
                            ? "rgba(250,204,21,0.25)"
                            : diff > 0
                            ? `rgba(34,197,94,${Math.min(0.15 + diff * 0.12, 0.6)})`
                            : diff < 0
                            ? `rgba(239,68,68,${Math.min(0.15 - diff * 0.12, 0.6)})`
                            : "transparent";
                          return (
                            <td key={j}>
                              <div className="wi-cell" style={{ background: bg, color: own ? "#facc15" : "white" }}>
                                {fmt(s)}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ color: "#64748b", fontSize: 13, marginTop: 10 }}>
                Green = more wins than they really got, red = fewer. If a team would face itself, it plays that
                schedule&apos;s owner instead. Hover a column header to see the name.
              </p>
            </div>

            <p style={{ color: "#64748b", fontSize: 13, marginTop: 16 }}>
              <b>Without Trades</b> removes the points each team got from players it traded for, and gives back the points
              its traded-away players scored as starters for their new team. It assumes those players would have been
              started the same weeks. Regular season only.
            </p>
          </>
        )}
      </main>
    </>
  );
}