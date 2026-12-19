"use client";

import { useEffect, useState } from "react";
import NavBar from "../Components/NavBar";

type Champion = {
  year: number;
  team: string;
  manager: string;
  runnerUp: string;
  score: string;
};

type Standing = {
  ownerId: string;
  manager: string;
  latestTeam: string;
  seasons: number;
  wins: number;
  losses: number;
  ties: number;
  titles: number;
  finals: number;
  championYears: number[];
  winPercentage: number;
  pointsPerGame: number;
};

type ScoreRecord = { year: number; week: number; team: string; manager: string; points: number };
type MarginRecord = { year: number; week: number; winner: string; loser: string; margin: number; score: string };

type AllTimeData = {
  seasonsLoaded: number[];
  champions: Champion[];
  standings: Standing[];
  highestScore: ScoreRecord | null;
  lowestScore: ScoreRecord | null;
  biggestBlowout: MarginRecord | null;
  closestVictory: MarginRecord | null;
};

const card = (color: string) => ({
  backgroundColor: "#1e293b",
  padding: "25px",
  borderRadius: "15px",
  border: `1px solid ${color}`,
});

export default function RecordBookPage() {
  const [data, setData] = useState<AllTimeData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/alltime", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then(setData)
      .catch(() => setError("Unable to load the Record Book."));
  }, []);
  const MIN_SEASONS = 3;
  const qualified = data?.standings.filter((s) => s.seasons >= MIN_SEASONS) ?? [];
  const guests = data?.standings.filter((s) => s.seasons < MIN_SEASONS) ?? [];
  return (
    <>
      <NavBar />

      <main style={{ padding: "30px", maxWidth: "1200px", margin: "auto" }}>
        <h1>📖 PJP BOYS All-Time Record Book</h1>
        <p style={{ color: "#94a3b8" }}>
          {data
            ? `${Math.min(...data.seasonsLoaded)}–${Math.max(...data.seasonsLoaded)} · ${data.seasonsLoaded.length} seasons`
            : "Every season of PJP BOYS history"}
        </p>

        {!data && !error && <p>Loading league history... (this takes a few seconds)</p>}
        {error && <p role="alert">{error}</p>}

        {data && (
          <>
            {/* Championship Banners */}
            <h2 style={{ marginTop: "35px" }}>🏆 Championship Banners</h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 250px), 1fr))",
                gap: "15px",
                marginTop: "15px",
              }}
            >
              {data.champions.map((c) => (
                <div
                  key={c.year}
                  style={{
                    background: "linear-gradient(135deg, #78350f, #1e293b)",
                    border: "2px solid #facc15",
                    borderRadius: "15px",
                    padding: "20px",
                    textAlign: "center",
                  }}
                >
                  <p style={{ color: "#facc15", fontWeight: "bold", fontSize: "22px" }}>
                    {c.year}
                  </p>
                  <h3 style={{ marginTop: "8px" }}>{c.team}</h3>
                  <p style={{ color: "#cbd5e1" }}>{c.manager}</p>
                  <p style={{ color: "#94a3b8", marginTop: "8px", fontSize: "14px" }}>
                    def. {c.runnerUp}
                    <br />
                    {c.score}
                  </p>
                </div>
              ))}
            </div>

            {/* All-Time Records */}
            <h2 style={{ marginTop: "40px" }}>🔥 All-Time Records</h2>
            <p style={{ color: "#94a3b8" }}>Regular-season games only.</p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
                gap: "15px",
                marginTop: "15px",
              }}
            >
              <div style={card("#22c55e")}>
                <h3>🔥 Highest Score Ever</h3>
                {data.highestScore && (
                  <>
                    <h1 style={{ color: "#22c55e" }}>{data.highestScore.points.toFixed(2)}</h1>
                    <p>{data.highestScore.team}</p>
                    <p style={{ color: "#94a3b8" }}>
                      {data.highestScore.year} · Week {data.highestScore.week}
                    </p>
                  </>
                )}
              </div>

              <div style={card("#60a5fa")}>
                <h3>🧊 Lowest Score Ever</h3>
                {data.lowestScore && (
                  <>
                    <h1 style={{ color: "#60a5fa" }}>{data.lowestScore.points.toFixed(2)}</h1>
                    <p>{data.lowestScore.team}</p>
                    <p style={{ color: "#94a3b8" }}>
                      {data.lowestScore.year} · Week {data.lowestScore.week}
                    </p>
                  </>
                )}
              </div>

              <div style={card("#f97316")}>
                <h3>💥 Biggest Blowout Ever</h3>
                {data.biggestBlowout && (
                  <>
                    <h1 style={{ color: "#f97316" }}>{data.biggestBlowout.margin.toFixed(2)} PTS</h1>
                    <p>
                      {data.biggestBlowout.winner} def. {data.biggestBlowout.loser}
                    </p>
                    <p style={{ color: "#94a3b8" }}>
                      {data.biggestBlowout.score} · {data.biggestBlowout.year} Week{" "}
                      {data.biggestBlowout.week}
                    </p>
                  </>
                )}
              </div>

              <div style={card("#eab308")}>
                <h3>😱 Closest Win Ever</h3>
                {data.closestVictory && (
                  <>
                    <h1 style={{ color: "#eab308" }}>{data.closestVictory.margin.toFixed(2)} PTS</h1>
                    <p>
                      {data.closestVictory.winner} def. {data.closestVictory.loser}
                    </p>
                    <p style={{ color: "#94a3b8" }}>
                      {data.closestVictory.score} · {data.closestVictory.year} Week{" "}
                      {data.closestVictory.week}
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* All-Time Standings */}
            <h2 style={{ marginTop: "40px" }}>📈 All-Time Manager Standings</h2>
            <p style={{ color: "#94a3b8" }}>
                            Regular-season records, ranked by titles, then win %. Minimum 3 seasons.
            </p>
            <div style={{ overflowX: "auto", marginTop: "15px" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  backgroundColor: "#1e293b",
                  borderRadius: "12px",
                }}
              >
                <thead>
                  <tr style={{ color: "#94a3b8", textAlign: "left" }}>
                    {["#", "Manager", "Current Team", "Seasons", "Record", "Win %", "PPG", "🏆", "Finals"].map(
                      (h) => (
                        <th key={h} style={{ padding: "12px" }}>
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                {qualified.map((s, i) => (
                    <tr key={s.ownerId} style={{ borderTop: "1px solid #334155" }}>
                      <td style={{ padding: "12px" }}>{i + 1}</td>
                      <td style={{ padding: "12px", fontWeight: "bold" }}>{s.manager}</td>
                      <td style={{ padding: "12px" }}>{s.latestTeam}</td>
                      <td style={{ padding: "12px" }}>{s.seasons}</td>
                      <td style={{ padding: "12px" }}>
                        {s.wins}-{s.losses}
                        {s.ties > 0 ? `-${s.ties}` : ""}
                      </td>
                      <td style={{ padding: "12px" }}>{(s.winPercentage * 100).toFixed(1)}%</td>
                      <td style={{ padding: "12px" }}>{s.pointsPerGame.toFixed(1)}</td>
                      <td style={{ padding: "12px", color: "#facc15" }}>
                        {s.titles > 0 ? `${s.titles} (${s.championYears.join(", ")})` : "—"}
                      </td>
                      <td style={{ padding: "12px" }}>{s.finals}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
                        {guests.length > 0 && (
              <div style={{ ...card("#475569"), marginTop: "20px" }}>
                <h3>👋 Guest Appearances</h3>
                <p style={{ color: "#94a3b8", marginBottom: "10px" }}>
                  Managers with fewer than {MIN_SEASONS} seasons.
                </p>
                {guests.map((s) => (
                  <p key={s.ownerId} style={{ marginTop: "6px" }}>
                    <strong>{s.manager}</strong> ({s.latestTeam}) · {s.seasons}{" "}
                    {s.seasons === 1 ? "season" : "seasons"} · {s.wins}-{s.losses}
                    {s.ties > 0 ? `-${s.ties}` : ""} ·{" "}
                    {(s.winPercentage * 100).toFixed(1)}%
                  </p>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}