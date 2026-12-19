"use client";

import { useEffect, useState } from "react";

type Score = { team: string; manager: string; points: number };
type Game = { winner: string; loser: string; margin: number; score: string };

type Season = {
  year: number;
  phase: string;
  topScore: Score | null;
  lowScore: Score | null;
  blowout: Game | null;
  closest: Game | null;
  champion: Game | null;
};

type HistoryData = { week: number; seasons: Season[] };

const phaseColors: Record<string, string> = {
  "Championship Week": "#facc15",
  Playoffs: "#22c55e",
  "Regular Season": "#94a3b8",
  "No Games": "#475569",
};

export default function ThisWeekInHistory() {
  const [requestedWeek, setRequestedWeek] = useState<number | null>(null);
  const [data, setData] = useState<HistoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");

    fetch(requestedWeek ? `/api/history?week=${requestedWeek}` : "/api/history", {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((d: HistoryData) => setData(d))
      .catch(() => {
        if (!controller.signal.aborted) setError("Unable to load league history.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [requestedWeek]);

  const week = data?.week ?? requestedWeek ?? 1;

  const arrowStyle = {
    backgroundColor: "#334155",
    color: "white",
    border: "1px solid #475569",
    borderRadius: "8px",
    padding: "6px 14px",
    fontSize: "18px",
    cursor: "pointer",
  };

  return (
    <section
      style={{
        backgroundColor: "#1e293b",
        border: "1px solid #a78bfa",
        borderRadius: "15px",
        padding: "25px",
        marginTop: "30px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <h2>📜 This Week in PJP BOYS History</h2>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            style={arrowStyle}
            disabled={loading || week <= 1}
            onClick={() => setRequestedWeek(week - 1)}
            aria-label="Previous week"
          >
            ◀
          </button>
          <strong>Week {week}</strong>
          <button
            style={arrowStyle}
            disabled={loading || week >= 17}
            onClick={() => setRequestedWeek(week + 1)}
            aria-label="Next week"
          >
            ▶
          </button>
        </div>
      </div>

      {loading && <p style={{ marginTop: "15px" }}>Digging through the archives...</p>}
      {error && <p role="alert">{error}</p>}

      {!loading && data && (
        <div style={{ display: "grid", gap: "12px", marginTop: "20px" }}>
          {data.seasons.map((s) => (
            <div
              key={s.year}
              style={{
                backgroundColor: "#0f172a",
                borderRadius: "12px",
                padding: "15px 18px",
                borderLeft: `4px solid ${phaseColors[s.phase] ?? "#94a3b8"}`,
              }}
            >
              <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
                <strong style={{ fontSize: "20px" }}>{s.year}</strong>
                <span
                  style={{
                    color: phaseColors[s.phase] ?? "#94a3b8",
                    fontSize: "14px",
                    fontWeight: "bold",
                  }}
                >
                  {s.phase === "Championship Week" ? "🏆 " : ""}
                  {s.phase}
                </span>
              </div>

              {s.phase === "No Games" ? (
                <p style={{ color: "#94a3b8", marginTop: "6px" }}>No games this week.</p>
              ) : (
                <div style={{ marginTop: "8px", lineHeight: 1.7 }}>
                  {s.champion && (
                    <p style={{ color: "#facc15", fontWeight: "bold" }}>
                      🏆 {s.champion.winner} won the title over {s.champion.loser},{" "}
                      {s.champion.score}
                    </p>
                  )}
                  {s.topScore && (
                    <p>
                      🔥 <strong>{s.topScore.team}</strong> put up{" "}
                      {s.topScore.points.toFixed(2)}
                    </p>
                  )}
                  {s.lowScore && (
                    <p>
                      🧊 <strong>{s.lowScore.team}</strong> managed only{" "}
                      {s.lowScore.points.toFixed(2)}
                    </p>
                  )}
                  {s.blowout && (
                    <p>
                      💥 {s.blowout.winner} crushed {s.blowout.loser} by{" "}
                      {s.blowout.margin.toFixed(2)}
                    </p>
                  )}
                  {s.closest && s.closest !== s.blowout && (
                    <p>
                      😱 {s.closest.winner} edged {s.closest.loser} by{" "}
                      {s.closest.margin.toFixed(2)}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}