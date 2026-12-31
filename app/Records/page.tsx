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

  const fmtRecord = (r: SeasonRecord) =>
    `${r.wins}-${r.losses}${r.ties > 0 ? `-${r.ties}` : ""}`;

  type Tile = {
    tag: string;
    title: string;
    color: string;
    value: string | null;
    team?: string;
    detail?: string;
    week?: number;
  };

  const tiles: Tile[] = records
    ? [
        {
          tag: "🔥 HIGH",
          title: "Highest Weekly Score",
          color: "#22c55e",
          value: records.highestWeeklyScore?.points.toFixed(2) ?? null,
          team: records.highestWeeklyScore?.team,
          week: records.highestWeeklyScore?.week,
        },
        {
          tag: "🧊 LOW",
          title: "Lowest Weekly Score",
          color: "#60a5fa",
          value: records.lowestWeeklyScore?.points.toFixed(2) ?? null,
          team: records.lowestWeeklyScore?.team,
          week: records.lowestWeeklyScore?.week,
        },
        {
          tag: "💥 BLOWOUT",
          title: "Biggest Blowout",
          color: "#f97316",
          value: records.biggestBlowout
            ? `+${records.biggestBlowout.margin.toFixed(2)}`
            : null,
          team: records.biggestBlowout?.winner,
          detail: records.biggestBlowout
            ? `def. ${records.biggestBlowout.loser} · ${records.biggestBlowout.winningPoints.toFixed(2)}–${records.biggestBlowout.losingPoints.toFixed(2)}`
            : undefined,
          week: records.biggestBlowout?.week,
        },
        {
          tag: "😱 NAIL-BITER",
          title: "Closest Victory",
          color: "#facc15",
          value: records.closestVictory
            ? `+${records.closestVictory.margin.toFixed(2)}`
            : null,
          team: records.closestVictory?.winner,
          detail: records.closestVictory
            ? `def. ${records.closestVictory.loser} · ${records.closestVictory.winningPoints.toFixed(2)}–${records.closestVictory.losingPoints.toFixed(2)}`
            : undefined,
          week: records.closestVictory?.week,
        },
        {
          tag: "🏆 BEST",
          title: "Best Season Record",
          color: "#a78bfa",
          value: records.bestSeasonRecord
            ? fmtRecord(records.bestSeasonRecord)
            : null,
          team: records.bestSeasonRecord?.team,
          detail: records.bestSeasonRecord
            ? `Win %: ${(records.bestSeasonRecord.winPercentage * 100).toFixed(1)}%`
            : undefined,
        },
        {
          tag: "🔥 OFFENSE",
          title: "Most Season Points",
          color: "#22c55e",
          value: records.mostSeasonPoints?.pointsFor.toFixed(2) ?? null,
          team: records.mostSeasonPoints?.team,
          detail: records.mostSeasonPoints
            ? `Record: ${fmtRecord(records.mostSeasonPoints)}`
            : undefined,
        },
      ]
    : [];

  return (
    <>
      <NavBar />

      <style>{`
        .rc-panel {
          background:
            radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg, #0b1220, #04070d);
          border: 1px solid rgba(250,204,21,0.3);
          border-radius: 16px;
          box-shadow: inset 0 0 30px rgba(0,0,0,0.6);
          padding: 22px;
        }
        .rc-led {
          font-family: 'DotGothic16', monospace;
          letter-spacing: 2px;
        }
        .rc-dial {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 14px;
        }
        .rc-year {
          font-family: 'DotGothic16', monospace;
          font-size: 20px;
          letter-spacing: 2px;
          padding: 8px 16px;
          border-radius: 10px;
          border: 1px solid #334155;
          background: #04070d;
          color: #64748b;
          cursor: pointer;
          transition: all .15s;
        }
        .rc-year:hover { color: #facc15; border-color: rgba(250,204,21,0.5); }
        .rc-year.on {
          color: #facc15;
          border-color: #facc15;
          text-shadow: 0 0 10px rgba(250,204,21,0.8);
          box-shadow: 0 0 16px rgba(250,204,21,0.25), inset 0 0 12px rgba(250,204,21,0.12);
        }
        .rc-champ {
          margin-top: 26px;
          text-align: center;
          padding: 34px 22px;
          border: 2px solid #facc15;
          box-shadow: 0 0 30px rgba(250,204,21,0.2), inset 0 0 40px rgba(0,0,0,0.7);
          position: relative;
          overflow: hidden;
        }
        .rc-champ::before {
          content: "🏆";
          position: absolute;
          font-size: 220px;
          opacity: 0.06;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
          pointer-events: none;
        }
        .rc-label {
          font-family: 'Oswald', sans-serif;
          letter-spacing: 4px;
          font-size: 14px;
          color: #94a3b8;
          text-transform: uppercase;
        }
        .rc-champ-name {
          font-family: 'Oswald', sans-serif;
          font-size: clamp(30px, 5vw, 52px);
          color: #facc15;
          text-shadow: 0 0 18px rgba(250,204,21,0.7);
          margin: 10px 0 6px;
          text-transform: uppercase;
        }
        .rc-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
          gap: 18px;
          margin-top: 26px;
        }
        .rc-tile { position: relative; padding: 22px 22px 20px; }
        .rc-tag {
          display: inline-block;
          font-family: 'Oswald', sans-serif;
          font-size: 12px;
          letter-spacing: 2px;
          padding: 3px 10px;
          border-radius: 999px;
          border: 1px solid;
        }
        .rc-title {
          font-family: 'Oswald', sans-serif;
          font-size: 15px;
          letter-spacing: 3px;
          color: #94a3b8;
          text-transform: uppercase;
          margin-top: 12px;
        }
        .rc-value {
          font-family: 'DotGothic16', monospace;
          font-size: 46px;
          margin: 8px 0 10px;
          line-height: 1.1;
        }
        .rc-team {
          font-family: 'Oswald', sans-serif;
          font-size: 20px;
          color: #f8fafc;
          text-transform: uppercase;
        }
        .rc-sub { color: #cbd5e1; font-size: 15px; margin-top: 2px; }
        .rc-week {
          position: absolute;
          top: 18px;
          right: 18px;
          font-family: 'DotGothic16', monospace;
          font-size: 13px;
          color: #64748b;
          border: 1px solid #1e293b;
          border-radius: 6px;
          padding: 2px 8px;
        }
        .rc-stats {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
          gap: 12px;
          margin-top: 14px;
        }
        .rc-stat {
          background: #04070d;
          border: 1px solid #1e293b;
          border-radius: 12px;
          padding: 14px;
          text-align: center;
        }
        .rc-stat .rc-led { font-size: 34px; }
      `}</style>

      <main style={{ padding: "30px", maxWidth: "1200px", margin: "auto" }}>
        <h1>🏆 PJP BOYS League Records</h1>
        <p style={{ color: "#94a3b8" }}>
          {selectedYear} Fantasy Football Season
        </p>

        <div className="rc-label" style={{ marginTop: "18px" }}>
          📅 Select Season
        </div>
        <div className="rc-dial">
          {seasons.map((year) => (
            <button
              key={year}
              className={`rc-year${year === selectedYear ? " on" : ""}`}
              onClick={() => setSelectedYear(year)}
            >
              {year}
            </button>
          ))}
        </div>

        {loading && (
          <p className="rc-led" style={{ color: "#facc15", marginTop: "24px" }}>
            LOADING RECORDS...
          </p>
        )}

        {error && <p role="alert">{error}</p>}

        {records && (
          <>
            <div className="rc-panel rc-champ">
              <div className="rc-label" style={{ color: "#facc15" }}>
                🏆 {records.season} League Champion
              </div>

              {records.champion ? (
                <>
                  <div className="rc-champ-name">
                    {records.champion.team.trim()}
                  </div>
                  <div className="rc-led" style={{ fontSize: "24px", color: "#22c55e" }}>
                    {records.champion.championPoints.toFixed(2)}
                    <span style={{ color: "#64748b" }}> – </span>
                    <span style={{ color: "#ef4444" }}>
                      {records.champion.runnerUpPoints.toFixed(2)}
                    </span>
                  </div>
                  <div className="rc-sub" style={{ marginTop: "6px" }}>
                    def. {records.champion.runnerUp.trim()} in the title game
                  </div>
                </>
              ) : (
                <div
                  className="rc-led"
                  style={{ fontSize: "26px", color: "#64748b", marginTop: "14px" }}
                >
                  TO BE DECIDED
                </div>
              )}
            </div>

            <div className="rc-grid">
              {tiles.map((t) => (
                <div
                  key={t.title}
                  className="rc-panel rc-tile"
                  style={{ borderColor: `${t.color}66` }}
                >
                  <span
                    className="rc-tag"
                    style={{
                      color: t.color,
                      borderColor: `${t.color}88`,
                      background: `${t.color}14`,
                    }}
                  >
                    {t.tag}
                  </span>

                  {t.week !== undefined && (
                    <span className="rc-week">WK {t.week}</span>
                  )}

                  <div className="rc-title">{t.title}</div>

                  {t.value ? (
                    <>
                      <div
                        className="rc-value"
                        style={{
                          color: t.color,
                          textShadow: `0 0 14px ${t.color}aa`,
                        }}
                      >
                        {t.value}
                      </div>
                      <div className="rc-team">{t.team?.trim()}</div>
                      {t.detail && <div className="rc-sub">{t.detail}</div>}
                    </>
                  ) : (
                    <p style={{ color: "#64748b", marginTop: "14px" }}>
                      No data available.
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="rc-panel" style={{ marginTop: "26px" }}>
              <h2 style={{ margin: 0 }}>📊 Season Matchup Data</h2>

              <div className="rc-stats">
                <div className="rc-stat">
                  <div className="rc-led" style={{ color: "#facc15" }}>
                    {records.completedMatchups}
                  </div>
                  <div className="rc-label">Regular Season Games</div>
                </div>
                <div className="rc-stat">
                  <div className="rc-led" style={{ color: "#22c55e" }}>
                    {records.playoffGamesPlayed}
                  </div>
                  <div className="rc-label">Playoff Games</div>
                </div>
                <div className="rc-stat">
                  <div className="rc-led" style={{ color: "#a78bfa" }}>
                    {seasons.length}
                  </div>
                  <div className="rc-label">Seasons On Record</div>
                </div>
              </div>

              <p style={{ color: "#64748b", marginTop: "14px", marginBottom: 0 }}>
                Records use regular-season games only. Playoff and consolation
                games are excluded.
              </p>
            </div>
          </>
        )}
      </main>
    </>
  );
}