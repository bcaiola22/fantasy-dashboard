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
  seasonPoints: number | null;
  weeklyStats: WeeklyStat[];
};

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
          </p>
        </section>
      )}
    </main>
  );
}