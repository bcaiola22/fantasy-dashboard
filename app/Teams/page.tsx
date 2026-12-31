"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import NavBar from "../Components/NavBar";

type Team = { id: number; name: string; owner: string };
type Stand = { id: number; rank: number; wins: number; losses: number; ties?: number; pointsFor: number };
type Row = Team & { rank?: number; wins?: number; losses?: number; ties?: number; pointsFor?: number };

const PLAYOFF_TEAMS = 6;

export default function TeamsPage() {
  const [teams, setTeams] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadTeams() {
      try {
        const [tRes, lRes] = await Promise.all([
          fetch("/api/teams", { cache: "no-store" }),
          fetch("/api/league", { cache: "no-store" }).catch(() => null),
        ]);
        if (!tRes.ok) throw new Error();
        const t = await tRes.json();
        if (!Array.isArray(t)) throw new Error();

        let stand: Stand[] = [];
        if (lRes && lRes.ok) {
          const l = await lRes.json();
          if (Array.isArray(l)) stand = l;
        }

        const rows: Row[] = t.map((team: Team) => {
          const s = stand.find((x) => Number(x.id) === Number(team.id));
          return { ...team, ...(s ? { rank: s.rank, wins: s.wins, losses: s.losses, ties: s.ties, pointsFor: s.pointsFor } : {}) };
        });
        rows.sort((a, b) => (Number(a.rank) || 99) - (Number(b.rank) || 99));
        setTeams(rows);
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
      <style>{`
        .lr-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }
        .lr-card {
          position: relative; display: block; text-decoration: none; color: inherit;
          padding: 20px; border-radius: 14px; overflow: hidden;
          background:
            radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg, #0b1220, #04070d);
          border: 1px solid rgba(148,163,184,0.2);
          box-shadow: inset 0 0 30px rgba(0,0,0,0.6);
          transition: transform .15s, box-shadow .15s, border-color .15s;
        }
        .lr-card:hover {
          transform: translateY(-3px);
          border-color: rgba(34,197,94,0.7);
          box-shadow: 0 0 22px rgba(34,197,94,0.3), inset 0 0 30px rgba(0,0,0,0.6);
        }
        .lr-card::before {
          content: ""; position: absolute; inset: 0 0 auto 0; height: 3px;
          background: linear-gradient(90deg, transparent, #22c55e, transparent);
        }
        .lr-in::before { background: linear-gradient(90deg, transparent, #facc15, transparent); }
        .lr-top { display: flex; justify-content: space-between; align-items: center; }
        .lr-seed {
          font-family: "Oswald", sans-serif; letter-spacing: 2px; font-size: 12px;
          padding: 2px 10px; border-radius: 999px; border: 1px solid #475569; color: #94a3b8;
        }
        .lr-in .lr-seed { border-color: #facc15; color: #facc15; }
        .lr-num {
          font-family: "DotGothic16", monospace; font-size: 40px; color: #facc15; line-height: 1.1;
          text-shadow: 0 0 8px rgba(250,204,21,0.8), 0 0 22px rgba(250,160,21,0.4);
          margin: 12px 0 4px;
        }
        .lr-name { font-family: "Oswald", sans-serif; font-size: 22px; color: #f8fafc; letter-spacing: .5px; }
        .lr-owner { color: #94a3b8; font-size: 14px; margin-top: 2px; }
        .lr-foot {
          display: flex; justify-content: space-between; margin-top: 14px; padding-top: 10px;
          border-top: 1px dashed rgba(148,163,184,0.25); font-family: "Rajdhani", sans-serif; font-weight: 700;
        }
        .lr-pf { color: #22c55e; }
        .lr-go { color: #facc15; }
      `}</style>

      <main style={{ padding: "2rem", maxWidth: 1200, margin: "0 auto" }}>
        <h1>👥 PJP BOYS Teams</h1>
        <p style={{ marginBottom: 25, color: "#94a3b8" }}>Tap a team to open its locker room.</p>

        {loading && <p>Loading teams...</p>}
        {error && <p role="alert">{error}</p>}

        <div className="lr-grid">
          {teams.map((team) => {
            const inPlayoffs = team.rank != null && Number(team.rank) <= PLAYOFF_TEAMS;
            const tie = Number(team.ties) || 0;
            return (
              <Link key={team.id} href={`/Team/${team.id}`} className={`lr-card ${inPlayoffs ? "lr-in" : ""}`}>
                <div className="lr-top">
                  <span style={{ fontSize: 26 }}>🏈</span>
                  {team.rank != null && (
                    <span className="lr-seed">{inPlayoffs ? `#${team.rank} SEED` : `#${team.rank}`}</span>
                  )}
                </div>
                {team.wins != null && (
                  <div className="lr-num">
                    {team.wins}-{team.losses}{tie ? `-${tie}` : ""}
                  </div>
                )}
                <div className="lr-name">{(team.name ?? "").trim()}</div>
                <div className="lr-owner">👤 {team.owner}</div>
                <div className="lr-foot">
                  <span className="lr-pf">
                    {team.pointsFor != null ? `${Number(team.pointsFor).toFixed(1)} PTS` : ""}
                  </span>
                  <span className="lr-go">Locker Room →</span>
                </div>
              </Link>
            );
          })}
        </div>
      </main>
    </>
  );
}