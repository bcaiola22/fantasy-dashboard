"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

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
    return value === null ? "N/A" : value.toFixed(2);
  }

  return (
    <main
      style={{
        padding: "30px",
        maxWidth: "1100px",
        margin: "auto",
      }}
    >
      <Link href="/Teams">← Back to Teams</Link>

      <h1 style={{ marginTop: "25px" }}>
        ⚔️ Player Comparison
      </h1>

      <p>Compare players using PJP BOYS fantasy scoring.</p>
<div
  style={{
    background: "#1e293b",
    padding: "25px",
    borderRadius: "12px",
    marginTop: "25px",
  }}
>
  <div
    style={{
      display: "grid",
      gridTemplateColumns:
        "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
      gap: "20px",
    }}
  >
    {[
      {
        label: "Player 1",
        value: firstId,
        setter: (id: string) => {
          setFirstId(id);
          setFirstExcludedWeek(null);
          setFirst(null);
        },
      },
      {
        label: "Player 2",
        value: secondId,
        setter: (id: string) => {
          setSecondId(id);
          setSecondExcludedWeek(null);
          setSecond(null);
        },
      },
    ].map((selector) => (
      <div key={selector.label}>
        <label
          htmlFor={selector.label}
          style={{
            display: "block",
            marginBottom: "8px",
          }}
        >
          {selector.label}
        </label>

        <select
          id={selector.label}
          value={selector.value}
          onChange={(event) =>
            selector.setter(event.target.value)
          }
          disabled={loadingPlayers}
          style={{
            width: "100%",
            padding: "12px",
            background: "#0f172a",
            color: "white",
            border: "1px solid #475569",
            borderRadius: "8px",
          }}
        >
          <option value="">Select a player</option>

          {players.map((player) => (
            <option key={player.id} value={player.id}>
              {player.name} ({player.position})
            </option>
          ))}
        </select>
      </div>
    ))}
  </div>
      <div
  style={{
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
    gap: "20px",
    marginTop: "20px",
  }}
>
  {[
    {
      player: first,
      label: "Player 1",
      value: firstExcludedWeek,
      setter: setFirstExcludedWeek,
    },
    {
      player: second,
      label: "Player 2",
      value: secondExcludedWeek,
      setter: setSecondExcludedWeek,
    },
  ].map((item) => (
    <div key={item.label}>
      <label
        style={{ display: "block", marginBottom: "8px" }}
      >
        Confirmed missed week: {item.label}
      </label>

      <select
        aria-label={`Confirmed missed week for ${item.label}`}
        value={item.value ?? ""}
        onChange={(event) =>
          item.setter(
            event.target.value === ""
              ? null
              : Number(event.target.value)
          )
        }
        disabled={!item.player}
        style={{
          width: "100%",
          padding: "12px",
          background: "#0f172a",
          color: "white",
          border: "1px solid #475569",
          borderRadius: "8px",
        }}
      >
        <option value="">None</option>

        {item.player?.weeklyStats
          .filter(
            (week) =>
              week.type === "actual" &&
              week.points === 0
          )
          .map((week) => (
            <option key={week.week} value={week.week}>
              Week {week.week}
            </option>
          ))}
      </select>
    </div>
  ))}
</div>

<p
  style={{
    color: "#94a3b8",
    marginTop: "12px",
    fontSize: "13px",
  }}
>
  Only select a week when you have confirmed the player
  missed that game. A zero score alone does not prove
  the player was inactive.
</p>

        <button
          type="button"
          onClick={comparePlayers}
          disabled={loading || loadingPlayers}
          style={{
            marginTop: "20px",
            padding: "12px 25px",
            background: "#2563eb",
            color: "#ffffff",
            border: 0,
            borderRadius: "8px",
            cursor: "pointer",
          }}
        >
          {loading ? "Comparing..." : "⚔️ Compare Players"}
        </button>

        {loadingPlayers && <p>Loading league players...</p>}

        {error && <p role="alert">{error}</p>}
      </div>

      {first !== null && second !== null && firstStats !== null && secondStats !== null && (
        <section style={{ marginTop: "30px" }}>
          <h2>
            {first.name} vs. {second.name}
          </h2>
{/* Player comparison cards */}
<div
  style={{
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
    gap: "20px",
    marginTop: "25px",
    marginBottom: "25px",
  }}
>
  <ComparisonPlayerCard
    key={first.id}
    player={first}
    color="#22c55e"
  />

  <ComparisonPlayerCard
    key={second.id}
    player={second}
    color="#a78bfa"
  />
</div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: "10px",
              background: "#1e293b",
              borderRadius: "12px",
              padding: "20px",
              marginTop: "20px",
              textAlign: "center",
              overflowWrap: "anywhere",
            }}
          >
            <strong>{first.name}</strong>
            <strong>Statistic</strong>
            <strong>{second.name}</strong>

            {metrics.map((metric) => {
              const a = firstStats[metric.key];
              const b = secondStats[metric.key];

              const firstWins =
                a !== null &&
                b !== null &&
                (metric.higher ? a > b : a < b);

              const secondWins =
                a !== null &&
                b !== null &&
                (metric.higher ? b > a : b < a);

              return (
                <div
                  key={metric.key}
                  style={{ display: "contents" }}
                >
                  <div
                    style={{
                      padding: "12px 0",
                      color: firstWins ? "#22c55e" : "#ffffff",
                      borderTop: "1px solid #334155",
                    }}
                  >
                    {format(a)}
                  </div>

                  <div
                    style={{
                      padding: "12px 0",
                      color: "#94a3b8",
                      borderTop: "1px solid #334155",
                    }}
                  >
                    {metric.label}
                  </div>

                  <div
                    style={{
                      padding: "12px 0",
                      color: secondWins ? "#22c55e" : "#ffffff",
                      borderTop: "1px solid #334155",
                    }}
                  >
                    {format(b)}
                  </div>
                </div>
              );
            })}
          </div>

          <p
            style={{
              marginTop: "15px",
              color: "#94a3b8",
              fontSize: "14px",
            }}
          >
            Green highlights the leading value. Lower standard
            deviation means more consistent scoring.
            Projections are not guaranteed results.
          </p><WeeklyComparisonChart
  first={first}
  second={second}
/>{/* Automatic Head-to-Head Analysis */}
{headToHead && (
  <section
    style={{
      marginTop: "30px",
      backgroundColor: "#1e293b",
      padding: "25px",
      borderRadius: "15px",
    }}
  >
    <h2>🏆 Head-to-Head Analysis</h2>

    <p
      style={{
        color: "#94a3b8",
        marginTop: "10px",
        marginBottom: "25px",
      }}
    >
      Based on weeks where both players have ESPN scoring data.
    </p>

    <div
      style={{
        display: "grid",
        gridTemplateColumns:
          "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
        gap: "15px",
      }}
    >
      {[
        {
          title: "🏆 Weekly Record",
          value: `${headToHead.firstWins}-${headToHead.secondWins}`,
          detail: `${first.name} wins - ${second.name} wins`,
        },
        {
          title: "🤝 Tied Weeks",
          value: `${headToHead.ties}`,
          detail: "Equal actual fantasy scores",
        },
        {
          title: "🔥 Average Winning Margin",
          value:
            headToHead.averageWinningMargin !== null
              ? `${headToHead.averageWinningMargin.toFixed(2)} PTS`
              : "N/A",
          detail: "Average margin in decided weeks",
        },
        {
          title: "📊 Total Scoring Advantage",
          value:
            `${Math.abs(
              headToHead.totalDifference
            ).toFixed(2)} PTS`,
          detail:
            headToHead.completedWeeks === 0
              ? "No comparable actual weeks"
              : headToHead.totalDifference > 0
                ? `${first.name} leads`
                : headToHead.totalDifference < 0
                  ? `${second.name} leads`
                  : "Both players are tied",
        },
        {
          title: "🏥 Injury-Adjusted Record",
          value:
            `${headToHead.adjustedFirstWins}-${headToHead.adjustedSecondWins}` +
            (headToHead.adjustedTies > 0
              ? ` (${headToHead.adjustedTies} ties)`
              : ""),
          detail:
  `${headToHead.adjustedWeeks} comparable weeks • ` +
  `${headToHead.excludedWeeks} excluded`,
        },
        {
          title: "🔮 Projected Weekly Record",
          value:
            `${headToHead.firstProjectedWins}-${headToHead.secondProjectedWins}` +
            (headToHead.projectedTies > 0
              ? ` (${headToHead.projectedTies} ties)`
              : ""),
          detail:
            `${headToHead.projectedWeeks} comparable projected weeks`,
        },
      ].map((stat) => (
        <div
          key={stat.title}
          style={{
            backgroundColor: "#0f172a",
            padding: "20px",
            borderRadius: "12px",
            border: "1px solid #334155",
          }}
        >
          <h3
            style={{
              fontSize: "16px",
              color: "#94a3b8",
              marginBottom: "12px",
            }}
          >
            {stat.title}
          </h3>

          <p
            style={{
              fontSize: "25px",
              fontWeight: "bold",
              color: "#22c55e",
            }}
          >
            {stat.value}
          </p>

          <p
            style={{
              fontSize: "13px",
              color: "#94a3b8",
              marginTop: "8px",
            }}
          >
            {stat.detail}
          </p>
        </div>
      ))}
    </div>

    <p
      style={{
        color: "#94a3b8",
        fontSize: "13px",
        marginTop: "20px",
      }}
    >
      Actual and projected results are calculated separately.
      Injury-adjusted records exclude manually confirmed
      missed weeks. Projected wins are not guaranteed.
    </p>
  </section>
)}
        </section>
      )}
    </main>
  );
}