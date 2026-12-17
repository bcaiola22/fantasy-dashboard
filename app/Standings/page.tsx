"use client";

import { useEffect, useState } from "react";
import NavBar from "../Components/NavBar";

export default function StandingsPage() {
  const [teams, setTeams] = useState<any[]>([]);

  useEffect(() => {
    async function loadData() {
      const res = await fetch("/api/league");
      const data = await res.json();
      setTeams(data);
    }

    loadData();
  }, []);

  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        <h1>🏆 League Standings</h1>

        {teams.map((team) => (
          <div
            key={team.rank}
            style={{
              border: "1px solid #ccc",
              padding: "15px",
              marginBottom: "10px",
              borderRadius: "10px",
              maxWidth: "500px",
            }}
          >
            <h3>
              #{team.rank} - {team.team}
            </h3>

            <p>Record: {team.record}</p>
            <p>Points: {Number(team.pointsFor).toFixed(2)}</p>
          </div>
        ))}
      </main>
    </>
  );
}