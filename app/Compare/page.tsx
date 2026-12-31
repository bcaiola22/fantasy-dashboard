"use client";

import { useEffect, useState } from "react";
import NavBar from "../Components/NavBar";

type Team = {
  id: number;
  name: string;
};

type RosterPlayer = {
  id: number;
  name: string;
  position: string;
};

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
};const nflTeams: Record<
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
};

function ComparisonPlayerCard({
  player,
  color,
}: {
  player: PlayerData;
  color: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  const nflTeam = nflTeams[player.nflTeamId ?? -1];

  const isDefense = player.positionId === 16;

  const imageUrl = isDefense
    ? nflTeam
      ? `https://a.espncdn.com/i/teamlogos/nfl/500/${nflTeam.abbreviation}.png`
      : null
    : `https://a.espncdn.com/i/headshots/nfl/players/full/${player.id}.png`;

  return (
    <div
      style={{
        backgroundColor: "#1e293b",
        border: `2px solid ${color}`,
        padding: "25px",
        borderRadius: "15px",
        display: "flex",
        alignItems: "center",
        gap: "20px",
        flexWrap: "wrap",
      }}
    >
      {imageUrl && !imageFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={player.name}
          width={95}
          height={95}
          onError={() => setImageFailed(true)}
          style={{
            width: "95px",
            height: "95px",
            objectFit: "contain",
            backgroundColor: "#0f172a",
            borderRadius: "12px",
          }}
        />
      ) : (
        <span style={{ fontSize: "50px" }}>🏈</span>
      )}

      <div style={{ flex: "1 1 150px" }}>
        <h2 style={{ color: "#ffffff" }}>{player.name}</h2>

        <p style={{ color: "#94a3b8" }}>
          🏟️ {nflTeam?.name ?? "NFL Team Unavailable"}
        </p>

        <p>
          Position:{" "}
          {positions[player.positionId ?? -1] ?? "Other"}
        </p>

        <h2 style={{ color, marginTop: "10px" }}>
          {player.seasonPoints !== null
            ? player.seasonPoints.toFixed(2)
            : "N/A"}{" "}
          PTS
        </h2>

        <p style={{ color: "#94a3b8" }}>
          Season Fantasy Points
        </p>
      </div>
    </div>
  );
}

