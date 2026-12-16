"use client";

import { useEffect, useState } from "react";
import NavBar from "./Components/NavBar";

type Dashboard = {
  leagueName: string;
  leader: string;
  highestScore: number;
  playoffFavorite: string;
  teams: number;
};

export default function Home() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const response = await fetch("/api/dashboard");

        if (!response.ok) {
          throw new Error("Unable to load dashboard");
        }

        const data = await response.json();
        setDashboard(data);
      } catch {
        setError("Could not load dashboard information.");
      }
    }

    loadDashboard();
  }, []);

  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        {error && <p>{error}</p>}

        {!dashboard && !error && <p>Loading dashboard...</p>}

        {dashboard && (
          <>
            <h1>🏈 {dashboard.leagueName}</h1>

            <div className="card">
              <h3>🏆 League Leader</h3>
              <p>{dashboard.leader}</p>
            </div>

            <div className="card">
              <h3>🔥 Highest Score</h3>
              <p>{dashboard.highestScore}</p>
            </div>

            <div className="card">
              <h3>📈 Playoff Favorite</h3>
              <p>{dashboard.playoffFavorite}</p>
            </div>

            <div className="card">
              <h3>👥 Teams</h3>
              <p>{dashboard.teams}</p>
            </div>
          </>
        )}
      </main>
    </>
  );
}