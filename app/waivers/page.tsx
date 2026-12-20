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

  const card: React.CSSProperties = {
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: 12,
    padding: 24,
    marginTop: 24,
  };
  const th: React.CSSProperties = { padding: 8, textAlign: "left", color: "#94a3b8" };
  const td: React.CSSProperties = { padding: 8 };

  return (
    <>
<NavBar />
<main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
      <h1 style={{ fontSize: 36, fontWeight: 700, margin: 0 }}>🧲 Waiver Wire Heroes</h1>
      <p style={{ color: "#94a3b8" }}>
        The best pickups in PJP BOYS history, judged by points scored in the starting lineup of the
        team that grabbed them.
      </p>

      <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
        <label>
          📅 Season:{" "}
          <select
            value={season}
            onChange={(e) => setSeason(e.target.value)}
            style={{
              background: "#0f172a",
              color: "white",
              border: "1px solid #475569",
              borderRadius: 8,
              padding: "6px 10px",
            }}
          >
            <option value="all">🏆 All-Time</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <label style={{ cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={hideKDST}
            onChange={(e) => setHideKDST(e.target.checked)}
          />{" "}
          Hide kickers &amp; defenses in Top Pickups
        </label>
      </div>

      {season === "2026" && (
        <p style={{ color: "#eab308" }}>⚠️ The 2026 season isn&apos;t finished, so these may still change.</p>
      )}

      {loading ? (
        <div style={card}>
          Loading pickups{season === "all" ? " for every season (this can take 20–30 seconds)" : ""}...
        </div>
      ) : pickups.length === 0 ? (
        <div style={card}>No pickups found for this season.</div>
      ) : (
        <>
          {king && (
            <div style={{ ...card, border: "1px solid #eab308" }}>
              <h2 style={{ fontSize: 26, margin: 0 }}>
                👑 Waiver Wire King{season === "all" ? " (All-Time)" : ` (${season})`}
              </h2>
              <p style={{ fontSize: 22, fontWeight: 700, margin: "8px 0" }}>{king.manager}</p>
              <p style={{ color: "#94a3b8", margin: 0 }}>
                {Math.round(king.points)} starting points from {king.adds} pickups · {king.hits} hits
                {king.best && (
                  <>
                    {" "}
                    · Best: <b>{king.best.player}</b> ({king.best.startedPoints} pts
                    {season === "all" ? `, ${king.best.year}` : ""})
                  </>
                )}
              </p>
            </div>
          )}
          {efficient && (
            <div style={{ ...card, border: "1px solid #22c55e" }}>
              <h2 style={{ fontSize: 26, margin: 0 }}>
                🎯 Efficiency Crown{season === "all" ? " (All-Time)" : ` (${season})`}
              </h2>
              <p style={{ fontSize: 22, fontWeight: 700, margin: "8px 0" }}>{efficient.manager}</p>
              <p style={{ color: "#94a3b8", margin: 0 }}>
                {(efficient.points / efficient.adds).toFixed(1)} starting points per pickup ·{" "}
                {efficient.adds} pickups ·{" "}
                {Math.round((efficient.hits / efficient.adds) * 100)}% hit rate
                <span style={{ fontSize: 12 }}> (min {minPickups} pickups)</span>
              </p>
            </div>
          )}
          <div style={card}>
            <h2 style={{ fontSize: 26, margin: 0 }}>💎 Top Pickups</h2>
            <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #334155" }}>
                  <th style={th}>#</th>
                  <th style={th}>Player</th>
                  <th style={th}>Manager</th>
                  {season === "all" && <th style={th}>Year</th>}
                  <th style={th}>Added</th>
                  <th style={th}>Starts</th>
                  <th style={th}>Start Pts</th>
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, 25).map((p, i) => (
                  <tr key={`${p.year}-${p.teamId}-${p.playerId}`} style={{ borderBottom: "1px solid #334155" }}>
                    <td style={td}>{i + 1}</td>
                    <td style={td}>
                      <b>{p.player}</b> <span style={{ color: "#94a3b8" }}>({p.position})</span>
                    </td>
                    <td style={td}>
                      {p.manager}
                      <div style={{ fontSize: 12, color: "#64748b" }}>{p.team}</div>
                    </td>
                    {season === "all" && <td style={td}>{p.year}</td>}
                    <td style={td}>
                      Wk {p.week} · {p.type}
                    </td>
                    <td style={td}>{p.startedWeeks}</td>
                    <td style={{ ...td, color: "#22c55e", fontWeight: 700 }}>{p.startedPoints}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={card}>
            <h2 style={{ fontSize: 26, margin: 0 }}>📊 Manager Pickup Leaderboard</h2>
            <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #334155" }}>
                  <th style={th}>#</th>
                  <th style={th}>Manager</th>
                  <th style={th}>Pickups</th>
                  <th style={th}>Hits</th>
                  <th style={th}>Hit Rate</th>
                <th style={th}>Pts/Pickup</th>
                  <th style={th}>Start Pts</th>
                  <th style={th}>Best Pickup</th>
                </tr>
              </thead>
              <tbody>
                {managers.map((m, i) => (
                  <tr key={m.manager} style={{ borderBottom: "1px solid #334155" }}>
                    <td style={td}>{i + 1}</td>
                    <td style={{ ...td, fontWeight: 600 }}>{m.manager}</td>
                    <td style={td}>{m.adds}</td>
                    <td style={td}>{m.hits}</td>
                    <td style={td}>{m.adds ? Math.round((m.hits / m.adds) * 100) : 0}%</td>
                                        <td style={td}>{m.adds ? (m.points / m.adds).toFixed(1) : "0.0"}</td>
                    <td style={{ ...td, color: "#22c55e", fontWeight: 700 }}>{Math.round(m.points)}</td>
                    <td style={td}>
                      {m.best ? (
                        <>
                          {m.best.player}{" "}
                          <span style={{ color: "#94a3b8" }}>
                            ({m.best.startedPoints}
                            {season === "all" ? `, ${m.best.year}` : ""})
                          </span>
                        </>
                      ) : (
                        "–"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p style={{ color: "#64748b", fontSize: 13, marginTop: 12 }}>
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