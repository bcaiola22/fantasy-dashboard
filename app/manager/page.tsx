"use client";

import { useEffect, useState } from "react";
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
const fixName = (s: string) => clean(s).replace(/\b\w/g, (c) => c.toUpperCase());
const slugify = (s: string) =>
  clean(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const initials = (s: string) =>
  clean(s)
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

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
              b.winPercentage - a.winPercentage
          )
        )
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <NavBar />

      <style>{`
        .mg-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
          gap: 16px;
          margin-top: 22px;
        }
        .mg-card {
          position: relative;
          overflow: hidden;
          display: block;
          text-decoration: none;
          color: #f8fafc;
          background:
            radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg, #0b1220, #04070d);
          border: 1px solid #1e293b;
          border-radius: 16px;
          box-shadow: inset 0 0 30px rgba(0,0,0,0.6);
          padding: 18px;
          transition: transform .15s, border-color .15s, box-shadow .15s;
        }
        .mg-card:hover {
          transform: translateY(-3px);
          border-color: rgba(250,204,21,0.6);
          box-shadow: 0 0 20px rgba(250,204,21,0.15), inset 0 0 30px rgba(0,0,0,0.6);
        }
        .mg-card.champ { border-color: rgba(250,204,21,0.45); }
        .mg-card.champ::before {
          content: "🏆";
          position: absolute;
          right: -14px;
          bottom: -26px;
          font-size: 110px;
          opacity: 0.06;
          pointer-events: none;
        }
        .mg-top { display: flex; align-items: center; gap: 14px; }
        .mg-avatar {
          width: 52px;
          height: 52px;
          flex-shrink: 0;
          border-radius: 12px;
          display: grid;
          place-items: center;
          font-family: 'Oswald', sans-serif;
          font-size: 20px;
          background: #04070d;
          border: 1px solid;
        }
        .mg-name {
          font-family: 'Oswald', sans-serif;
          font-size: 20px;
          text-transform: uppercase;
          line-height: 1.1;
        }
        .mg-team { color: #64748b; font-size: 14px; }
        .mg-trophies { margin-top: 10px; min-height: 22px; letter-spacing: 2px; }
        .mg-stats {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 8px;
          margin-top: 10px;
        }
        .mg-stat {
          background: #04070d;
          border: 1px solid #1e293b;
          border-radius: 10px;
          padding: 8px 4px;
          text-align: center;
        }
        .mg-led { font-family: 'DotGothic16', monospace; font-size: 20px; letter-spacing: 1px; }
        .mg-lbl {
          font-family: 'Oswald', sans-serif;
          font-size: 10px;
          letter-spacing: 2px;
          text-transform: uppercase;
          color: #64748b;
        }
        .mg-cta {
          margin-top: 12px;
          font-family: 'Oswald', sans-serif;
          font-size: 12px;
          letter-spacing: 2px;
          text-transform: uppercase;
          color: #facc15;
        }
        .mg-section {
          font-family: 'Oswald', sans-serif;
          letter-spacing: 3px;
          text-transform: uppercase;
          color: #94a3b8;
          font-size: 14px;
          margin-top: 34px;
        }
      `}</style>

      <main style={{ maxWidth: 1200, margin: "0 auto", padding: 30 }}>
        <h1>👤 Manager Profiles</h1>
        <p style={{ color: "#94a3b8" }}>Pick a manager to see their full PJP BOYS career.</p>

        {loading ? (
          <p className="mg-led" style={{ color: "#facc15", marginTop: 20 }}>LOADING MANAGERS...</p>
        ) : (
          <>
            {[
              { title: "🏟️ League Regulars", items: list.filter((m) => m.seasons >= 3) },
              { title: "👋 Guest Appearances", items: list.filter((m) => m.seasons < 3) },
            ]
              .filter((g) => g.items.length > 0)
              .map((g) => (
                <section key={g.title}>
                  <div className="mg-section">{g.title}</div>
                  <div className="mg-grid" style={{ marginTop: 12 }}>
                    {g.items.map((m) => {
                      const pct = m.winPercentage * 100;
                      const c = m.titles > 0 ? "#facc15" : pct >= 50 ? "#22c55e" : "#94a3b8";
                      return (
                        <Link
                          key={m.ownerId}
                          href={`/manager/${slugify(m.manager)}`}
                          className={`mg-card${m.titles ? " champ" : ""}`}
                          style={{ opacity: m.seasons >= 3 ? 1 : 0.7 }}
                        >
                          <div className="mg-top">
                            <div
                              className="mg-avatar"
                              style={{ color: c, borderColor: `${c}88`, boxShadow: `0 0 12px ${c}33` }}
                            >
                              {initials(m.manager)}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div className="mg-name">{fixName(m.manager)}</div>
                              <div className="mg-team">{clean(m.latestTeam)}</div>
                            </div>
                          </div>

                          <div className="mg-trophies">
                            {m.titles > 0 ? (
                              "🏆".repeat(m.titles)
                            ) : (
                              <span className="mg-lbl">No titles yet</span>
                            )}
                          </div>

                          <div className="mg-stats">
                            <div className="mg-stat">
                              <div className="mg-led">
                                <span style={{ color: "#22c55e" }}>{m.wins}</span>
                                <span style={{ color: "#64748b" }}>-</span>
                                <span style={{ color: "#ef4444" }}>{m.losses}</span>
                              </div>
                              <div className="mg-lbl">Record</div>
                            </div>
                            <div className="mg-stat">
                              <div className="mg-led" style={{ color: pct >= 50 ? "#22c55e" : "#cbd5e1" }}>
                                {pct.toFixed(1)}
                              </div>
                              <div className="mg-lbl">Win %</div>
                            </div>
                            <div className="mg-stat">
                              <div className="mg-led" style={{ color: "#cbd5e1" }}>{m.seasons}</div>
                              <div className="mg-lbl">Seasons</div>
                            </div>
                          </div>

                          <div className="mg-cta">View Career →</div>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ))}
          </>
        )}
      </main>
    </>
  );
}