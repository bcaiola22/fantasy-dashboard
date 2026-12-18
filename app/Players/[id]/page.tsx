"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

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
  return (
    <main
      style={{
        padding: "30px",
        maxWidth: "1100px",
        margin: "auto",
      }}
    >
      <Link href="/Teams">← Back to Teams</Link>

      {loading && <p>Loading player statistics...</p>}

      {error && <p role="alert">{error}</p>}

      {!loading && player && (
        <>
          <div
  style={{
    display: "flex",
    alignItems: "center",
    gap: "25px",
    backgroundColor: "#1e293b",
    padding: "25px",
    borderRadius: "15px",
    marginTop: "30px",
    flexWrap: "wrap",
  }}
>
  <PlayerPhoto key={player.id} player={player} />

  <div style={{ flex: "1 1 180px" }}>
    <h1
      style={{
        fontSize: "32px",
        marginBottom: "10px",
      }}
    >
      {player.name}
    </h1>

    <p
      style={{
        color: "#94a3b8",
        fontSize: "18px",
      }}
    >
      🏟️{" "}
      {nflTeams[player.nflTeamId ?? -1]?.name ??
        "NFL Team Unavailable"}
    </p>

    <p style={{ marginTop: "8px" }}>
      🏈 Position:{" "}
      <strong>
        {positions[player.positionId ?? -1] ?? "Other"}
      </strong>
    </p>

    <p
      style={{
        color: "#94a3b8",
        marginTop: "8px",
      }}
    >
      2026 Fantasy Football Season
    </p>
  </div>

  {nflTeams[player.nflTeamId ?? -1] && (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://a.espncdn.com/i/teamlogos/nfl/500/${
        nflTeams[player.nflTeamId ?? -1].abbreviation
      }.png`}
      alt="NFL Team Logo"
      width={75}
      height={75}
      style={{
        width: "75px",
        height: "75px",
        objectFit: "contain",
      }}
    />
  )}
</div>

          <div
            style={{
              background: "#1e293b",
              borderRadius: "12px",
              padding: "20px",
              marginTop: "25px",
            }}
          >
            <h2>🔥 Season Fantasy Points</h2>
<h1
  style={{
    color: "#22c55e",
    fontSize: "36px",
    marginTop: "10px",
    marginBottom: "20px",
  }}
>
  {player.seasonPoints !== null
    ? player.seasonPoints.toFixed(2)
    : "N/A"}
</h1>
            {/* Advanced Player Statistics */}
<section
  style={{
    marginTop: "25px",
    marginBottom: "25px",
  }}
>
  <h2 style={{ marginBottom: "20px" }}>
    📊 Advanced Player Analytics
  </h2>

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
        title: "🏆 Best Week",
        value: bestWeek
          ? `${bestWeek.points.toFixed(2)} PTS`
          : "N/A",
        detail: bestWeek
          ? `Week ${bestWeek.week}`
          : "No actual scores",
      },
      {
        title: "📉 Worst Week",
        value: worstWeek
          ? `${worstWeek.points.toFixed(2)} PTS`
          : "N/A",
        detail: worstWeek
          ? `Week ${worstWeek.week}`
          : "No actual scores",
      },
      {
        title: "📊 Average Points",
        value:
          average !== null
            ? `${average.toFixed(2)} PTS`
            : "N/A",
        detail: "Per recorded actual week",
      },
      {
        title: "🎯 Consistency",
        value: consistency,
        detail:
          standardDeviation !== null
            ? `Std. Dev: ${standardDeviation.toFixed(2)}`
            : "No actual scores",
      },
      {
        title: "🏈 Recorded Weeks",
        value: `${recordedWeeks}`,
        detail: "Weeks with actual scores",
      },
      {
        title: "🔮 Future Projections",
        value: projectedWeeks
          ? `${projectedPoints.toFixed(2)} PTS`
          : "N/A",
        detail: `${projectedWeeks} projected weeks`,
      },
    ].map((stat) => (
      <div
        key={stat.title}
        style={{
          padding: "22px",
          backgroundColor: "#1e293b",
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
            overflowWrap: "anywhere",
          }}
        >
          {stat.value}
        </p>

        <p
          style={{
            fontSize: "13px",
            marginTop: "8px",
            color: "#94a3b8",
          }}
        >
          {stat.detail}
        </p>
      </div>
    ))}
  </div>
</section>
          
            <h2>📊 Weekly Performance</h2>
{/* Weekly fantasy points chart */}
<div
  style={{
    backgroundColor: "#0f172a",
    borderRadius: "12px",
    padding: "20px",
    marginTop: "20px",
    marginBottom: "25px",
  }}
>
  <h3 style={{ marginBottom: "10px" }}>
    📈 Season Scoring Chart
  </h3>

  <div
    style={{
      display: "flex",
      gap: "20px",
      flexWrap: "wrap",
      marginBottom: "20px",
      fontSize: "14px",
    }}
  >
    <span style={{ color: "#22c55e" }}>
      ● Actual Points
    </span>

    <span style={{ color: "#60a5fa" }}>
      ● Projected Points
    </span>

    <span style={{ color: "#94a3b8" }}>
      ● Unavailable
    </span>
  </div>

  <div
    style={{
      overflowX: "auto",
      paddingBottom: "10px",
    }}
  >
    <div
      style={{
        display: "flex",
        gap: "8px",
        minWidth: "900px",
        alignItems: "flex-end",
      }}
    >
      {displayWeeks.map((week) => {
        const hasPoints = week.points !== null;
        const points = week.points ?? 0;

        const color =
          week.type === "actual"
            ? "#22c55e"
            : week.type === "projected"
              ? "#60a5fa"
              : "#64748b";

        const positiveHeight =
          hasPoints && points > 0
            ? (points / chartMaxPositive) * 150
            : 0;

        const negativeHeight =
          hasPoints && points < 0
            ? (Math.abs(points) / chartMaxNegative) * 45
            : 0;

        return (
          <div
            key={week.week}
            title={`Week ${week.week}: ${
              hasPoints
                ? `${points.toFixed(2)} points (${week.type})`
                : "Unavailable"
            }`}
            aria-label={`Week ${week.week}: ${
              hasPoints
                ? `${points.toFixed(2)} fantasy points, ${week.type}`
                : "No data available"
            }`}
            style={{
              flex: "1 0 42px",
              textAlign: "center",
            }}
          >
            {/* Positive scoring area */}
            <div
              style={{
                height: "150px",
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  width: "75%",
                  height: `${positiveHeight}px`,
                  backgroundColor: color,
                  borderRadius: "5px 5px 0 0",
                }}
              />
            </div>

            {/* Zero baseline */}
            <div
              style={{
                height: "2px",
                backgroundColor: "#64748b",
              }}
            />

            {/* Negative scoring area */}
            <div
              style={{
                height: "45px",
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "center",
              }}
            >
              {negativeHeight > 0 ? (
                <div
                  style={{
                    width: "75%",
                    height: `${negativeHeight}px`,
                    backgroundColor: color,
                    borderRadius: "0 0 5px 5px",
                  }}
                />
              ) : !hasPoints ? (
                <span style={{ color: "#94a3b8" }}>
                  ·
                </span>
              ) : null}
            </div>

            <p
              style={{
                color: "#94a3b8",
                fontSize: "12px",
                marginTop: "6px",
              }}
            >
              W{week.week}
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
      marginTop: "12px",
    }}
  >
    Bar heights represent fantasy points. Hover over a bar
    to see its exact score. Scroll horizontally on smaller screens.
  </p>
</div>
            {weeks.length === 0 ? (
              <p>
                Weekly scoring data is not available from
                the current ESPN roster response.
              </p>
            ) : (
              <>
                {displayWeeks.map((stat) => {
  const isActual = stat.type === "actual";
  const isProjected = stat.type === "projected";

  const scoreColor = isActual
    ? "#22c55e"
    : isProjected
      ? "#60a5fa"
      : "#94a3b8";

  return (
    <div
      key={stat.week}
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "12px",
        padding: "15px",
        marginTop: "10px",
        background: "#0f172a",
        borderRadius: "8px",
        flexWrap: "wrap",
      }}
    >
      <span>Week {stat.week}</span>

      <div style={{ textAlign: "right" }}>
        <strong
          style={{
            color: scoreColor,
            fontSize: "18px",
          }}
        >
          {stat.points !== null
            ? `${stat.points.toFixed(2)} PTS`
            : "N/A"}
        </strong>

        <p
          style={{
            color: "#94a3b8",
            fontSize: "12px",
          }}
        >
          {isActual
            ? "✅ Actual"
            : isProjected
              ? "🔮 Projected"
              : "⏳ Not available"}
        </p>
      </div>
    </div>
  );
})}

                <div style={{ marginTop: "25px" }}>
                  <h3>🏆 Best Week</h3>

                  <p>
  {bestWeek
    ? `Week ${bestWeek.week}: ${bestWeek.points.toFixed(2)} points`
    : "No actual scores available"}
</p>

                  <h3 style={{ marginTop: "15px" }}>
                    📈 Average Per Recorded Week
                  </h3>

                  <p>
  {average !== null
    ? `${average.toFixed(2)} points`
    : "No actual scores available"}
</p>

                </div>
              </>
            )}
          </div>
        </>
      )}
    </main>
  );
}

export default function PlayerProfilePage() {
  return (
    <Suspense fallback={<p>Loading player profile...</p>}>
      <PlayerProfileContent />
    </Suspense>
  );
}