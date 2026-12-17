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

type Player = {
  id: number;
  name: string;
  position: string;
  lineupSlot: string;
  fantasyPoints: number | null;
  nflTeamId: number | null;
};

function TeamProfileContent() {
  const params = useParams<{ id: string }>();
  const teamId = Number(params.id);

  const [team, setTeam] = useState<TeamInfo | null>(null);
  const [stats, setStats] = useState<TeamStats | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadProfile() {
      setLoading(true);
      setError("");

      try {
        const [teamsRes, statsRes, rosterRes] =
          await Promise.all([
            fetch("/api/teams", {
              signal: controller.signal,
              cache: "no-store",
            }),
            fetch("/api/league", {
              signal: controller.signal,
              cache: "no-store",
            }),
            fetch(`/api/roster/${teamId}`, {
              signal: controller.signal,
              cache: "no-store",
            }),
          ]);

        if (!teamsRes.ok || !statsRes.ok) {
          throw new Error("Unable to load team");
        }

        const teams = await teamsRes.json();
        const standings = await statsRes.json();

        if (
          !Array.isArray(teams) ||
          !Array.isArray(standings)
        ) {
          throw new Error("Invalid team data");
        }

        const selectedTeam = teams.find(
          (t: TeamInfo) => t.id === teamId
        );

        const selectedStats = standings.find(
          (t: TeamStats) => t.id === teamId
        );

        if (!selectedTeam || !selectedStats) {
          throw new Error("Team not found");
        }

        let rosterPlayers: Player[] = [];

        if (rosterRes.ok) {
          const rosterData = await rosterRes.json();

          if (Array.isArray(rosterData.players)) {
            rosterPlayers = rosterData.players;
          }
        }

        if (!controller.signal.aborted) {
          setTeam(selectedTeam);
          setStats(selectedStats);
          setPlayers(rosterPlayers);
        }
      } catch {
        if (!controller.signal.aborted) {
          setError("Unable to load team profile.");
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

  const starters = players.filter(
    (p) =>
      p.lineupSlot !== "Bench" &&
      p.lineupSlot !== "IR"
  );

  const bench = players.filter(
    (p) =>
      p.lineupSlot === "Bench" ||
      p.lineupSlot === "IR"
  );

  const renderPlayers = (list: Player[]) =>
  list.map((player, index) => (
    <div
      key={`${player.id ?? "unknown"}-${index}`}
      style={{
        padding: "15px",
        marginBottom: "10px",
        backgroundColor: "#0f172a",
        borderRadius: "8px",
        border: "1px solid #334155",
      }}
    >
      <h3>🏈 {player.name}</h3>

      <p>Position: {player.position}</p>

      <p>Lineup Slot: {player.lineupSlot}</p>

      <p
        style={{
          color: "#22c55e",
          fontWeight: "bold",
          marginTop: "8px",
        }}
      >
        🔥 Season Fantasy Points:{" "}
        {typeof player.fantasyPoints === "number"
          ? player.fantasyPoints.toFixed(2)
          : "N/A"}
      </p>
    </div>
  ));

  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        <Link href="/Teams">← Back to Teams</Link>

        {loading && <p>Loading team profile...</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && team && stats && (
          <>
            <h1>🏈 {team.name}</h1>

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
              <p>
                {(
                  stats.pointsFor /
                  Math.max(
                    1,
                    stats.wins + stats.losses + stats.ties
                  )
                ).toFixed(2)}
              </p>
            </div>

            <div className="card">
              <h2>🏆 ESPN Playoff Seed</h2>
              <p>{stats.rank ?? "Unavailable"}</p>
            </div>

            <h1 style={{ marginTop: "35px" }}>
              🏈 Team Roster
            </h1>

            {players.length === 0 ? (
              <p>
                No roster information available.
              </p>
            ) : (
              <>
                <div className="card">
                  <h2>⭐ Starting Lineup</h2>
                  {renderPlayers(starters)}
                </div>

                <div className="card">
                  <h2>🪑 Bench & Injured Reserve</h2>
                  {renderPlayers(bench)}
                </div>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}export default function TeamProfilePage() {
  return (
    <Suspense fallback={<p>Loading team profile...</p>}>
      <TeamProfileContent />
    </Suspense>
  );
}