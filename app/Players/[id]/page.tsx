"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import NavBar from "../../Components/NavBar";

type WeeklyStat = {
  week: number;
  points: number;
  type: "actual" | "projected";
};

type PlayerData = {
  id: number;
  name: string;
  positionId: number | null;
  nflTeamId: number | null;
  seasonPoints: number | null;
  weeklyStats: WeeklyStat[];
};
const nflTeams: Record<
  number,
  { name: string; abbreviation: string }
> = {
  1: { name: "Atlanta Falcons", abbreviation: "atl" },
  2: { name: "Buffalo Bills", abbreviation: "buf" },
  3: { name: "Chicago Bears", abbreviation: "chi" },
  4: { name: "Cincinnati Bengals", abbreviation: "cin" },
  5: { name: "Cleveland Browns", abbreviation: "cle" },
  6: { name: "Dallas Cowboys", abbreviation: "dal" },
  7: { name: "Denver Broncos", abbreviation: "den" },
  8: { name: "Detroit Lions", abbreviation: "det" },
  9: { name: "Green Bay Packers", abbreviation: "gb" },
  10: { name: "Tennessee Titans", abbreviation: "ten" },
  11: { name: "Indianapolis Colts", abbreviation: "ind" },
  12: { name: "Kansas City Chiefs", abbreviation: "kc" },
  13: { name: "Las Vegas Raiders", abbreviation: "lv" },
  14: { name: "Los Angeles Rams", abbreviation: "lar" },
  15: { name: "Miami Dolphins", abbreviation: "mia" },
  16: { name: "Minnesota Vikings", abbreviation: "min" },
  17: { name: "New England Patriots", abbreviation: "ne" },
  18: { name: "New Orleans Saints", abbreviation: "no" },
  19: { name: "New York Giants", abbreviation: "nyg" },
  20: { name: "New York Jets", abbreviation: "nyj" },
  21: { name: "Philadelphia Eagles", abbreviation: "phi" },
  22: { name: "Arizona Cardinals", abbreviation: "ari" },
  23: { name: "Pittsburgh Steelers", abbreviation: "pit" },
  24: { name: "Los Angeles Chargers", abbreviation: "lac" },
  25: { name: "San Francisco 49ers", abbreviation: "sf" },
  26: { name: "Seattle Seahawks", abbreviation: "sea" },
  27: { name: "Tampa Bay Buccaneers", abbreviation: "tb" },
  28: { name: "Washington Commanders", abbreviation: "wsh" },
  29: { name: "Carolina Panthers", abbreviation: "car" },
  30: { name: "Jacksonville Jaguars", abbreviation: "jax" },
  33: { name: "Baltimore Ravens", abbreviation: "bal" },
  34: { name: "Houston Texans", abbreviation: "hou" },
};

