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

const card = (color: string) => ({
  backgroundColor: "#1e293b",
  padding: "25px",
  borderRadius: "15px",
  border: `1px solid ${color}`,
});

const selectStyle = {
  backgroundColor: "#0f172a",
  color: "white",
  border: "1px solid #475569",
  borderRadius: "8px",
  padding: "8px 12px",
  fontSize: "16px",
};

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
    v === null ? "#94a3b8" : v >= 10 ? "#22c55e" : v <= -10 ? "#ef4444" : "white";

  const gradeColor = (g: string) =>
    g.startsWith("A") ? "#22c55e" : g.startsWith("B") ? "#60a5fa" : g.startsWith("C") ? "#eab308" : "#ef4444";

  const pickLabel = (p: Pick) => `Rd ${p.round}, Pick ${p.pickInRound} (#${p.overall})`;

  return (
    <>
      <NavBar />

      <main style={{ padding: "30px", maxWidth: "1200px", margin: "auto" }}>
        <h1>📋 PJP BOYS Draft History</h1>
        <p style={{ color: "#94a3b8" }}>
          Every draft since 2019, judged by how the players actually performed.
        </p>

        <label style={{ display: "block", marginTop: "15px" }}>
          <span style={{ marginRight: "10px" }}>📅 Draft:</span>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} style={selectStyle}>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>

        {year === 2026 && (
          <p style={{ color: "#eab308", marginTop: "10px" }}>
            ⚠️ The 2026 season isn&apos;t finished, so these grades may still change.
          </p>
        )}

        {loading && <p style={{ marginTop: "20px" }}>Loading the {year} draft... (this takes a few seconds)</p>}
        {error && <p role="alert">{error}</p>}

        {data && (
          <>
            {/* Steals & Busts */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 450px), 1fr))",
                gap: "20px",
                marginTop: "30px",
              }}
            >
              <div style={card("#22c55e")}>
                <h2>💎 Biggest Steals</h2>
                <p style={{ color: "#94a3b8", fontSize: "14px" }}>Kickers and defenses excluded.</p>
                {steals.map((p, i) => (
                  <div key={p.overall} style={{ marginTop: "15px" }}>
                    <strong>
                      {i + 1}. {p.player}
                    </strong>{" "}
                    <span style={{ color: "#94a3b8" }}>({p.position})</span>
                    <p style={{ color: "#22c55e" }}>
                                            Drafted {p.position}{p.posDraftRank} → finished {p.position}{p.posFinishRank} · {p.points?.toFixed(1)} pts
                    </p>
                    <p style={{ color: "#94a3b8", fontSize: "14px" }}>
                      {p.team} · {pickLabel(p)}
                    </p>
                  </div>
                ))}
              </div>

              <div style={card("#ef4444")}>
                <h2>💀 Biggest Busts</h2>
                <p style={{ color: "#94a3b8", fontSize: "14px" }}>Rounds 1–5 only.</p>
                {busts.map((p, i) => (
                  <div key={p.overall} style={{ marginTop: "15px" }}>
                    <strong>
                      {i + 1}. {p.player}
                    </strong>{" "}
                    <span style={{ color: "#94a3b8" }}>({p.position})</span>
                    <p style={{ color: "#ef4444" }}>
                                           Drafted {p.position}{p.posDraftRank} → finished {p.position}{p.posFinishRank} · {p.points?.toFixed(1)} pts
                    </p>
                    <p style={{ color: "#94a3b8", fontSize: "14px" }}>
                      {p.team} · {pickLabel(p)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Draft Grades */}
            <h2 style={{ marginTop: "40px" }}>🎓 Draft Grades</h2>
            <p style={{ color: "#94a3b8" }}>
              Based on total fantasy points scored by each team&apos;s drafted players.
            </p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
                gap: "12px",
                marginTop: "15px",
              }}
            >
              {grades.map((g) => (
                <div
                  key={g.teamId}
                  style={{
                    ...card(gradeColor(g.grade)),
                    padding: "18px",
                    display: "flex",
                    alignItems: "center",
                    gap: "15px",
                  }}
                >
                  <span style={{ fontSize: "36px", fontWeight: "bold", color: gradeColor(g.grade), minWidth: "55px" }}>
                    {g.grade}
                  </span>
                  <div>
                    <strong>{g.team}</strong>
                    <p style={{ color: "#94a3b8", fontSize: "14px" }}>{g.manager}</p>
                    <p style={{ fontSize: "14px" }}>{g.points.toFixed(1)} total pts</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Full Board */}
            <h2 style={{ marginTop: "40px" }}>📋 Full Draft Board</h2>
            <label style={{ display: "block", marginTop: "10px" }}>
              <span style={{ marginRight: "10px" }}>Team:</span>
              <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} style={selectStyle}>
                <option value="all">All teams</option>
                {teamsInDraft.map((t) => (
                  <option key={t.teamId} value={String(t.teamId)}>
                    {t.team}
                  </option>
                ))}
              </select>
            </label>
            <p style={{ color: "#94a3b8", marginTop: "8px", fontSize: "14px" }}>
                            Value = position draft rank minus position finish rank. 🟢 +10 or better is a steal, 🔴 −10 or worse is a bust.
            </p>

            <div style={{ overflowX: "auto", marginTop: "15px" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  backgroundColor: "#1e293b",
                  borderRadius: "12px",
                }}
              >
                <thead>
                  <tr style={{ color: "#94a3b8", textAlign: "left" }}>
                    {["Pick", "Rd", "Player", "Pos", "Team", "Points", "Pos Rank", "Value"].map((h) => (
                      <th key={h} style={{ padding: "10px" }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredBoard.map((p) => (
                    <tr key={p.overall} style={{ borderTop: "1px solid #334155" }}>
                      <td style={{ padding: "10px" }}>#{p.overall}</td>
                      <td style={{ padding: "10px" }}>{p.round}</td>
                      <td style={{ padding: "10px", fontWeight: "bold" }}>{p.player}</td>
                      <td style={{ padding: "10px" }}>{p.position}</td>
                      <td style={{ padding: "10px" }}>{p.team}</td>
                      <td style={{ padding: "10px" }}>{p.points !== null ? p.points.toFixed(1) : "—"}</td>
                      <td style={{ padding: "10px" }}>{p.posDraftRank && p.posFinishRank
                          ? `${p.position}${p.posDraftRank} → ${p.position}${p.posFinishRank}`
                          : "—"}</td>
                      <td style={{ padding: "10px", color: valueColor(p.posValue), fontWeight: "bold" }}>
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