"use client";

import { useEffect, useState} from "react";
import Link from "next/link";
import NavBar from "../Components/NavBar";

type Manager = {
  ownerId: string;
  manager: string;
  latestTeam: string;
  seasons: number;
  wins: number;
  losses: number;
  titles: number;
  winPercentage: number;
};

const clean = (s: string) => (s ?? "").replace(/\s+/g, " ").trim();
const slugify = (s: string) =>
  clean(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export default function ManagersPage() {
  const [list, setList] = useState<Manager[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/alltime")
      .then((r) => r.json())
      .then((d) =>
        setList(
          [...(d.standings ?? [])].sort(
            (a: Manager, b: Manager) =>
  (b.seasons >= 3 ? 1 : 0) - (a.seasons >= 3 ? 1 : 0) ||
  b.titles - a.titles ||
  b.winPercentage - a.winPercentage - a.winPercentage
          )
        )
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <NavBar />
      <main style={{ maxWidth: 1100, margin: "0 auto", padding: 24 }}>
        <h1 style={{ fontSize: 36, fontWeight: 700, margin: 0 }}>👤 Manager Profiles</h1>
        <p style={{ color: "#94a3b8" }}>Pick a manager to see their full PJP BOYS career.</p>

        {loading ? (
          <p>Loading managers...</p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
              gap: 16,
              marginTop: 16,
            }}
          >
            {list.map((m) => (
              <Link
                key={m.ownerId}
                href={`/manager/${slugify(m.manager)}`}
                style={{
                  background: "#1e293b",
                  border: m.titles ? "1px solid #eab308" : "1px solid #334155",
                  borderRadius: 12,
                  padding: 18,
                  color: "white",
                  textDecoration: "none",
                  opacity: m.seasons >= 3 ? 1 : 0.6,
                }}
              >
                <div style={{ fontSize: 20, fontWeight: 700 }}>
                  {clean(m.manager)} {"🏆".repeat(m.titles)}
                </div>
                <div style={{ color: "#94a3b8", fontSize: 14 }}>{clean(m.latestTeam)}</div>
                <div style={{ marginTop: 8 }}>
                  {m.wins}-{m.losses} · {(m.winPercentage * 100).toFixed(1)}% · {m.seasons} seasons
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </>
  );
}