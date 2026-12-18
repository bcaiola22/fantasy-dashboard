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
  seasonPoints: number | null;
  weeklyStats: WeeklyStat[];
};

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
          <div style={{ marginTop: "30px" }}>
            <h1>🏈 {player.name}</h1>
            <p>2026 Fantasy Football Season</p>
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

            <h1 style={{ color: "#22c55e" }}>
              {player.seasonPoints !== null
                ? player.seasonPoints.toFixed(2)
                : "N/A"}
            </h1>
          </div>

          <div
            style={{
              background: "#1e293b",
              borderRadius: "12px",
              padding: "20px",
              marginTop: "20px",
            }}
          >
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