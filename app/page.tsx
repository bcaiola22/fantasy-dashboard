"use client";

import { useEffect, useState } from "react";
import NavBar from "./Components/NavBar";
import ThisWeekInHistory from "./Components/ThisWeekInHistory";
import PlayoffBracket from "./Components/PlayoffBracket";
import ScoreTicker from "./Components/ScoreTicker";

type Team = {
  id: number;
  rank: number;
  team: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
};

type Dashboard = {
  leagueName: string;
  leader: string;
  leaderRecord: string;
  mostPointsTeam: string;
  mostPoints: number;
  powerLeader: string;
  powerScore: number;
  teams: number;
};

export default function Home() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      try {
        const response = await fetch("/api/league", {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Unable to load league data");
        }

        const data: unknown = await response.json();

        if (!Array.isArray(data) || data.length === 0) {
          throw new Error("No league teams found");
        }

        const teams = data as Team[];

        const standings = [...teams].sort(
          (a, b) =>
            (Number(a.rank) || 999) -
              (Number(b.rank) || 999) ||
            Number(b.wins) - Number(a.wins)
        );

        const leader = standings[0];

        const highestScoring = [...teams].sort(
          (a, b) =>
            Number(b.pointsFor) - Number(a.pointsFor)
        )[0];

        const maxPoints = Math.max(
          0,
          ...teams.map((team) => Number(team.pointsFor) || 0)
        );

        const powerRankings = teams
          .map((team) => {
            const wins = Number(team.wins) || 0;
            const losses = Number(team.losses) || 0;
            const ties = Number(team.ties) || 0;
            const points = Number(team.pointsFor) || 0;

            const games = wins + losses + ties;

            const winPercentage =
              games > 0
                ? (wins + ties * 0.5) / games
                : 0;

            const pointsScore =
              maxPoints > 0 ? points / maxPoints : 0;

            const powerScore =
              winPercentage * 50 +
              pointsScore * 50;

            return {
              ...team,
              powerScore,
            };
          })
          .sort(
            (a, b) =>
              b.powerScore - a.powerScore ||
              b.pointsFor - a.pointsFor ||
              a.id - b.id
          );

        const powerLeader = powerRankings[0];

        if (!controller.signal.aborted) {
          setDashboard({
            leagueName: "PJP BOYS",
            leader: leader.team,
            leaderRecord: `${leader.wins}-${leader.losses}`,
            mostPointsTeam: highestScoring.team,
            mostPoints: highestScoring.pointsFor,
            powerLeader: powerLeader.team,
            powerScore: powerLeader.powerScore,
            teams: teams.length,
          });
        }
      } catch {
        if (!controller.signal.aborted) {
          setError("Could not load dashboard information.");
        }
      }
    }

    loadDashboard();

    return () => controller.abort();
  }, []);

  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        {error && <p role="alert">{error}</p>}

        {!dashboard && !error && (
          <p>Loading dashboard...</p>
        )}

        {dashboard && (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
  {/* ⬇️ your existing PJP BOYS heading stays here, unchanged */}
  <h1>🏈 PJP BOYS</h1>
  <ScoreTicker />
</div>

                        <div className="jumbo-board">
              <div className="jumbo-tile">
                <div className="jumbo-label">🏆 League Leader</div>
                <div className="jumbo-num">{dashboard.leaderRecord}</div>
                <div className="jumbo-team">{dashboard.leader}</div>
              </div>

              <div className="jumbo-tile">
                <div className="jumbo-label">🔥 Most Points</div>
                <div className="jumbo-num">
                  {Number(dashboard.mostPoints).toLocaleString(undefined, { maximumFractionDigits: 1 })}
                </div>
                <div className="jumbo-team">{dashboard.mostPointsTeam}</div>
              </div>

              <div className="jumbo-tile">
                <div className="jumbo-label">📈 Power Rankings Leader</div>
                <div className="jumbo-num">{dashboard.powerScore.toFixed(1)}</div>
                <div className="jumbo-team">{dashboard.powerLeader}</div>
              </div>

              <div className="jumbo-tile">
                <div className="jumbo-label">👥 Teams</div>
                <div className="jumbo-num">{dashboard.teams}</div>
                <div className="jumbo-team">PJP BOYS League</div>
              </div>
            </div>
          </>
        )}
        <PlayoffBracket />
                <ThisWeekInHistory />
      </main>
    </>
  );
}