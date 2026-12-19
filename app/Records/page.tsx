"use client";

import { useEffect, useState } from "react";
import NavBar from "../Components/NavBar";

type WeeklyRecord = {
  teamId: number;
  team: string;
  week: number;
  points: number;
};

type RecordsData = {
  season: number;
  completedMatchups: number;
  highestWeeklyScore: WeeklyRecord | null;
  lowestWeeklyScore: WeeklyRecord | null;
};

export default function RecordsPage() {
  const [records, setRecords] = useState<RecordsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadRecords() {
      try {
        const response = await fetch("/api/records", {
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
  }, []);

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
          2026 Fantasy Football Season
        </p>

        {loading && <p>Loading league records...</p>}

        {error && <p role="alert">{error}</p>}

        {records && (
          <>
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
                Completed Matchups:{" "}
                <strong>{records.completedMatchups}</strong>
              </p>

              <p
                style={{
                  color: "#94a3b8",
                  marginTop: "10px",
                }}
              >
                Records are calculated from ESPN matchup
                data for the 2026 season.
              </p>
            </div>
          </>
        )}
      </main>
    </>
  );
}