"use client";

import { useEffect, useState } from "react";
import { buildMarket } from "../lib/odds";

type Slot = {
  teamId: number;
  team: string;
  manager: string;
  seed: number | null;
  points: number;
  projected: number | null;
  winProbability: number | null;
} | null;

// Win chance (0–1) → American betting odds
function toOdds(p: number) {
  const x = Math.min(0.99, Math.max(0.01, p));
  if (x >= 0.5) return `-${Math.round((100 * x) / (1 - x))}`;
  return `+${Math.round((100 * (1 - x)) / x)}`;
}
// Bell-curve chance a value lands below z
function normCdf(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

// Reverse of normCdf (finds z for a given chance)
function invCdf(p: number) {
  let lo = -5, hi = 5;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (normCdf(mid) < p) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}
type Game = {
  id: number;
  home: Slot;
  away: Slot;
  bye: boolean;
  status: "final" | "live" | "upcoming";
  winnerId: number | null;
  projections: { home: number; away: number } | null;
  odds: { home: number; away: number } | null;
};
type Round = { period: number; label: string; games: Game[] };
type Seed = { teamId: number; team: string; manager: string; seed: number | null; record: string };
type Data = { year: number; currentPeriod: number; seeds: Seed[]; byes: Seed[]; rounds: Round[] };

export default function PlayoffBracket() {
  const [data, setData] = useState<Data | null>(null);
  const [updated, setUpdated] = useState<Date | null>(null);
  const [error, setError] = useState(false);

  const load = () =>
    fetch("/api/playoffs")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error();
        setData(d);
        setUpdated(new Date());
        setError(false);
      })
      .catch(() => setError(true));

  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, []);

  const box: React.CSSProperties = {
    background: "#1e293b",
    border: "1px solid #eab308",
    borderRadius: 12,
    padding: 24,
    marginTop: 24,
  };

  if (error && !data) return <div style={box}>Couldn&apos;t load the playoff bracket.</div>;
  if (!data) return <div style={box}>Loading playoff bracket...</div>;

  const isLive = data.rounds.some((r) => r.games.some((g) => g.status === "live"));

  const TeamRow = ({ s, game, side }: { s: Slot; game: Game; side: "home" | "away" }) => {
    if (!s) {
      return <div style={{ padding: "8px 10px", color: "#64748b" }}>TBD</div>;
    }
    const won = game.winnerId === s.teamId;
    const lost = game.winnerId !== null && !won;
    const other = side === "home" ? game.away : game.home;
    const leading = game.status === "live" && other && s.points > other.points;
    const myP =
      s.winProbability ??
      (other?.winProbability != null ? 1 - other.winProbability : null);
    const dot = side === "home" ? "#3b82f6" : "#f97316";
    const showOdds = game.status !== "final";
        const tt = showOdds ? buildMarket(game)?.[side].tt ?? null : null;
        let spread: string | null = null;
    let spreadOdds = "-110";
    if (s.projected !== null && other && other.projected !== null) {
      const edge = s.projected - other.projected;
      let line = Math.round(-edge * 2) / 2;
      if (Number.isInteger(line) && line !== 0) line += line > 0 ? 0.5 : -0.5;
      spread = line === 0 ? "PK" : line > 0 ? `+${line.toFixed(1)}` : line.toFixed(1);

      let sigma = 25;
      if (myP !== null && Math.abs(edge) > 0.5 && myP > 0.01 && myP < 0.99) {
        const z = invCdf(myP);
        if (Math.abs(z) > 0.02 && Math.sign(z) === Math.sign(edge)) {
          sigma = Math.min(60, Math.max(10, edge / z));
        }
      }
      const cover = normCdf((edge + line) / sigma);
      spreadOdds = toOdds(Math.min(0.97, cover + 0.0238));
    }
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "8px 10px",
          opacity: lost ? 0.5 : 1,
          background: won ? "rgba(34,197,94,0.12)" : "transparent",
          borderRadius: 6,
        }}
      >
        <div>
          <span style={{ color: "#94a3b8", fontSize: 12, marginRight: 6 }}>#{s.seed ?? "–"}</span>
          <b>{s.team}</b>
                    <div style={{ fontSize: 12, color: "#94a3b8" }}>{s.manager}</div>
          {showOdds && (s.projected !== null || myP !== null) && (
            <div style={{ fontSize: 12, marginTop: 2, display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 8, height: 8, borderRadius: 4, background: dot, display: "inline-block" }} />
              {s.projected !== null && <span style={{ color: "#cbd5e1" }}>📈 Proj {s.projected.toFixed(1)}</span>}
              {myP !== null && (
                <>
                  <b style={{ color: dot }}>{Math.round(myP * 100)}%</b>
                  <span style={{ color: "#94a3b8" }}>🎲 {toOdds(myP)}</span>
                                    {spread && (
                    <span
                      style={{
                        color: "#e2e8f0",
                        background: "#334155",
                        borderRadius: 4,
                        padding: "1px 6px",
                        fontWeight: 700,
                      }}
                    >
                      📏 {spread}{" "}
                      <span style={{ color: "#94a3b8", fontWeight: 400 }}>({spreadOdds})</span>
                    </span>
                  )}
                                    {tt && (
                    <span style={{ color: "#e2e8f0", background: "#334155", borderRadius: 4, padding: "1px 6px", fontWeight: 700 }}>
                      🎯 O/U {tt.line.toFixed(1)}
                    </span>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        <div
          style={{
            fontWeight: 800,
            fontSize: 18,
            color: won ? "#22c55e" : leading ? "#eab308" : "white",
          }}
        >
          {game.status === "upcoming" ? "–" : s.points.toFixed(2)}
          {won && " ✅"}
        </div>
      </div>
    );
  };

  return (
    <section style={box}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>🏆 {data.year} Playoff Bracket</h2>
        <div style={{ color: "#94a3b8", fontSize: 13 }}>
          {isLive && <span style={{ color: "#ef4444", fontWeight: 700 }}>🔴 LIVE · </span>}
          Updates every minute{updated ? ` · last ${updated.toLocaleTimeString()}` : ""}
        </div>
      </div>

      {data.byes.length > 0 && (
        <p style={{ color: "#94a3b8", marginBottom: 0 }}>
          🛌 First-round byes:{" "}
          {data.byes.map((b, i) => (
            <span key={b.teamId}>
              {i > 0 && ", "}
              <b style={{ color: "white" }}>#{b.seed} {b.team}</b>
            </span>
          ))}
        </p>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(auto-fit, minmax(260px, 1fr))`,
          gap: 16,
          marginTop: 16,
        }}
      >
        {data.rounds.map((round) => (
          <div key={round.period}>
            <h3 style={{ margin: "0 0 8px", fontSize: 18 }}>
              {round.label}{" "}
              <span style={{ color: "#64748b", fontSize: 13, fontWeight: 400 }}>Week {round.period}</span>
            </h3>

            {round.games.filter((g) => !g.bye).length === 0 ? (
              <div
                style={{
                  background: "#0f172a",
                  borderRadius: 10,
                  padding: 16,
                  color: "#64748b",
                  border: "1px dashed #334155",
                }}
              >
                Matchups set after the previous round
              </div>
            ) : (
              round.games
                .filter((g) => !g.bye)
                .map((g) => (
                  <div
                    key={g.id}
                    style={{
                      background: "#0f172a",
                      borderRadius: 10,
                      marginBottom: 12,
                      border: g.status === "live" ? "1px solid #ef4444" : "1px solid #334155",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11,
                        letterSpacing: 1,
                        padding: "6px 10px 0",
                        color: g.status === "live" ? "#ef4444" : g.status === "final" ? "#22c55e" : "#64748b",
                        fontWeight: 700,
                      }}
                    >
                      {g.status === "live" ? "🔴 LIVE" : g.status === "final" ? "FINAL" : "UPCOMING"}
                    </div>
                    <TeamRow s={g.home} game={g} side="home" />
                    <div style={{ borderTop: "1px solid #1e293b", margin: "0 10px" }} />
                    <TeamRow s={g.away} game={g} side="away" />
                                                            {g.status !== "final" && g.home && g.away && (() => {
                      const hp = g.home.winProbability;
                      const ap = g.away.winProbability ?? (hp !== null ? 1 - hp : null);
                      const homeP = hp ?? (ap !== null ? 1 - ap : null);
                      if (homeP === null || ap === null) return null;
                      const homeFav = homeP >= ap;
                                            let ou: { line: number; over: string; under: string } | null = null;
                      const hProj = g.home.projected;
                      const aProj = g.away.projected;
                      if (hProj !== null && aProj !== null) {
                        const total = hProj + aProj;
                        let line = Math.round(total * 2) / 2;
                        if (Number.isInteger(line)) line += total >= line ? 0.5 : -0.5;

                        const edge = hProj - aProj;
                        let sigma = 25;
                        if (Math.abs(edge) > 0.5 && homeP > 0.01 && homeP < 0.99) {
                          const z = invCdf(homeP);
                          if (Math.abs(z) > 0.02 && Math.sign(z) === Math.sign(edge)) {
                            sigma = Math.min(60, Math.max(10, edge / z));
                          }
                        }
                        const overP = 1 - normCdf((line - total) / sigma);
                        ou = {
                          line,
                          over: toOdds(Math.min(0.97, overP + 0.0238)),
                          under: toOdds(Math.min(0.97, 1 - overP + 0.0238)),
                        };
                      }
                      return (
                        <div style={{ padding: "8px 10px 10px", borderTop: "1px solid #1e293b" }}>
                          <div
                            style={{
                              display: "flex",
                              height: 10,
                              borderRadius: 5,
                              overflow: "hidden",
                              background: "#334155",
                            }}
                          >
                            <div style={{ width: `${homeP * 100}%`, background: "#3b82f6" }} />
                            <div style={{ width: `${ap * 100}%`, background: "#f97316" }} />
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginTop: 4 }}>
                            <span style={{ color: "#3b82f6", fontWeight: 700 }}>
                              {homeFav && "⭐ "}{g.home.team} {Math.round(homeP * 100)}%
                            </span>
                            <span style={{ color: "#f97316", fontWeight: 700 }}>
                              {g.away.team} {Math.round(ap * 100)}%{!homeFav && " ⭐"}
                                                        </span>
                          </div>
                          {ou && (
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "center",
                                gap: 10,
                                marginTop: 8,
                                fontSize: 12,
                                color: "#e2e8f0",
                              }}
                            >
                              <span style={{ color: "#94a3b8" }}>🎯 Game Total {ou.line.toFixed(1)}</span>
                              <span style={{ background: "#334155", borderRadius: 4, padding: "1px 6px", fontWeight: 700 }}>
                                O {ou.line.toFixed(1)} <span style={{ color: "#94a3b8", fontWeight: 400 }}>({ou.over})</span>
                              </span>
                              <span style={{ background: "#334155", borderRadius: 4, padding: "1px 6px", fontWeight: 700 }}>
                                U {ou.line.toFixed(1)} <span style={{ color: "#94a3b8", fontWeight: 400 }}>({ou.under})</span>
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                ))
            )}
          </div>
        ))}
      </div>
    </section>
  );
}