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

const CLOSE_GAME = 10; // only "edged" if decided by less than this

const clean = (s: string) => (s ?? "").trim();
const sameGame = (a: Game | null, b: Game | null) =>
  !!a && !!b && clean(a.winner) === clean(b.winner) && clean(a.loser) === clean(b.loser);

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
    background: "linear-gradient(180deg, #0b1220, #05080f)",
    color: "#facc15",
    border: "1px solid rgba(250, 204, 21, 0.4)",
    borderRadius: "8px",
    padding: "6px 14px",
    fontSize: "18px",
    cursor: "pointer",
    boxShadow: "0 0 10px rgba(250, 204, 21, 0.15)",
  };

  return (
    <section
      style={{
        background: "linear-gradient(180deg, rgba(11,18,32,0.92), rgba(5,8,15,0.92))",
        border: "1px solid rgba(250, 204, 21, 0.3)",
        boxShadow: "0 0 24px rgba(250, 204, 21, 0.08)",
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
          <strong
            style={{
              fontFamily: '"DotGothic16", monospace',
              color: "#facc15",
              fontSize: "20px",
              textShadow: "0 0 8px rgba(250,204,21,0.7)",
              minWidth: 90,
              textAlign: "center",
            }}
          >
            WEEK {week}
          </strong>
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
        <div style={{ display: "grid", gap: "14px", marginTop: "20px" }}>
          {data.seasons.map((s) => {
            const color = phaseColors[s.phase] ?? "#94a3b8";
            const champ = s.champion;

            // Don't repeat the title game in the other lines
            const champTeams = champ ? [clean(champ.winner), clean(champ.loser)] : [];
            const showTop = s.topScore && !champTeams.includes(clean(s.topScore.team));
            const showLow = s.lowScore && !champTeams.includes(clean(s.lowScore.team));
            const showBlowout = s.blowout && !sameGame(s.blowout, champ);
            const showClosest =
              s.closest &&
              s.closest.margin < CLOSE_GAME &&
              !sameGame(s.closest, champ) &&
              !sameGame(s.closest, s.blowout);

            return (
              <div
                key={s.year}
                style={{
                  background: "rgba(2, 6, 14, 0.75)",
                  borderRadius: "12px",
                  padding: "16px 18px",
                  borderLeft: `4px solid ${color}`,
                  boxShadow: `inset 4px 0 14px -8px ${color}`,
                }}
              >
                <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
                  <strong
                    style={{
                      fontFamily: '"Oswald", sans-serif',
                      fontSize: "22px",
                      letterSpacing: "1px",
                    }}
                  >
                    {s.year}
                  </strong>
                  <span
                    style={{
                      color,
                      fontSize: "12px",
                      fontWeight: "bold",
                      textTransform: "uppercase",
                      letterSpacing: "1.5px",
                      border: `1px solid ${color}`,
                      borderRadius: "999px",
                      padding: "2px 10px",
                    }}
                  >
                    {s.phase === "Championship Week" ? "🏆 " : ""}
                    {s.phase}
                  </span>
                </div>

                {s.phase === "No Games" ? (
                  <p style={{ color: "#94a3b8", marginTop: "6px" }}>No games this week.</p>
                ) : (
                  <>
                    {champ && (
                      <div
                        style={{
                          marginTop: "12px",
                          padding: "14px 16px",
                          borderRadius: "10px",
                          textAlign: "center",
                          background:
                            "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.05) 1px, transparent 0) 0 0 / 6px 6px, linear-gradient(180deg, #0b1220, #05080f)",
                          border: "1px solid rgba(250, 204, 21, 0.35)",
                        }}
                      >
                        <div
                          style={{
                            fontFamily: '"Oswald", sans-serif',
                            textTransform: "uppercase",
                            letterSpacing: "2px",
                            fontSize: "13px",
                            color: "#94a3b8",
                          }}
                        >
                          🏆 {s.year} Champion
                        </div>
                        <div
                          style={{
                            fontFamily: '"Oswald", sans-serif',
                            fontSize: "22px",
                            color: "#facc15",
                            margin: "4px 0",
                          }}
                        >
                          {clean(champ.winner)}
                        </div>
                        <div
                          style={{
                            fontFamily: '"DotGothic16", monospace',
                            fontSize: "34px",
                            color: "#facc15",
                            textShadow:
                              "0 0 8px rgba(250,204,21,0.8), 0 0 22px rgba(250,160,21,0.45)",
                          }}
                        >
                          {champ.score}
                        </div>
                        <div style={{ color: "#94a3b8", fontSize: "14px" }}>
                          over {clean(champ.loser)}
                        </div>
                      </div>
                    )}

                    <div style={{ marginTop: "10px", lineHeight: 1.7 }}>
                      {showTop && (
                        <p>
                          🔥 <strong>{clean(s.topScore!.team)}</strong> put up{" "}
                          {s.topScore!.points.toFixed(2)}
                        </p>
                      )}
                      {showLow && (
                        <p>
                          🧊 <strong>{clean(s.lowScore!.team)}</strong> managed only{" "}
                          {s.lowScore!.points.toFixed(2)}
                        </p>
                      )}
                      {showBlowout && (
                        <p>
                          💥 {clean(s.blowout!.winner)} crushed {clean(s.blowout!.loser)} by{" "}
                          {s.blowout!.margin.toFixed(2)}
                        </p>
                      )}
                      {showClosest && (
                        <p>
                          😬 {clean(s.closest!.winner)} edged {clean(s.closest!.loser)} by{" "}
                          {s.closest!.margin.toFixed(2)}
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
               