function WeeklyComparisonChart({
  first,
  second,
}: {
  first: PlayerData;
  second: PlayerData;
}) {
  const allScores = [
    ...first.weeklyStats,
    ...second.weeklyStats,
  ];

  const maxPoints = Math.max(
    1,
    ...allScores.map((week) =>
      Math.max(0, week.points)
    )
  );

  const getWeek = (player: PlayerData, week: number) =>
    player.weeklyStats.find((stat) => stat.week === week);

  return (
    <section
      style={{
        marginTop: "30px",
        backgroundColor: "#1e293b",
        padding: "25px",
        borderRadius: "15px",
      }}
    >
      <h2>📊 Weekly Scoring Comparison</h2>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "20px",
          marginTop: "15px",
        }}
      >
        <span style={{ color: "#22c55e" }}>
          ● {first.name}
        </span>

        <span style={{ color: "#a78bfa" }}>
          ● {second.name}
        </span>
      </div>

      <p
        style={{
          color: "#94a3b8",
          fontSize: "13px",
          marginTop: "10px",
        }}
      >
        Solid bars = actual scores.
        Lighter bars = projections.
        Hover over a bar for its exact score.
      </p>

      <div
        style={{
          overflowX: "auto",
          marginTop: "25px",
        }}
      >
        <div
          style={{
            display: "flex",
            gap: "12px",
            minWidth: "1000px",
            alignItems: "flex-end",
          }}
        >
          {Array.from({ length: 18 }, (_, index) => {
            const week = index + 1;

            const firstScore = getWeek(first, week);
            const secondScore = getWeek(second, week);

            return (
              <div
                key={week}
                style={{
                  flex: 1,
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    height: "190px",
                    display: "flex",
                    alignItems: "flex-end",
                    justifyContent: "center",
                    gap: "3px",
                    borderBottom: "2px solid #64748b",
                  }}
                >
                  {[
                    {
                      score: firstScore,
                      color: "#22c55e",
                      name: first.name,
                    },
                    {
                      score: secondScore,
                      color: "#a78bfa",
                      name: second.name,
                    },
                  ].map((item) => {
                    const score = item.score;

                    const positivePoints = Math.max(
                      0,
                      score?.points ?? 0
                    );

                    const height =
                      (positivePoints / maxPoints) * 180;

                    return (
                      <div
                        key={item.name}
                        title={
                          score
                            ? `${item.name} | Week ${week}: ${score.points.toFixed(2)} PTS (${score.type})`
                            : `${item.name} | Week ${week}: Unavailable`
                        }
                        style={{
                          width: "45%",
                          height: `${
                            score
                              ? Math.max(positivePoints > 0 ? 3 : 0, height)
                              : 0
                          }px`,
                          backgroundColor: item.color,
                          opacity:
                            score?.type === "projected"
                              ? 0.45
                              : 1,
                          borderRadius: "5px 5px 0 0",
                        }}
                      />
                    );
                  })}
                </div>

                <p
                  style={{
                    marginTop: "10px",
                    color: "#94a3b8",
                    fontSize: "12px",
                  }}
                >
                  W{week}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <p
        style={{
          color: "#94a3b8",
          fontSize: "12px",
          marginTop: "15px",
        }}
      >
        Missing weeks have no bar. Negative scores
        require a separate below-zero scale and are
        not represented by bar height in this first version.
      </p>
    </section>
  );
}

function calculateStats(
  player: PlayerData,
  excludedWeek: number | null = null
) {
  const actual = player.weeklyStats.filter(
    (week) => week.type === "actual"
  );

  const projected = player.weeklyStats.filter(
    (week) => week.type === "projected"
  );

  const values = actual.map((week) => week.points);

  const adjustedValues = actual
    .filter((week) => week.week !== excludedWeek)
    .map((week) => week.points);

  function getAverage(numbers: number[]) {
    return numbers.length
      ? numbers.reduce((sum, n) => sum + n, 0) /
          numbers.length
      : null;
  }

  function getDeviation(numbers: number[]) {
    const avg = getAverage(numbers);

    if (avg === null) return null;

    return Math.sqrt(
      numbers.reduce(
        (sum, n) => sum + Math.pow(n - avg, 2),
        0
      ) / numbers.length
    );
  }

  return {
    season: player.seasonPoints,
    average: getAverage(values),
    adjustedAverage: getAverage(adjustedValues),
    best: values.length ? Math.max(...values) : null,
    worst: values.length ? Math.min(...values) : null,
    consistency: getDeviation(values),
    adjustedConsistency: getDeviation(adjustedValues),
    projected: projected.length
      ? projected.reduce(
          (sum, week) => sum + week.points,
          0
        )
      : null,
  };
}
function calculateHeadToHead(
  first: PlayerData,
  second: PlayerData,
  firstExcludedWeek: number | null,
  secondExcludedWeek: number | null
) {
  const firstWeeks = new Map(
    first.weeklyStats.map((stat) => [stat.week, stat])
  );

  const secondWeeks = new Map(
    second.weeklyStats.map((stat) => [stat.week, stat])
  );

  let firstWins = 0;
  let secondWins = 0;
  let ties = 0;

  let adjustedFirstWins = 0;
  let adjustedSecondWins = 0;
  let adjustedTies = 0;

  let firstProjectedWins = 0;
  let secondProjectedWins = 0;
  let projectedTies = 0;

  let totalDifference = 0;
  let totalWinningMargin = 0;
  let decidedWeeks = 0;
  let completedWeeks = 0;
  let projectedWeeks = 0;
  let adjustedWeeks = 0;

  for (let week = 1; week <= 18; week++) {
    const a = firstWeeks.get(week);
    const b = secondWeeks.get(week);

    // Only compare weeks where both players have data.
    if (!a || !b) continue;

    if (
      !Number.isFinite(a.points) ||
      !Number.isFinite(b.points)
    ) {
      continue;
    }

    const difference = a.points - b.points;

    if (a.type === "actual" && b.type === "actual") {
      completedWeeks++;
      totalDifference += difference;

      if (difference > 0) {
        firstWins++;
      } else if (difference < 0) {
        secondWins++;
      } else {
        ties++;
      }

      if (difference !== 0) {
        totalWinningMargin += Math.abs(difference);
        decidedWeeks++;
      }

      // Adjusted results exclude confirmed missed games.
      if (
        week !== firstExcludedWeek &&
        week !== secondExcludedWeek
      ) {
        adjustedWeeks++;

        if (difference > 0) {
          adjustedFirstWins++;
        } else if (difference < 0) {
          adjustedSecondWins++;
        } else {
          adjustedTies++;
        }
      }
    }

    // Projections are compared separately.
    if (
      a.type === "projected" &&
      b.type === "projected"
    ) {
      projectedWeeks++;

      if (difference > 0) {
        firstProjectedWins++;
      } else if (difference < 0) {
        secondProjectedWins++;
      } else {
        projectedTies++;
      }
    }
  }

  return {
    firstWins,
    secondWins,
    ties,
    completedWeeks,

    adjustedFirstWins,
    adjustedSecondWins,
    adjustedTies,
    adjustedWeeks,
    excludedWeeks: completedWeeks - adjustedWeeks,

    averageWinningMargin:
      decidedWeeks > 0
        ? totalWinningMargin / decidedWeeks
        : null,

    totalDifference,

    firstProjectedWins,
    secondProjectedWins,
    projectedTies,
    projectedWeeks,
  };
}
export default function ComparePage() {
  const [players, setPlayers] = useState<RosterPlayer[]>([]);
  const [firstId, setFirstId] = useState("");
  const [secondId, setSecondId] = useState("");

  const [first, setFirst] = useState<PlayerData | null>(null);
  const [second, setSecond] = useState<PlayerData | null>(null);
const [firstExcludedWeek, setFirstExcludedWeek] =
  useState<number | null>(null);

const [secondExcludedWeek, setSecondExcludedWeek] =
  useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingPlayers, setLoadingPlayers] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadPlayers() {
      try {
        const response = await fetch("/api/teams", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Unable to load teams");
        }

        const teams: Team[] = await response.json();

        if (!Array.isArray(teams)) {
          throw new Error("Invalid team data");
        }

        const results = await Promise.all(
          teams.map(async (team) => {
            const rosterResponse = await fetch(
              `/api/roster/${team.id}`,
              { signal: controller.signal }
            );

            if (!rosterResponse.ok) {
              throw new Error("Unable to load roster");
            }

            const data = await rosterResponse.json();

            return Array.isArray(data.players)
              ? (data.players as RosterPlayer[])
              : [];
          })
        );

        const unique = new Map<number, RosterPlayer>();

        results.flat().forEach((player) => {
          if (
            Number.isSafeInteger(player.id) &&
            player.id > 0
          ) {
            unique.set(player.id, player);
          }
        });

        const sorted = [...unique.values()].sort(
          (a, b) => a.name.localeCompare(b.name)
        );

        if (!controller.signal.aborted) {
          setPlayers(sorted);
        }
      } catch {
        if (!controller.signal.aborted) {
          setError("Unable to load league players.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingPlayers(false);
        }
      }
    }

    loadPlayers();

    return () => controller.abort();
  }, []);

  async function comparePlayers() {
    if (!firstId || !secondId || firstId === secondId) {
      setError("Please select two different players.");
      return;
    }

    setLoading(true);
setError("");
setFirst(null);
setSecond(null);
setFirstExcludedWeek(null);
setSecondExcludedWeek(null);

    try {
      const [firstResponse, secondResponse] =
        await Promise.all([
          fetch(`/api/player/${firstId}`),
          fetch(`/api/player/${secondId}`),
        ]);

      if (!firstResponse.ok || !secondResponse.ok) {
        throw new Error("Unable to retrieve player statistics");
      }

      const [firstData, secondData] = await Promise.all([
        firstResponse.json(),
        secondResponse.json(),
      ]);

      if (
        !Array.isArray(firstData.weeklyStats) ||
        !Array.isArray(secondData.weeklyStats)
      ) {
        throw new Error("Invalid player statistics");
      }

      setFirst(firstData);
      setSecond(secondData);
    } catch {
      setError("Unable to compare these players.");
    } finally {
      setLoading(false);
    }
  }

const firstStats = first
  ? calculateStats(first, firstExcludedWeek)
  : null;

const secondStats = second
  ? calculateStats(second, secondExcludedWeek)
  : null;
const headToHead =
  first && second
    ? calculateHeadToHead(
        first,
        second,
        firstExcludedWeek,
        secondExcludedWeek
      )
    : null;
  const metrics = [
  {
    label: "Season Points",
    key: "season",
    higher: true,
  },
  {
    label: "Average Points",
    key: "average",
    higher: true,
  },
  {
    label: "Adjusted Average (Missed Weeks Excluded)",
    key: "adjustedAverage",
    higher: true,
  },
  {
    label: "Best Week",
    key: "best",
    higher: true,
  },
  {
    label: "Worst Week",
    key: "worst",
    higher: true,
  },
  {
    label: "Consistency (Std. Dev.)",
    key: "consistency",
    higher: false,
  },
  {
    label: "Adjusted Consistency (Std. Dev.)",
    key: "adjustedConsistency",
    higher: false,
  },
  {
    label: "Future Projections",
    key: "projected",
    higher: true,
  },
] as const;
  function format(value: number | null) {
    return value === null ? "—" : value.toFixed(1);
  }

  const P1 = "#22c55e";
  const P2 = "#a78bfa";

  const photo = (p: PlayerData) => {
    const t = nflTeams[p.nflTeamId ?? -1];
    return p.positionId === 16
      ? t ? `https://a.espncdn.com/i/teamlogos/nfl/500/${t.abbreviation}.png` : ""
      : `https://a.espncdn.com/i/headshots/nfl/players/full/${p.id}.png`;
  };

  let wins1 = 0;
  let wins2 = 0;
  if (firstStats && secondStats) {
    metrics.forEach((m) => {
      const a = firstStats[m.key];
      const b = secondStats[m.key];
      if (a === null || b === null || a === b) return;
      if (m.higher ? a > b : a < b) wins1++;
      else wins2++;
    });
  }

  const selStyle: React.CSSProperties = {
    width: "100%",
    padding: "12px",
    background: "linear-gradient(180deg, #0f1a2e, #070b14)",
    color: "white",
    border: "1px solid rgba(250,204,21,0.3)",
    borderRadius: "10px",
    fontSize: "15px",
  };

  return (
    <>
      <NavBar />
      <style>{`
        .cp-panel {
          border-radius: 16px; margin-top: 18px; padding: 22px;
          background:
            radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg, #0b1220, #04070d);
          border: 1px solid rgba(250,204,21,0.3);
          box-shadow: inset 0 0 30px rgba(0,0,0,0.6);
        }
        .cp-lbl { font-family: "Oswald", sans-serif; letter-spacing: 2px; font-size: 12px; color: #94a3b8; text-transform: uppercase; }
        .cp-go {
          margin-top: 18px; padding: 12px 28px; border: none; border-radius: 10px; cursor: pointer;
          background: linear-gradient(180deg, #facc15, #ca8a04); color: #0b1220;
          font-family: "Oswald", sans-serif; font-size: 18px; letter-spacing: 1.5px;
          box-shadow: 0 0 18px rgba(250,204,21,0.45);
        }
        .cp-go:disabled { opacity: .5; cursor: wait; }
        .cp-adv summary { cursor: pointer; color: #94a3b8; margin-top: 14px; font-size: 14px; }
        .cp-face { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 16px; }
        .cp-side { display: flex; align-items: center; gap: 14px; }
        .cp-side.r { flex-direction: row-reverse; text-align: right; }
        .cp-img { width: 96px; height: 96px; object-fit: contain; border-radius: 14px; background: #0b1220; border: 2px solid; }
        .cp-name { font-family: "Oswald", sans-serif; font-size: 24px; color: #f8fafc; line-height: 1.1; }
        .cp-sub { color: #94a3b8; font-size: 14px; }
        .cp-pts { font-family: "DotGothic16", monospace; font-size: 34px; margin-top: 4px; }
        .cp-vs {
          font-family: "Oswald", sans-serif; font-size: 40px; color: #facc15;
          text-shadow: 0 0 14px rgba(250,204,21,0.8); padding: 0 6px;
        }
        .cp-row { display: grid; grid-template-columns: 90px 1fr 90px; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid rgba(148,163,184,0.1); }
        .cp-val { font-family: "DotGothic16", monospace; font-size: 22px; }
        .cp-mid { text-align: center; }
        .cp-bar { display: flex; height: 10px; border-radius: 999px; overflow: hidden; background: rgba(148,163,184,0.12); margin-top: 6px; }
        .cp-verdict {
          text-align: center; margin-top: 18px; padding: 16px; border-radius: 12px;
          font-family: "Oswald", sans-serif; font-size: 22px; letter-spacing: 1px;
          background: rgba(250,204,21,0.08); border: 1px solid rgba(250,204,21,0.45); color: #facc15;
          box-shadow: 0 0 20px rgba(250,204,21,0.15);
        }
        .cp-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; margin-top: 14px; }
        .cp-tile { padding: 14px; text-align: center; border-radius: 12px; background: rgba(2,6,14,0.7); border: 1px solid rgba(148,163,184,0.18); }
        .cp-tv { font-family: "DotGothic16", monospace; font-size: 28px; color: #facc15; text-shadow: 0 0 8px rgba(250,204,21,0.6); margin: 6px 0 2px; }
        @media (max-width: 700px) {
          .cp-face { grid-template-columns: 1fr; text-align: center; }
          .cp-side, .cp-side.r { flex-direction: column; text-align: center; }
          .cp-vs { font-size: 28px; }
          .cp-row { grid-template-columns: 64px 1fr 64px; }
          .cp-val { font-size: 17px; }
        }
      `}</style>

      <main style={{ padding: "2rem", maxWidth: 1100, margin: "0 auto" }}>
        <h1>⚔️ Head-to-Head</h1>
        <p style={{ color: "#94a3b8" }}>Pick any two players in the league and settle the argument.</p>

        {/* PICKERS */}
        <div className="cp-panel">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 18 }}>
            {[
              { label: "Player 1", color: P1, value: firstId, set: (id: string) => { setFirstId(id); setFirstExcludedWeek(null); setFirst(null); } },
              { label: "Player 2", color: P2, value: secondId, set: (id: string) => { setSecondId(id); setSecondExcludedWeek(null); setSecond(null); } },
            ].map((s) => (
              <div key={s.label}>
                <div className="cp-lbl" style={{ color: s.color, marginBottom: 6 }}>● {s.label}</div>
                <select value={s.value} onChange={(e) => s.set(e.target.value)} disabled={loadingPlayers} style={{ ...selStyle, borderColor: s.color }}>
                  <option value="">{loadingPlayers ? "Loading players..." : "Select a player"}</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.position})</option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <button type="button" className="cp-go" onClick={comparePlayers} disabled={loading || loadingPlayers}>
            {loading ? "Loading..." : "⚔️ FACE OFF"}
          </button>

          {first && second && (
            <details className="cp-adv">
              <summary>🏥 Advanced: exclude a confirmed missed game</summary>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 18, marginTop: 10 }}>
                {[
                  { p: first, value: firstExcludedWeek, set: setFirstExcludedWeek },
                  { p: second, value: secondExcludedWeek, set: setSecondExcludedWeek },
                ].map((it) => (
                  <div key={it.p.id}>
                    <div className="cp-lbl" style={{ marginBottom: 6 }}>{it.p.name} missed</div>
                    <select value={it.value ?? ""} onChange={(e) => it.set(e.target.value === "" ? null : Number(e.target.value))} style={selStyle}>
                      <option value="">None</option>
                      {it.p.weeklyStats.filter((w) => w.type === "actual" && w.points === 0).map((w) => (
                        <option key={w.week} value={w.week}>Week {w.week}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <p style={{ color: "#64748b", fontSize: 13, marginTop: 8 }}>
                Only pick a week if you know the player didn&apos;t play. A zero alone doesn&apos;t prove it.
              </p>
            </details>
          )}

          {error && <p role="alert" style={{ color: "#ef4444", marginTop: 10 }}>{error}</p>}
        </div>

        {first && second && firstStats && secondStats && (
          <>
            {/* FACE-OFF HERO */}
            <div className="cp-panel cp-face">
              {[
                { p: first, c: P1, cls: "cp-side" },
                null,
                { p: second, c: P2, cls: "cp-side r" },
              ].map((s, i) =>
                s === null ? (
                  <div key="vs" className="cp-vs">VS</div>
                ) : (
                  <div key={s.p.id} className={s.cls}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="cp-img" style={{ borderColor: s.c, boxShadow: `0 0 16px ${s.c}66` }} src={photo(s.p)} alt={s.p.name} onError={(e) => ((e.target as HTMLImageElement).style.visibility = "hidden")} />
                    <div>
                      <div className="cp-name">{s.p.name}</div>
                      <div className="cp-sub">
                        {positions[s.p.positionId ?? -1] ?? "—"} · {nflTeams[s.p.nflTeamId ?? -1]?.name ?? "Free Agent"}
                      </div>
                      <div className="cp-pts" style={{ color: s.c, textShadow: `0 0 10px ${s.c}aa` }}>
                        {s.p.seasonPoints !== null ? s.p.seasonPoints.toFixed(1) : "—"}
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>

            {/* TALE OF THE TAPE */}
            <div className="cp-panel">
              <h2 style={{ margin: "0 0 6px" }}>📋 Tale of the Tape</h2>
              {metrics.map((m) => {
                const a = firstStats[m.key];
                const b = secondStats[m.key];
                const aWin = a !== null && b !== null && (m.higher ? a > b : a < b);
                const bWin = a !== null && b !== null && (m.higher ? b > a : b < a);
                const av = Math.max(0, a ?? 0);
                const bv = Math.max(0, b ?? 0);
                // for "lower is better", flip so the better side gets the bigger bar
                const share = av + bv === 0 ? 50 : m.higher ? (av / (av + bv)) * 100 : (bv / (av + bv)) * 100;
                return (
                  <div key={m.key} className="cp-row">
                    <div className="cp-val" style={{ color: aWin ? P1 : "#64748b", textShadow: aWin ? `0 0 8px ${P1}` : "none" }}>{format(a)}</div>
                    <div className="cp-mid">
                      <div className="cp-lbl">{m.label.replace(" (Missed Weeks Excluded)", " *").replace(" (Std. Dev.)", " (swing)")}</div>
                      <div className="cp-bar">
                        <div style={{ width: `${share}%`, background: P1, opacity: aWin ? 1 : 0.35 }} />
                        <div style={{ width: `${100 - share}%`, background: P2, opacity: bWin ? 1 : 0.35 }} />
                      </div>
                    </div>
                    <div className="cp-val" style={{ textAlign: "right", color: bWin ? P2 : "#64748b", textShadow: bWin ? `0 0 8px ${P2}` : "none" }}>{format(b)}</div>
                  </div>
                );
              })}
              <p style={{ color: "#64748b", fontSize: 12, marginTop: 10 }}>
                Glowing number = winner. Lower swing = more consistent. * excludes confirmed missed games.
              </p>
              <div className="cp-verdict">
                {wins1 === wins2
                  ? `🤝 Dead even: ${wins1}–${wins2}`
                  : `🏆 ${wins1 > wins2 ? first.name : second.name} wins ${Math.max(wins1, wins2)} of ${wins1 + wins2} categories`}
              </div>
            </div>

            {/* WEEKLY CHART (existing) */}
            <WeeklyComparisonChart first={first} second={second} />

            {/* HEAD-TO-HEAD WEEKS */}
            {headToHead && (
              <div className="cp-panel">
                <h2 style={{ margin: 0 }}>🏆 Week-by-Week Showdown</h2>
                <p style={{ color: "#94a3b8", fontSize: 14 }}>Weeks where both players scored.</p>
                <div className="cp-tiles">
                  {[
                    { t: "Weekly Record", v: `${headToHead.firstWins}-${headToHead.secondWins}`, d: `${first.name} – ${second.name}` },
                    { t: "Ties", v: `${headToHead.ties}`, d: "Same score" },
                    { t: "Avg Win Margin", v: headToHead.averageWinningMargin !== null ? headToHead.averageWinningMargin.toFixed(1) : "—", d: "Points per decided week" },
                    {
                      t: "Total Edge",
                      v: Math.abs(headToHead.totalDifference).toFixed(1),
                      d: headToHead.completedWeeks === 0 ? "No shared weeks" : headToHead.totalDifference > 0 ? `${first.name} leads` : headToHead.totalDifference < 0 ? `${second.name} leads` : "Tied",
                    },
                    { t: "Injury-Adjusted", v: `${headToHead.adjustedFirstWins}-${headToHead.adjustedSecondWins}`, d: `${headToHead.excludedWeeks} week(s) excluded` },
                    { t: "Projected Rest", v: `${headToHead.firstProjectedWins}-${headToHead.secondProjectedWins}`, d: `${headToHead.projectedWeeks} projected weeks` },
                  ].map((s) => (
                    <div key={s.t} className="cp-tile">
                      <div className="cp-lbl">{s.t}</div>
                      <div className="cp-tv">{s.v}</div>
                      <div style={{ fontSize: 12, color: "#64748b" }}>{s.d}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}