"use client";

import { useEffect, useState } from "react";
import NavBar from "../Components/NavBar";
import DraftReportCard from "../Components/DraftReportCard";

type Pick = {
  overall: number;
  round: number;
  pickInRound: number;
  playerId: number;
  player: string;
  position: string;
  points: number | null;
  team: string;
  manager: string;
  teamId: number;
  finishRank: number | null;
  value: number | null;
    posDraftRank: number | null;
  posFinishRank: number | null;
  posValue: number | null;
};

type DraftData = {
  year: number;
  totalPicks: number;
  playersWithPoints: number;
  board: Pick[];
};

const YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019];
const GRADES = ["A+", "A", "B+", "B", "C+", "C", "D", "F"];

const POS_COLORS: Record<string, string> = {
  QB: "#ef4444",
  RB: "#22c55e",
  WR: "#38bdf8",
  TE: "#f97316",
  K: "#a78bfa",
  "D/ST": "#94a3b8",
};
const posColor = (p: string) => POS_COLORS[p] ?? "#94a3b8";

export default function DraftHistoryPage() {
  const [year, setYear] = useState(2025);
  const [data, setData] = useState<DraftData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [teamFilter, setTeamFilter] = useState("all");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setData(null);
    setTeamFilter("all");

    fetch(`/api/draft-history?year=${year}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((d: DraftData) => setData(d))
      .catch(() => {
        if (!controller.signal.aborted) setError("Unable to load this draft.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [year]);

  const board = data?.board ?? [];
  const scored = board.filter((p) => p.posValue !== null);

  // Steals: best value, skipping kickers and defenses.
  const steals = [...scored]
    .filter((p) => p.position !== "K" && p.position !== "D/ST")
    .sort((a, b) => (b.posValue ?? 0) - (a.posValue ?? 0))
    .slice(0, 5);

  // Busts: worst value among early picks (rounds 1–5).
  const busts = [...scored]
    .filter((p) => p.round <= 5)
    .sort((a, b) => (a.posValue ?? 0) - (b.posValue ?? 0))
    .slice(0, 5);

  // Draft grades: total points from each team's drafted players.
  const teamTotals = new Map<number, { team: string; manager: string; points: number; picks: number }>();
  for (const p of board) {
    const t = teamTotals.get(p.teamId) ?? { team: p.team, manager: p.manager, points: 0, picks: 0 };
    t.points += p.points ?? 0;
    t.picks += 1;
    teamTotals.set(p.teamId, t);
  }
  const grades = [...teamTotals.entries()]
    .map(([teamId, t]) => ({ teamId, ...t }))
    .sort((a, b) => b.points - a.points)
    .map((t, i, all) => ({
      ...t,
      grade: GRADES[Math.min(GRADES.length - 1, Math.floor((i / all.length) * GRADES.length))],
    }));

  const teamsInDraft = [...teamTotals.entries()]
    .map(([teamId, t]) => ({ teamId, team: t.team }))
    .sort((a, b) => a.team.localeCompare(b.team));

  const filteredBoard =
    teamFilter === "all" ? board : board.filter((p) => String(p.teamId) === teamFilter);

  const valueColor = (v: number | null) =>
    v === null ? "#64748b" : v >= 10 ? "#22c55e" : v <= -10 ? "#ef4444" : "#cbd5e1";

  const gradeColor = (g: string) =>
    g.startsWith("A") ? "#22c55e" : g.startsWith("B") ? "#60a5fa" : g.startsWith("C") ? "#facc15" : "#ef4444";

  const pickLabel = (p: Pick) => `Rd ${p.round} · Pick ${p.pickInRound} · #${p.overall}`;

  const PosBadge = ({ pos }: { pos: string }) => (
    <span
      className="dh-pos"
      style={{ color: posColor(pos), borderColor: `${posColor(pos)}88`, background: `${posColor(pos)}1a` }}
    >
      {pos}
    </span>
  );

  const pickRow = (p: Pick, i: number, color: string) => (
    <div key={p.overall} className="dh-row">
      <span className="dh-rank" style={{ color }}>{i + 1}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="dh-player">
          {p.player} <PosBadge pos={p.position} />
        </div>
        <div className="dh-sub">
          {p.team.trim()} · {pickLabel(p)}
        </div>
        <div className="dh-sub" style={{ color }}>
          {p.position}
          {p.posDraftRank} → {p.position}
          {p.posFinishRank} · {p.points?.toFixed(1)} pts
        </div>
      </div>
      <span className="dh-value" style={{ color, textShadow: `0 0 12px ${color}` }}>
        {p.posValue !== null && p.posValue > 0 ? `+${p.posValue}` : p.posValue}
      </span>
    </div>
  );

  return (
    <>
      <NavBar />

      <style>{`
        .dh-panel {
          background:
            radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg, #0b1220, #04070d);
          border: 1px solid rgba(250,204,21,0.3);
          border-radius: 16px;
          box-shadow: inset 0 0 30px rgba(0,0,0,0.6);
          padding: 22px;
        }
        .dh > h2 { border-left: 4px solid #facc15; padding-left: 12px; margin-top: 40px; }
        .dh-label {
          font-family: 'Oswald', sans-serif;
          font-size: 13px;
          letter-spacing: 3px;
          text-transform: uppercase;
          color: #94a3b8;
        }
        .dh-dial { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
        .dh-year {
          font-family: 'DotGothic16', monospace;
          font-size: 20px;
          letter-spacing: 2px;
          padding: 8px 16px;
          border-radius: 10px;
          border: 1px solid #334155;
          background: #04070d;
          color: #64748b;
          cursor: pointer;
          transition: all .15s;
        }
        .dh-year:hover { color: #facc15; border-color: rgba(250,204,21,0.5); }
        .dh-year.on {
          color: #facc15;
          border-color: #facc15;
          text-shadow: 0 0 10px rgba(250,204,21,0.8);
          box-shadow: 0 0 16px rgba(250,204,21,0.25), inset 0 0 12px rgba(250,204,21,0.12);
        }
        .dh-duo {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 450px), 1fr));
          gap: 18px;
          margin-top: 28px;
        }
        .dh-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
        .dh-head h2 { margin: 0; }
        .dh-row {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 12px 0;
          border-top: 1px solid #1e293b;
        }
        .dh-rank {
          font-family: 'DotGothic16', monospace;
          font-size: 26px;
          width: 26px;
          text-align: center;
        }
        .dh-player { font-family: 'Oswald', sans-serif; font-size: 18px; color: #f8fafc; }
        .dh-sub { color: #94a3b8; font-size: 14px; }
        .dh-value { font-family: 'DotGothic16', monospace; font-size: 28px; }
        .dh-pos {
          display: inline-block;
          font-family: 'Oswald', sans-serif;
          font-size: 11px;
          letter-spacing: 1px;
          padding: 1px 7px;
          border-radius: 6px;
          border: 1px solid;
          vertical-align: middle;
          margin-left: 4px;
        }
        .dh-grades {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
          gap: 12px;
          margin-top: 15px;
        }
        .dh-grade { display: flex; align-items: center; gap: 16px; padding: 16px 18px; }
        .dh-letter {
          font-family: 'DotGothic16', monospace;
          font-size: 42px;
          min-width: 62px;
          text-align: center;
          border-radius: 10px;
          background: #04070d;
          border: 1px solid #1e293b;
          padding: 2px 0;
        }
        .dh-team { font-family: 'Oswald', sans-serif; font-size: 17px; color: #f8fafc; text-transform: uppercase; }
        .dh-select {
          background: #04070d;
          color: #f8fafc;
          border: 1px solid rgba(250,204,21,0.45);
          border-radius: 10px;
          padding: 9px 14px;
          font-size: 16px;
          min-width: 220px;
          margin-left: 10px;
        }
        .dh-table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          border: 1px solid rgba(250,204,21,0.3);
          border-radius: 14px;
          overflow: hidden;
          background: linear-gradient(180deg, #0b1220, #04070d);
        }
        .dh-table th {
          font-family: 'Oswald', sans-serif;
          font-size: 12px;
          letter-spacing: 2px;
          text-transform: uppercase;
          color: #facc15;
          background: rgba(250,204,21,0.06);
          border-bottom: 1px solid rgba(250,204,21,0.3);
          padding: 11px 10px;
          text-align: left;
        }
        .dh-table td { padding: 9px 10px; border-top: 1px solid #1e293b; }
        .dh-table tbody tr:nth-child(even) { background: rgba(255,255,255,0.02); }
        .dh-table tbody tr:hover { background: rgba(250,204,21,0.06); }
        .dh-table tr.rd-start td { border-top: 1px solid rgba(250,204,21,0.35); }
        .dh-led { font-family: 'DotGothic16', monospace; letter-spacing: 1px; }
      `}</style>

      <main className="dh" style={{ padding: "30px", maxWidth: "1200px", margin: "auto" }}>
        <h1>📋 PJP BOYS Draft History</h1>
        <p style={{ color: "#94a3b8" }}>
          Every draft since 2019, judged by how the players actually performed.
        </p>

        <div className="dh-label" style={{ marginTop: "18px" }}>📅 Select Draft</div>
        <div className="dh-dial">
          {YEARS.map((y) => (
            <button
              key={y}
              className={`dh-year${y === year ? " on" : ""}`}
              onClick={() => setYear(y)}
            >
              {y}
            </button>
          ))}
        </div>

        {year === 2026 && (
          <p style={{ color: "#facc15", marginTop: "12px" }}>
            ⚠️ The 2026 season isn&apos;t finished, so these grades may still change.
          </p>
        )}

        {loading && (
          <p className="dh-led" style={{ marginTop: "24px", color: "#facc15" }}>
            LOADING THE {year} DRAFT...
          </p>
        )}
        {error && <p role="alert">{error}</p>}

        {data && (
          <>
            <div className="dh-duo">
              <div className="dh-panel" style={{ borderColor: "#22c55e66" }}>
                <div className="dh-head">
                  <h2>💎 Biggest Steals</h2>
                  <span className="dh-label">No K / D/ST</span>
                </div>
                <div style={{ marginTop: "10px" }}>
                  {steals.map((p, i) => pickRow(p, i, "#22c55e"))}
                </div>
              </div>

              <div className="dh-panel" style={{ borderColor: "#ef444466" }}>
                <div className="dh-head">
                  <h2>💀 Biggest Busts</h2>
                  <span className="dh-label">Rounds 1–5</span>
                </div>
                <div style={{ marginTop: "10px" }}>
                  {busts.map((p, i) => pickRow(p, i, "#ef4444"))}
                </div>
              </div>
            </div>

            <h2>🎓 Draft Grades</h2>
            <p style={{ color: "#94a3b8" }}>
              Based on total fantasy points scored by each team&apos;s drafted players.
            </p>
            <div className="dh-grades">
              {grades.map((g) => {
                const c = gradeColor(g.grade);
                return (
                  <div key={g.teamId} className="dh-panel dh-grade" style={{ borderColor: `${c}66` }}>
                    <span className="dh-letter" style={{ color: c, textShadow: `0 0 14px ${c}` }}>
                      {g.grade}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div className="dh-team">{g.team.trim()}</div>
                      <div className="dh-sub">{g.manager}</div>
                      <div className="dh-led" style={{ color: c, fontSize: "15px" }}>
                        {g.points.toFixed(1)} PTS
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <h2>📋 Full Draft Board</h2>
            <div style={{ marginTop: "10px", display: "flex", alignItems: "center", flexWrap: "wrap" }}>
              <span className="dh-label">Team</span>
              <select
                className="dh-select"
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
              >
                <option value="all">All teams</option>
                {teamsInDraft.map((t) => (
                  <option key={t.teamId} value={String(t.teamId)}>
                    {t.team}
                  </option>
                ))}
              </select>
            </div>
            <p style={{ color: "#64748b", marginTop: "8px", fontSize: "14px" }}>
              Value = position draft rank minus position finish rank. 🟢 +10 or better is a steal, 🔴 −10 or worse is a bust.
            </p>

            <div style={{ overflowX: "auto", marginTop: "12px" }}>
              <table className="dh-table">
                <thead>
                  <tr>
                    {["Pick", "Rd", "Player", "Pos", "Team", "Points", "Pos Rank", "Value"].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredBoard.map((p, i) => (
                    <tr
                      key={p.overall}
                      className={
                        teamFilter === "all" && i > 0 && p.round !== filteredBoard[i - 1].round
                          ? "rd-start"
                          : ""
                      }
                    >
                      <td className="dh-led" style={{ color: "#facc15" }}>#{p.overall}</td>
                      <td className="dh-led" style={{ color: "#64748b" }}>{p.round}</td>
                      <td style={{ fontWeight: "bold", color: "#f8fafc" }}>{p.player}</td>
                      <td><PosBadge pos={p.position} /></td>
                      <td style={{ color: "#cbd5e1" }}>{p.team.trim()}</td>
                      <td className="dh-led">{p.points !== null ? p.points.toFixed(1) : "—"}</td>
                      <td style={{ color: "#94a3b8" }}>
                        {p.posDraftRank && p.posFinishRank
                          ? `${p.position}${p.posDraftRank} → ${p.position}${p.posFinishRank}`
                          : "—"}
                      </td>
                      <td className="dh-led" style={{ color: valueColor(p.posValue), fontSize: "17px" }}>
                        {p.posValue === null ? "—" : p.posValue > 0 ? `+${p.posValue}` : p.posValue}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
      <DraftReportCard />
    </>
  );
}