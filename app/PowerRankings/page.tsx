"use client";

import { useEffect, useState } from "react";
import NavBar from "../Components/NavBar";

type Team = {
  id: number;
  team: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
};

type RankedTeam = Team & {
  rank: number;
  powerScore: number;
  winPercentage: number;
};

export default function PowerRankingsPage() {
  const [rankings, setRankings] = useState<RankedTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadRankings() {
      try {
        const res = await fetch("/api/league", {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!res.ok) {
          throw new Error("Could not load league standings.");
        }

        const data: unknown = await res.json();

        if (!Array.isArray(data)) {
          throw new Error("Unexpected league data.");
        }

        const teams = data as Team[];

        const maxPoints = Math.max(
          0,
          ...teams.map((team) => Number(team.pointsFor) || 0)
        );

        const calculated = teams.map((team) => {
          const wins = Number(team.wins) || 0;
          const losses = Number(team.losses) || 0;
          const ties = Number(team.ties) || 0;
          const pointsFor = Number(team.pointsFor) || 0;

          const games = wins + losses + ties;

          const winPercentage =
            games > 0
              ? (wins + ties * 0.5) / games
              : 0;

          const pointsScore =
            maxPoints > 0
              ? pointsFor / maxPoints
              : 0;

          const powerScore =
            winPercentage * 50 +
            pointsScore * 50;

          return {
            ...team,
            rank: 0,
            winPercentage,
            powerScore,
          };
        });

        calculated.sort(
          (a, b) =>
            b.powerScore - a.powerScore ||
            b.pointsFor - a.pointsFor ||
            a.id - b.id
        );

        const ranked = calculated.map((team, index) => ({
          ...team,
          rank: index + 1,
        }));

        if (!controller.signal.aborted) {
          setRankings(ranked);
        }
      } catch {
        if (!controller.signal.aborted) {
          setError("Unable to load power rankings.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadRankings();

    return () => controller.abort();
  }, []);

  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        <h1>📈 PJP BOYS Power Rankings</h1>

        <p style={{ marginBottom: "25px" }}>
          Rankings based on winning percentage and total points scored.
        </p>

        {loading && <p>Loading power rankings...</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && rankings.length === 0 && (
          <p>No team data available.</p>
        )}

        {rankings.map((team) => (
          <div
            className="card"
            key={team.id}
            style={{
              padding: "20px",
              marginBottom: "15px",
              borderRadius: "10px",
            }}
          >
            <h2>
              {team.rank === 1 ? "🥇" : ""}
              {team.rank === 2 ? "🥈" : ""}
              {team.rank === 3 ? "🥉" : ""}
              #{team.rank} - {team.team}
            </h2>

            <p>
              🏆 Record: {team.wins}-{team.losses}
              {team.ties > 0 ? `-${team.ties}` : ""}
            </p>

            <p>
              🔥 Total Points: {team.pointsFor.toFixed(2)}
            </p>

            <p>
              📊 Win Percentage:{" "}
              {(team.winPercentage * 100).toFixed(1)}%
            </p>

            <h3>
              ⚡ Power Score: {team.powerScore.toFixed(1)}
            </h3>
          </div>
        ))}
      </main>
    </>
  );
}
