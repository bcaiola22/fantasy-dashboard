"use client";

import { useEffect, useState } from "react";
import NavBar from "../Components/NavBar";

export default function TeamsPage() {
  const [teams, setTeams] = useState<any[]>([]);

  useEffect(() => {
    async function loadTeams() {
      const res = await fetch("/api/teams");
      const data = await res.json();
      setTeams(data);
    }

    loadTeams();
  }, []);

  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        <h1>👥 Teams</h1>

        {teams.map((team) => (
          <div className="card" key={team.id}>
            <h3>{team.name}</h3>
            <p>Owner: {team.owner}</p>
          </div>
        ))}
      </main>
    </>
  );
}