const positions: Record<number, string> = {
  1: "QB",
  2: "RB",
  3: "WR",
  4: "TE",
  5: "K",
  16: "D/ST",
};function PlayerPhoto({ player }: { player: PlayerData }) {
  const [imageFailed, setImageFailed] = useState(false);

  const nflTeam = nflTeams[player.nflTeamId ?? -1];

  const imageUrl =
    player.positionId === 16
      ? nflTeam
        ? `https://a.espncdn.com/i/teamlogos/nfl/500/${nflTeam.abbreviation}.png`
        : null
      : player.id > 0
        ? `https://a.espncdn.com/i/headshots/nfl/players/full/${player.id}.png`
        : null;

  if (!imageUrl || imageFailed) {
    return (
      <div
        style={{
          width: "110px",
          height: "110px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0f172a",
          borderRadius: "15px",
          fontSize: "45px",
        }}
      >
        🏈
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imageUrl}
      alt={
        player.positionId === 16
          ? `${player.name} team logo`
          : `${player.name} headshot`
      }
      width={110}
      height={110}
      onError={() => setImageFailed(true)}
      style={{
        width: "110px",
        height: "110px",
        objectFit: "contain",
        borderRadius: "15px",
        backgroundColor: "#0f172a",
      }}
    />
  );
}
function PlayerProfileContent() {
  const params = useParams<{ id: string }>();

  const [player, setPlayer] = useState<PlayerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadPlayer() {
      setLoading(true);
      setPlayer(null);
      setError("");

      try {
        const response = await fetch(
          `/api/player/${params.id}`,
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error("Player data unavailable");
        }

        const data = await response.json();

        if (!controller.signal.aborted) {
          setPlayer(data);
        }
      } catch {
        if (!controller.signal.aborted) {
          setError("Unable to load player statistics.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadPlayer();

    return () => controller.abort();
  }, [params.id]);

  const weeks = player?.weeklyStats ?? [];

  // Always display all 18 NFL weeks.
  const displayWeeks = Array.from(
    { length: 18 },
    (_, index) => {
      const weekNumber = index + 1;

      const existingWeek = weeks.find(
        (stat) => stat.week === weekNumber
      );

      return {
        week: weekNumber,
        points: existingWeek?.points ?? null,
        type: existingWeek?.type ?? "unavailable",
      };
    }
  );

  // Chart scaling for positive and negative fantasy scores.
  const chartMaxPositive = Math.max(
    1,
    ...displayWeeks.map((week) =>
      week.points !== null ? Math.max(0, week.points) : 0
    )
  );

  const chartMaxNegative = Math.max(
    1,
    ...displayWeeks.map((week) =>
      week.points !== null ? Math.max(0, -week.points) : 0
    )
  );

const actualWeeks = weeks.filter(
  (stat) => stat.type === "actual"
);

  const bestWeek =
  actualWeeks.length > 0
    ? actualWeeks.reduce((best, current) =>
        current.points > best.points ? current : best
      )
    : null;

  const average =
  actualWeeks.length > 0
    ? actualWeeks.reduce(
        (sum, stat) => sum + stat.points,
        0
      ) / actualWeeks.length
    : null;
// Lowest actual weekly score
const worstWeek =
  actualWeeks.length > 0
    ? actualWeeks.reduce((worst, current) =>
        current.points < worst.points ? current : worst
      )
    : null;

// Number of recorded actual weeks
const recordedWeeks = actualWeeks.length;

// Standard deviation measures weekly consistency
const standardDeviation =
  average !== null && recordedWeeks > 0
    ? Math.sqrt(
        actualWeeks.reduce(
          (sum, stat) =>
            sum + Math.pow(stat.points - average, 2),
          0
        ) / recordedWeeks
      )
    : null;

// Lower standard deviation means more consistent scoring
const consistency =
  standardDeviation === null
    ? "N/A"
    : standardDeviation < 5
      ? "Very Consistent"
      : standardDeviation < 10
        ? "Moderately Consistent"
        : "Volatile";

// Sum of available projected scores
const projectedPoints = weeks
  .filter((stat) => stat.type === "projected")
  .reduce((sum, stat) => sum + stat.points, 0);

const projectedWeeks = weeks.filter(
  (stat) => stat.type === "projected"
).length;
  const team = nflTeams[player?.nflTeamId ?? -1];
  const pos = positions[player?.positionId ?? -1] ?? "Other";
  const posColor: Record<string, string> = { QB: "#ef4444", RB: "#22c55e", WR: "#38bdf8", TE: "#f97316", K: "#a78bfa", "D/ST": "#94a3b8" };
  const pc = posColor[pos] ?? "#94a3b8";
  const consColor = consistency === "Very Consistent" ? "#22c55e" : consistency === "Moderately Consistent" ? "#facc15" : consistency === "Volatile" ? "#ef4444" : "#94a3b8";

  const tiles = [
    { t: "🏆 Best Week", v: bestWeek ? bestWeek.points.toFixed(1) : "—", d: bestWeek ? `Week ${bestWeek.week}` : "No scores yet", c: "#22c55e" },
    { t: "📉 Worst Week", v: worstWeek ? worstWeek.points.toFixed(1) : "—", d: worstWeek ? `Week ${worstWeek.week}` : "No scores yet", c: "#ef4444" },
    { t: "📊 Average", v: average !== null ? average.toFixed(1) : "—", d: "Per game played", c: "#facc15" },
    { t: "🎯 Consistency", v: consistency === "Moderately Consistent" ? "Steady" : consistency === "Very Consistent" ? "Rock Solid" : consistency, d: standardDeviation !== null ? `Swing ±${standardDeviation.toFixed(1)} pts` : "—", c: consColor, word: true },
    { t: "🏈 Games", v: `${recordedWeeks}`, d: "Weeks with scores", c: "#facc15" },
    { t: "🔮 Projected Left", v: projectedWeeks ? projectedPoints.toFixed(1) : "—", d: `${projectedWeeks} weeks remaining`, c: "#38bdf8" },
  ];

  return (
    <>
      <NavBar />
      <style>{`
        .pl-back {
          display: inline-block; color: #facc15; background: none; cursor: pointer; font-family: "Oswald", sans-serif;
          letter-spacing: 1px; border: 1px solid rgba(250,204,21,0.4); border-radius: 8px; padding: 4px 12px; font-size: 16px;
        }
        .pl-back:hover { box-shadow: 0 0 12px rgba(250,204,21,0.4); }
        .pl-panel {
          position: relative; overflow: hidden; border-radius: 16px; margin-top: 18px;
          background:
            radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg, #0b1220, #04070d);
          border: 1px solid rgba(250,204,21,0.3);
          box-shadow: inset 0 0 30px rgba(0,0,0,0.6);
        }
        .pl-hero { display: flex; align-items: center; gap: 22px; padding: 22px; flex-wrap: wrap; }
        .pl-logo-bg { position: absolute; right: -30px; top: 50%; transform: translateY(-50%); width: 260px; opacity: 0.12; pointer-events: none; }
        .pl-pos { font-family: "Rajdhani", sans-serif; font-weight: 700; border: 1px solid; border-radius: 6px; padding: 0 8px; font-size: 14px; }
        .pl-big {
          font-family: "DotGothic16", monospace; font-size: 54px; line-height: 1; color: #facc15;
          text-shadow: 0 0 10px rgba(250,204,21,0.8), 0 0 26px rgba(250,160,21,0.45);
        }
        .pl-lbl { font-family: "Oswald", sans-serif; letter-spacing: 2px; font-size: 12px; color: #94a3b8; text-transform: uppercase; }
        .pl-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-top: 18px; }
        .pl-tile { padding: 14px; text-align: center; }
        .pl-tv { font-family: "DotGothic16", monospace; font-size: 32px; margin: 6px 0 2px; }
        .pl-tv.word { font-family: "Oswald", sans-serif; font-size: 24px; letter-spacing: 1px; }
        .pl-td { font-size: 12px; color: #64748b; }
        .pl-chart { display: flex; gap: 6px; align-items: flex-end; min-width: 720px; }
        .pl-col { flex: 1 0 34px; text-align: center; }
        .pl-val { font-family: "Rajdhani", sans-serif; font-weight: 700; font-size: 11px; color: #cbd5e1; height: 16px; }
        .pl-strip { display: grid; grid-template-columns: repeat(18, minmax(40px, 1fr)); min-width: 720px; margin-top: 14px; border-top: 1px dashed rgba(148,163,184,0.25); }
        .pl-cell { text-align: center; padding: 8px 2px; border-right: 1px solid rgba(148,163,184,0.08); }
        .pl-wk { font-family: "Oswald", sans-serif; font-size: 11px; color: #64748b; letter-spacing: 1px; }
        .pl-sc { font-family: "DotGothic16", monospace; font-size: 15px; }
        @media (max-width: 600px) { .pl-big { font-size: 40px; } .pl-tv { font-size: 24px; } }
      `}</style>

      <main style={{ padding: "2rem", maxWidth: 1100, margin: "0 auto" }}>
        <button className="pl-back" onClick={() => window.history.back()}>← Back</button>

        {loading && <p>Loading player statistics...</p>}
        {error && <p role="alert">{error}</p>}

        {!loading && player && (
          <>
            {/* HERO */}
            <div className="pl-panel pl-hero">
              {team && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="pl-logo-bg" src={`https://a.espncdn.com/i/teamlogos/nfl/500/${team.abbreviation}.png`} alt="" />
              )}
              <PlayerPhoto key={player.id} player={player} />
              <div style={{ flex: "1 1 200px", position: "relative" }}>
                <h1 style={{ margin: 0 }}>{player.name}</h1>
                <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 6, color: "#94a3b8", flexWrap: "wrap" }}>
                  <span className="pl-pos" style={{ color: pc, borderColor: pc }}>{pos}</span>
                  {team?.name ?? "Free Agent"}
                </div>
              </div>
              <div style={{ textAlign: "right", position: "relative" }}>
                <div className="pl-big">{player.seasonPoints !== null ? player.seasonPoints.toFixed(1) : "—"}</div>
                <div className="pl-lbl">2026 Season Points</div>
              </div>
            </div>

            {/* ANALYTICS TILES */}
            <div className="pl-tiles">
              {tiles.map((s) => (
                <div key={s.t} className="pl-panel pl-tile" style={{ marginTop: 0 }}>
                  <div className="pl-lbl">{s.t}</div>
                  <div className={`pl-tv ${s.word ? "word" : ""}`} style={{ color: s.c, textShadow: `0 0 8px ${s.c}99` }}>{s.v}</div>
                  <div className="pl-td">{s.d}</div>
                </div>
              ))}
            </div>

            {/* CHART + WEEK STRIP */}
            <div className="pl-panel" style={{ padding: 20 }}>
              <h2 style={{ margin: "0 0 6px" }}>📈 Weekly Performance</h2>
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, marginBottom: 14 }}>
                <span style={{ color: "#22c55e" }}>● Actual</span>
                <span style={{ color: "#38bdf8" }}>● Projected</span>
                <span style={{ color: "#facc15" }}>● Best week</span>
                <span style={{ color: "#ef4444" }}>● Worst week</span>
              </div>

              {weeks.length === 0 ? (
                <p>Weekly scoring data isn&apos;t available for this player yet.</p>
              ) : (
                <div style={{ overflowX: "auto", paddingBottom: 6 }}>
                  <div className="pl-chart">
                    {displayWeeks.map((w) => {
                      const has = w.points !== null;
                      const p = w.points ?? 0;
                      const isBest = bestWeek && w.type === "actual" && w.week === bestWeek.week;
                      const isWorst = worstWeek && w.type === "actual" && w.week === worstWeek.week;
                      const color = isBest ? "#facc15" : isWorst ? "#ef4444" : w.type === "actual" ? "#22c55e" : w.type === "projected" ? "#38bdf8" : "#334155";
                      const up = has && p > 0 ? (p / chartMaxPositive) * 150 : 0;
                      const down = has && p < 0 ? (Math.abs(p) / chartMaxNegative) * 40 : 0;
                      return (
                        <div key={w.week} className="pl-col" title={`Week ${w.week}: ${has ? `${p.toFixed(2)} (${w.type})` : "Bye / no data"}`}>
                          <div className="pl-val">{has ? p.toFixed(1) : ""}</div>
                          <div style={{ height: 150, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
                            <div
                              style={{
                                width: "72%",
                                height: up,
                                background: w.type === "projected" ? `repeating-linear-gradient(45deg, ${color}, ${color} 4px, ${color}88 4px, ${color}88 8px)` : color,
                                borderRadius: "5px 5px 0 0",
                                boxShadow: isBest || isWorst ? `0 0 14px ${color}` : `0 0 6px ${color}55`,
                              }}
                            />
                          </div>
                          <div style={{ height: 2, background: "#475569" }} />
                          <div style={{ height: down ? 40 : 6, display: "flex", justifyContent: "center" }}>
                            {down > 0 && <div style={{ width: "72%", height: down, background: color, borderRadius: "0 0 5px 5px" }} />}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pl-strip">
                    {displayWeeks.map((w) => {
                      const c = w.type === "actual" ? "#22c55e" : w.type === "projected" ? "#38bdf8" : "#475569";
                      return (
                        <div key={w.week} className="pl-cell">
                          <div className="pl-wk">W{w.week}</div>
                          <div className="pl-sc" style={{ color: c }}>
                            {w.points !== null ? w.points.toFixed(1) : "BYE"}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </>
  );
}

export default function PlayerProfilePage() {
  return (
    <Suspense fallback={<p>Loading player profile...</p>}>
      <PlayerProfileContent />
    </Suspense>
  );
}