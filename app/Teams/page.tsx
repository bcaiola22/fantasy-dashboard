"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import NavBar from "../Components/NavBar";

type Team = {
  id: number;
  name: string;
  owner: string;
};

export default function TeamsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadTeams() {
      try {
        const res = await fetch("/api/teams", {
          cache: "no-store",
        });

        if (!res.ok) {
          throw new Error("Failed to load teams");
        }

        const data = await res.json();

        if (!Array.isArray(data)) {
          throw new Error("Invalid team data");
        }

        setTeams(data);
      } catch {
        setError("Unable to load teams.");
      } finally {
        setLoading(false);
      }
    }

    loadTeams();
  }, []);

  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        <h1>👥 PJP BOYS Teams</h1>

        <p style={{ marginBottom: "25px" }}>
          Select a team to view its profile.
        </p>

        {loading && <p>Loading teams...</p>}

        {error && <p role="alert">{error}</p>}

        {teams.map((team) => (
          <Link
            key={team.id}
            href={`/Team/${team.id}`}
            style={{
              textDecoration: "none",
              color: "inherit",
              display: "block",
            }}
          >
            <div
              className="card"
              style={{
                padding: "20px",
                marginBottom: "15px",
                borderRadius: "10px",
                cursor: "pointer",
              }}
            >
              <h2>🏈 {team.name}</h2>

              <p>👤 Owner: {team.owner}</p>

              <p style={{ color: "#60a5fa" }}>
                View Team Profile →
              </p>
            </div>
          </Link>
        ))}
      </main>
    </>
  );
}