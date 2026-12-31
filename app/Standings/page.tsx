"use client";

import { useEffect, useState } from "react";
import NavBar from "../Components/NavBar";

type Team = {
  id: number;
  rank: number;
  team: string;
  wins: number;
  losses: number;
  ties?: number;
  pointsFor: number;
  pointsAgainst?: number;
  manager?: string;
  owner?: string;
};

const PLAYOFF_TEAMS = 6;
const MEDALS = ["🥇", "🥈", "🥉"];

export default function StandingsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/league", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!Array.isArray(d)) throw new Error();
        setTeams([...d].sort((a, b) => (Number(a.rank) || 99) - (Number(b.rank) || 99)));
      })
      .catch(() => setError("Could not load standings."));
  }, []);

  const maxPF = Math.max(1, ...teams.map((t) => Number(t.pointsFor) || 0));
  const hasPA = teams.some((t) => t.pointsAgainst != null);

  return (
    <>
      <NavBar />
      <style>{`
        .sb-wrap { max-width: 1100px; margin: 0 auto; }
        .sb-board {
          border-radius: 16px; overflow: hidden;
          background:
            radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg, #0b1220, #04070d);
          border: 1px solid rgba(250,204,21,0.35);
          box-shadow: 0 0 30px rgba(250,204,21,0.1), inset 0 0 40px rgba(0,0,0,0.6);
        }
        .sb-row {
          display: grid;
          grid-template-columns: 70px 1fr 110px 80px 1.2fr ${hasPA ? "100px" : ""};
          align-items: center; gap: 12px;
          padding: 14px 20px;
          border-bottom: 1px solid rgba(148,163,184,0.12);
        }
        .sb-head {
          background: rgba(250,204,21,0.08);
          font-family: "Oswald", sans-serif; text-transform: uppercase;
          letter-spacing: 2px; font-size: 13px; color: #94a3b8;
        }
        .sb-row:not(.sb-head):hover { background: rgba(34,197,94,0.06); }
        .sb-first { background: linear-gradient(90deg, rgba(250,204,21,0.14), transparent 70%); }
        .sb-rank {
          font-family: "DotGothic16", monospace; font-size: 26px; color: #facc15;
          text-shadow: 0 0 8px rgba(250,204,21,0.7);
        }
        .sb-team { font-family: "Oswald", sans-serif; font-size: 19px; color: #f8fafc; letter-spacing: .5px; }
        .sb-mgr { font-size: 13px; color: #94a3b8; }
        .sb-rec {
          font-family: "DotGothic16", monospace; font-size: 24px; color: #facc15;
          text-shadow: 0 0 6px rgba(250,204,21,0.6);
        }
        .sb-pct { font-family: "Rajdhani", sans-serif; font-weight: 700; color: #e2e8f0; }
        .sb-bar { position: relative; height: 26px; border-radius: 6px; background: rgba(148,163,184,0.1); overflow: hidden; }
        .sb-fill { position: absolute; inset: 0 auto 0 0; background: linear-gradient(90deg, #16a34a, #22c55e); box-shadow: 0 0 12px rgba(34,197,94,0.5); }
        .sb-bar span { position: relative; padding-left: 10px; line-height: 26px; font-weight: 700; font-family: "Rajdhani", sans-serif; color: #fff; text-shadow: 0 1px 2px #000; }
        .sb-pa { color: #94a3b8; font-family: "Rajdhani", sans-serif; font-weight: 600; }
        .sb-line {
          text-align: center; padding: 6px; font-family: "Oswald", sans-serif;
          letter-spacing: 3px; font-size: 12px; color: #22c55e;
          background: rgba(34,197,94,0.08);
          border-top: 2px solid #22c55e; border-bottom: 2px solid #22c55e;
          box-shadow: 0 0 14px rgba(34,197,94,0.35);
        }
        .sb-out { opacity: 0.72; }
        @media (max-width: 700px) {
          .sb-row { grid-template-columns: 44px 1fr 74px 1fr; padding: 12px; gap: 8px; }
          .sb-hide { display: none; }
          .sb-rank { font-size: 20px; }
          .sb-rec { font-size: 18px; }
          .sb-team { font-size: 16px; }
        }
      `}</style>

      <main style={{ padding: "2rem" }}>
        <div className="sb-wrap">
          <h1>🏆 League Standings</h1>
          {error && <p role="alert">{error}</p>}
          {!teams.length && !error && <p>Loading standings...</p>}

          {teams.length > 0 && (
            <div className="sb-board">
              <div className="sb-row sb-head">
                <div>Rank</div>
                <div>Team</div>
                <div>Record</div>
                <div className="sb-hide">Win %</div>
                <div>Points For</div>
                {hasPA && <div className="sb-hide">Pts Against</div>}
              </div>

              {teams.map((t, i) => {
                const w = Number(t.wins) || 0;
                const l = Number(t.losses) || 0;
                const tie = Number(t.ties) || 0;
                const g = w + l + tie;
                const pct = g ? (w + tie * 0.5) / g : 0;
                const pf = Number(t.pointsFor) || 0;
                const mgr = t.manager ?? t.owner;
                return (
                  <div key={t.id ?? t.rank}>
                    <div className={`sb-row ${i === 0 ? "sb-first" : ""} ${i >= PLAYOFF_TEAMS ? "sb-out" : ""}`}>
                      <div className="sb-rank">{MEDALS[i] ?? `#${t.rank}`}</div>
                      <div>
                        <div className="sb-team">{(t.team ?? "").trim()}</div>
                        {mgr && <div className="sb-mgr">{mgr}</div>}
                      </div>
                      <div className="sb-rec">
                        {w}-{l}{tie ? `-${tie}` : ""}
                      </div>
                      <div className="sb-pct sb-hide">{pct.toFixed(3).replace(/^0/, "")}</div>
                      <div className="sb-bar">
                        <div className="sb-fill" style={{ width: `${(pf / maxPF) * 100}%` }} />
                        <span>{pf.toFixed(2)}</span>
                      </div>
                      {hasPA && (
                        <div className="sb-pa sb-hide">{Number(t.pointsAgainst || 0).toFixed(2)}</div>
                      )}
                    </div>
                    {i === PLAYOFF_TEAMS - 1 && teams.length > PLAYOFF_TEAMS && (
                      <div className="sb-line">━━ PLAYOFF LINE ━━</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </>
  );
}