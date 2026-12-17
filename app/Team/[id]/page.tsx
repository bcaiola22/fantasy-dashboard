"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import NavBar from "../../Components/NavBar";

type TeamInfo = {
  id: number;
  name: string;
  owner: string;
};

type TeamStats = {
  id: number;
  rank: number;
  team: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
};

function TeamProfileContent() {
  const params = useParams<{ id: string }>();
  const teamId = Number(params.id);

  const [team, setTeam] = useState<TeamInfo | null>(null);
  const [stats, setStats] = useState<TeamStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadProfile() {
      try {
        const [teamsResponse, statsResponse] =
          await Promise.all([
            fetch("/api/teams", {
              signal: controller.signal,
              cache: "no-store",
            }),
            fetch("/api/league", {
              signal: controller.signal,
              cache: "no-store",
            }),
          ]);

        if (!teamsResponse.ok || !statsResponse.ok) {
          throw new Error("Unable to load profile");
        }

        const teams: TeamInfo[] =
          await teamsResponse.json();

        const standings: TeamStats[] =
          await statsResponse.json();

        if (
          !Array.isArray(teams) ||
          !Array.isArray(standings)
        ) {
          throw new Error("Invalid profile data");
        }

        const selectedTeam = teams.find(
          (t) => t.id === teamId
        );

        const selectedStats = standings.find(
          (t) => t.id === teamId
        );

        if (!selectedTeam || !selectedStats) {
          throw new Error("Team not found");
        }

        if (!controller.signal.aborted) {
          setTeam(selectedTeam);
          setStats(selectedStats);
        }
      } catch {
        if (!controller.signal.aborted) {
          setError("Unable to load this team profile.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadProfile();

    return () => controller.abort();
  }, [teamId]);

  if (loading) {
    return <p>Loading team profile...</p>;
  }

  if (error) {
    return <p role="alert">{error}</p>;
  }

  if (!team || !stats) {
    return <p>Team not found.</p>;
  }

  const games =
    stats.wins + stats.losses + stats.ties;

  const averagePoints =
    games > 0 ? stats.pointsFor / games : 0;

  return (
    <>
      <Link href="/Teams">
        ← Back to Teams
      </Link>

      <h1 style={{ marginTop: "25px" }}>
        🏈 {team.name}
      </h1>

      <p>👤 Owner: {team.owner}</p>

      <div className="card">
        <h2>🏆 Season Record</h2>
        <p>
          {stats.wins}-{stats.losses}
          {stats.ties > 0 ? `-${stats.ties}` : ""}
        </p>
      </div>

      <div className="card">
        <h2>🔥 Points Scored</h2>
        <p>{stats.pointsFor.toFixed(2)}</p>
      </div>

      <div className="card">
        <h2>🛡️ Points Against</h2>
        <p>{stats.pointsAgainst.toFixed(2)}</p>
      </div>

      <div className="card">
        <h2>📊 Average Points Per Game</h2>
        <p>{averagePoints.toFixed(2)}</p>
      </div>

      <div className="card">
        <h2>🏆 ESPN Playoff Seed</h2>
        <p>{stats.rank ?? "Unavailable"}</p>
      </div>
    </>
  );
}

export default function TeamProfilePage() {
  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        <Suspense fallback={<p>Loading team...</p>}>
          <TeamProfileContent />
        </Suspense>
      </main>
    </>
  );
}