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
};

type Ranked = Team & { winPart: number; ptsPart: number; power: number; pct: number };

const MEDALS = ["🥇", "🥈", "🥉"];

export default function PowerRankingsPage() {
  const [list, setList] = useState<Ranked[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/league", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: Team[]) => {
        if (!Array.isArray(d)) throw new Error();
        const maxPF = Math.max(1, ...d.map((t) => Number(t.pointsFor) || 0));
        const ranked = d
          .map((t) => {
            const w = Number(t.wins) || 0;
            const l = Number(t.losses) || 0;
            const tie = Number(t.ties) || 0;
            const g = w + l + tie;
            const pct = g ? (w + tie * 0.5) / g : 0;
            const winPart = pct * 50;
            const ptsPart = ((Number(t.pointsFor) || 0) / maxPF) * 50;
            return { ...t, pct, winPart, ptsPart, power: winPart + ptsPart };
          })
          .sort((a, b) => b.power - a.power || b.pointsFor - a.pointsFor || a.id - b.id);
        setList(ranked);
      })
      .catch(() => setError("Could not load power rankings."));
  }, []);

  return (
    <>
      <NavBar />
      <style>{`
        .pr-wrap { max-width: 1100px; margin: 0 auto; }
        .pr-sub { color: #94a3b8; margin: -6px 0 22px; }
        .pr-list { display: grid; gap: 12px; }
        .pr-card {
          display: grid; grid-template-columns: 64px 1fr 150px; align-items: center; gap: 18px;
          padding: 16px 22px; border-radius: 14px;
          background:
            radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg, #0b1220, #04070d);
          border: 1px solid rgba(148,163,184,0.18);
          box-shadow: inset 0 0 30px rgba(0,0,0,0.6);
        }
        .pr-top { border-color: rgba(250,204,21,0.55); box-shadow: 0 0 26px rgba(250,204,21,0.15), inset 0 0 30px rgba(0,0,0,0.6); }
        .pr-rank { font-family: "DotGothic16", monospace; font-size: 30px; color: #facc15; text-align: center; text-shadow: 0 0 8px rgba(250,204,21,0.7); }
        .pr-name { font-family: "Oswald", sans-serif; font-size: 21px; color: #f8fafc; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .pr-move { font-family: "Rajdhani", sans-serif; font-weight: 700; font-size: 14px; padding: 1px 8px; border-radius: 999px; }
        .pr-up { color: #22c55e; border: 1px solid #22c55e; }
        .pr-down { color: #ef4444; border: 1px solid #ef4444; }
        .pr-same { color: #64748b; border: 1px solid #334155; }
        .pr-stats { color: #94a3b8; font-size: 14px; margin: 4px 0 8px; font-family: "Rajdhani", sans-serif; font-weight: 600; }
        .pr-stats b { color: #e2e8f0; }
        .pr-meter { height: 12px; border-radius: 999px; background: rgba(148,163,184,0.12); overflow: hidden; display: flex; }
        .pr-win { background: linear-gradient(90deg, #15803d, #22c55e); box-shadow: 0 0 10px rgba(34,197,94,0.6); }
        .pr-pts { background: linear-gradient(90deg, #0284c7, #38bdf8); box-shadow: 0 0 10px rgba(56,189,248,0.6); }
        .pr-top .pr-win { background: linear-gradient(90deg, #ca8a04, #facc15); }
        .pr-legend { font-size: 12px; color: #64748b; margin-top: 4px; }
        .pr-score { text-align: right; }
        .pr-num { font-family: "DotGothic16", monospace; font-size: 46px; line-height: 1; color: #facc15; text-shadow: 0 0 8px rgba(250,204,21,0.8), 0 0 22px rgba(250,160,21,0.4); }
        .pr-lbl { font-family: "Oswald", sans-serif; letter-spacing: 2px; font-size: 11px; color: #94a3b8; }
        @media (max-width: 700px) {
          .pr-card { grid-template-columns: 44px 1fr; padding: 14px; gap: 10px; }
          .pr-score { grid-column: 1 / -1; text-align: left; display: flex; align-items: baseline; gap: 10px; }
          .pr-num { font-size: 32px; }
          .pr-rank { font-size: 22px; }
          .pr-name { font-size: 17px; }
        }
      `}</style>

      <main style={{ padding: "2rem" }}>
        <div className="pr-wrap">
          <h1>📈 PJP BOYS Power Rankings</h1>
          <p className="pr-sub">
            Power Score = 50 pts for winning % + 50 pts for points scored (vs. the league's top scorer).
          </p>

          {error && <p role="alert">{error}</p>}
          {!list.length && !error && <p>Loading power rankings...</p>}

          <div className="pr-list">
            {list.map((t, i) => {
              const move = (Number(t.rank) || i + 1) - (i + 1);
              const tie = Number(t.ties) || 0;
              return (
                <div key={t.id} className={`pr-card ${i === 0 ? "pr-top" : ""}`}>
                  <div className="pr-rank">{MEDALS[i] ?? `#${i + 1}`}</div>

                  <div>
                    <div className="pr-name">
                      {(t.team ?? "").trim()}
                      <span
                        className={`pr-move ${move > 0 ? "pr-up" : move < 0 ? "pr-down" : "pr-same"}`}
                        title={`Standings: #${t.rank}`}
                      >
                      {move > 0 ? `▲${move} vs standings` : move < 0 ? `▼${-move} vs standings` : "= Same as standings"}
                      </span>
                    </div>
                    <div className="pr-stats">
                      Record <b>{t.wins}-{t.losses}{tie ? `-${tie}` : ""}</b> · Win%{" "}
                      <b>{(t.pct * 100).toFixed(1)}%</b> · Points <b>{Number(t.pointsFor).toFixed(2)}</b>
                    </div>
                    <div className="pr-meter">
                      <div className="pr-win" style={{ width: `${t.winPart}%` }} />
                      <div className="pr-pts" style={{ width: `${t.ptsPart}%` }} />
                    </div>
                    <div className="pr-legend">
                      🟩 Winning {t.winPart.toFixed(1)} · 🟦 Scoring {t.ptsPart.toFixed(1)}
                    </div>
                  </div>

                  <div className="pr-score">
                    <div className="pr-num">{t.power.toFixed(1)}</div>
                    <div className="pr-lbl">POWER SCORE</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </>
  );
}