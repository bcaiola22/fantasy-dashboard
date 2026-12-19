"use client";

import { useEffect, useState } from "react";
import NavBar from "../Components/NavBar";

type WeeklyRecord = {
  teamId: number;
  team: string;
  week: number;
  points: number;
};

type MatchupRecord = {
  week: number;
  winner: string;
  loser: string;
  winningPoints: number;
  losingPoints: number;
  margin: number;
};

type SeasonRecord = {
  teamId: number;
  team: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  winPercentage: number;
};

type Champion = {
  team: string;
  runnerUp: string;
  championPoints: number;
  runnerUpPoints: number;
};

type RecordsData = {
  season: number;
  completedMatchups: number;
  playoffGamesPlayed: number;
  champion: Champion | null;

  highestWeeklyScore: WeeklyRecord | null;
  lowestWeeklyScore: WeeklyRecord | null;

  biggestBlowout: MatchupRecord | null;
  closestVictory: MatchupRecord | null;

  bestSeasonRecord: SeasonRecord | null;
  mostSeasonPoints: SeasonRecord | null;
};

export default function RecordsPage() {
  const [records, setRecords] = useState<RecordsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedYear, setSelectedYear] = useState(2026);
  const [seasons, setSeasons] = useState<number[]>([2026]);

  // Load the list of available seasons once.
  useEffect(() => {
    fetch("/api/seasons", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.seasons)) {
          setSeasons(
            data.seasons
              .filter((s: { available: boolean }) => s.available)
              .map((s: { year: number }) => s.year)
          );
        }
      })
      .catch(() => {
        // Keep 2026 if the season list fails to load.
      });
  }, []);
  useEffect(() => {
    const controller = new AbortController();

    async function loadRecords() {
            setLoading(true);
      setError("");
      setRecords(null);

      try {
        const response = await fetch(`/api/records?year=${selectedYear}`, {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Unable to retrieve league records");
        }

        const data: RecordsData = await response.json();

        if (!controller.signal.aborted) {
          setRecords(data);
        }
      } catch {
        if (!controller.signal.aborted) {
          setError("Unable to load league records.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadRecords();

        return () => controller.abort();
  }, [selectedYear]);

  const recordCard = (
    title: string,
    record: WeeklyRecord | null,
    color: string
  ) => (
    <div
      style={{
        backgroundColor: "#1e293b",
        padding: "30px",
        borderRadius: "15px",
        border: `1px solid ${color}`,
      }}
    >
      <h2>{title}</h2>

      {record ? (
        <>
          <h1
            style={{
              color,
              fontSize: "42px",
              marginTop: "15px",
            }}
          >
            {record.points.toFixed(2)}
          </h1>

          <h3 style={{ marginTop: "15px" }}>
            🏈 {record.team}
          </h3>

          <p style={{ color: "#94a3b8" }}>
            Week {record.week}
          </p>
        </>
      ) : (
        <p>No completed matchup data available.</p>
      )}
    </div>
  );

  return (
    <>
      <NavBar />

      <main
        style={{
          padding: "30px",
          maxWidth: "1200px",
          margin: "auto",
        }}
      >
        <h1>🏆 PJP BOYS League Records</h1>

                <p style={{ color: "#94a3b8" }}>
          {selectedYear} Fantasy Football Season
        </p>

        <label style={{ display: "block", marginTop: "15px" }}>
          <span style={{ marginRight: "10px" }}>📅 Season:</span>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            style={{
              backgroundColor: "#1e293b",
              color: "white",
              border: "1px solid #475569",
              borderRadius: "8px",
              padding: "8px 12px",
              fontSize: "16px",
            }}
          >
            {seasons.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>

        {loading && <p>Loading league records...</p>}

        {error && <p role="alert">{error}</p>}

        {records && (
          <>
                      <div
              style={{
                background: "linear-gradient(135deg, #78350f, #1e293b)",
                padding: "30px",
                borderRadius: "15px",
                border: "2px solid #facc15",
                marginTop: "30px",
                textAlign: "center",
              }}
            >
              <h2>🏆 {records.season} League Champion</h2>

              {records.champion ? (
                <>
                  <h1
                    style={{
                      color: "#facc15",
                      fontSize: "44px",
                      marginTop: "15px",
                    }}
                  >
                    {records.champion.team}
                  </h1>

                  <p style={{ marginTop: "10px", fontSize: "18px" }}>
                    Defeated <strong>{records.champion.runnerUp}</strong>{" "}
                    {records.champion.championPoints.toFixed(2)} –{" "}
                    {records.champion.runnerUpPoints.toFixed(2)}
                  </p>
                </>
              ) : (
                <p style={{ color: "#94a3b8", marginTop: "15px" }}>
                  Champion not decided yet.
                </p>
              )}
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
                gap: "20px",
                marginTop: "30px",
              }}
            >
              {recordCard(
                "🔥 Highest Weekly Score",
                records.highestWeeklyScore,
                "#22c55e"
              )}

              {recordCard(
                "🧊 Lowest Weekly Score",
                records.lowestWeeklyScore,
                "#60a5fa"
              )}
              {/* Biggest Blowout */}
<div
  style={{
    backgroundColor: "#1e293b",
    padding: "30px",
    borderRadius: "15px",
    border: "1px solid #f97316",
  }}
>
  <h2>💥 Biggest Blowout</h2>

  {records.biggestBlowout ? (
    <>
      <h1 style={{ color: "#f97316", marginTop: "15px" }}>
        {records.biggestBlowout.margin.toFixed(2)} PTS
      </h1>

      <h3 style={{ marginTop: "15px" }}>
        {records.biggestBlowout.winner}
      </h3>

      <p>Defeated {records.biggestBlowout.loser}</p>

      <p style={{ color: "#94a3b8" }}>
        Week {records.biggestBlowout.week}
      </p>
    </>
  ) : (
    <p>No completed matchup data available.</p>
  )}
</div>

{/* Closest Victory */}
<div
  style={{
    backgroundColor: "#1e293b",
    padding: "30px",
    borderRadius: "15px",
    border: "1px solid #eab308",
  }}
>
  <h2>😱 Closest Victory</h2>

  {records.closestVictory ? (
    <>
      <h1 style={{ color: "#eab308", marginTop: "15px" }}>
        {records.closestVictory.margin.toFixed(2)} PTS
      </h1>

      <h3 style={{ marginTop: "15px" }}>
        {records.closestVictory.winner}
      </h3>

      <p>Defeated {records.closestVictory.loser}</p>

      <p style={{ color: "#94a3b8" }}>
        Week {records.closestVictory.week}
      </p>
    </>
  ) : (
    <p>No completed matchup data available.</p>
  )}
</div>

{/* Best Season Record */}
<div
  style={{
    backgroundColor: "#1e293b",
    padding: "30px",
    borderRadius: "15px",
    border: "1px solid #a78bfa",
  }}
>
  <h2>🏆 Best Season Record</h2>

  {records.bestSeasonRecord ? (
    <>
      <h1 style={{ color: "#a78bfa", marginTop: "15px" }}>
        {records.bestSeasonRecord.wins}-
        {records.bestSeasonRecord.losses}
        {records.bestSeasonRecord.ties > 0
          ? `-${records.bestSeasonRecord.ties}`
          : ""}
      </h1>

      <h3 style={{ marginTop: "15px" }}>
        {records.bestSeasonRecord.team}
      </h3>

      <p style={{ color: "#94a3b8" }}>
        Winning Percentage:{" "}
        {(records.bestSeasonRecord.winPercentage * 100).toFixed(1)}%
      </p>
    </>
  ) : (
    <p>Season record unavailable.</p>
  )}
</div>

{/* Most Season Points */}
<div
  style={{
    backgroundColor: "#1e293b",
    padding: "30px",
    borderRadius: "15px",
    border: "1px solid #22c55e",
  }}
>
  <h2>🔥 Most Season Points</h2>

  {records.mostSeasonPoints ? (
    <>
      <h1 style={{ color: "#22c55e", marginTop: "15px" }}>
        {records.mostSeasonPoints.pointsFor.toFixed(2)}
      </h1>

      <h3 style={{ marginTop: "15px" }}>
        {records.mostSeasonPoints.team}
      </h3>
    </>
  ) : (
    <p>Season points unavailable.</p>
  )}
</div>
            </div>

            <div
              style={{
                backgroundColor: "#1e293b",
                padding: "25px",
                borderRadius: "12px",
                marginTop: "30px",
              }}
            >
              <h2>📊 Season Matchup Data</h2>

              <p style={{ marginTop: "10px" }}>
                                Regular Season Matchups:{" "}
                <strong>{records.completedMatchups}</strong>
              </p>

              <p style={{ marginTop: "10px" }}>
                Playoff Games:{" "}
                <strong>{records.playoffGamesPlayed}</strong>
              </p>

              <p
                style={{
                  color: "#94a3b8",
                  marginTop: "10px",
                }}
              >
                                Records use regular-season games only.
                Playoff and consolation games are excluded.
              </p>
            </div>
          </>
        )}
      </main>
    </>
  );
}