"use client";

import { useEffect, useState } from "react";

type Moment = {
  year: number;
  player: string;
  position: string;
  round: number;
  overall: number;
  posDraftRank: number | null;
  posFinishRank: number | null;
  posValue: number;
  points: number;
};

type ManagerCard = {
  manager: string;
  drafts: { year: number; team: string; points: number; rank: number; of: number; grade: string }[];
  avgPct: number;
  grade: string;
  best: { year: number; grade: string; rank: number; of: number } | null;
  worst: { year: number; grade: string; rank: number; of: number } | null;
  bestSteal: Moment | null;
  worstBust: Moment | null;
};

function gradeColor(g: string) {
  if (g.startsWith("A")) return "#22c55e";
  if (g === "B") return "#84cc16";
  if (g === "C") return "#eab308";
  if (g === "D") return "#f97316";
  return "#ef4444";
}

export default function DraftReportCard() {
  const [managers, setManagers] = useState<ManagerCard[]>([]);
  const [years, setYears] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/draft-alltime")
      .then((r) => r.json())
      .then((d) => {
        setManagers(d.managers ?? []);
        setYears(d.years ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  const box: React.CSSProperties = {
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: 12,
    padding: 24,
    marginTop: 32,
  };

  if (loading) return <div style={box}>Loading the All-Time Draft Report Card...</div>;
  if (managers.length === 0) return <div style={box}>No draft history found.</div>;

  return (
    <section style={box} id="report-card">
      <h2 style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>🏅 All-Time Draft Report Card</h2>
      <p style={{ color: "#94a3b8", marginTop: 4 }}>
        Every finished draft ({years[0]}–{years[years.length - 1]}), ranked by how many points each
        manager&apos;s picks scored. Click a manager for their year-by-year grades.
      </p>

      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 16 }}>
        <thead>
          <tr style={{ textAlign: "left", color: "#94a3b8", borderBottom: "1px solid #334155" }}>
            <th style={{ padding: 8 }}>#</th>
            <th style={{ padding: 8 }}>Manager</th>
            <th style={{ padding: 8 }}>Grade</th>
            <th style={{ padding: 8 }}>Drafts</th>
            <th style={{ padding: 8 }}>Best</th>
            <th style={{ padding: 8 }}>Worst</th>
          </tr>
        </thead>
        <tbody>
          {managers.map((m, i) => (
            <>
              <tr
                key={m.manager}
                onClick={() => setOpen(open === m.manager ? null : m.manager)}
                style={{
                  borderBottom: "1px solid #334155",
                  cursor: "pointer",
                  opacity: m.drafts.length >= 3 ? 1 : 0.6,
                }}
              >
                <td style={{ padding: 8 }}>{m.drafts.length >= 3 ? i + 1 : "–"}</td>
                <td style={{ padding: 8, fontWeight: 600 }}>
                  {open === m.manager ? "▾ " : "▸ "}
                  {m.manager}
                </td>
                <td style={{ padding: 8, fontWeight: 700, color: gradeColor(m.grade) }}>{m.grade}</td>
                <td style={{ padding: 8 }}>{m.drafts.length}</td>
                <td style={{ padding: 8 }}>
                  {m.best && (
                    <span style={{ color: gradeColor(m.best.grade) }}>
                      {m.best.year} {m.best.grade} ({m.best.rank}/{m.best.of})
                    </span>
                  )}
                </td>
                <td style={{ padding: 8 }}>
                  {m.worst && (
                    <span style={{ color: gradeColor(m.worst.grade) }}>
                      {m.worst.year} {m.worst.grade} ({m.worst.rank}/{m.worst.of})
                    </span>
                  )}
                </td>
              </tr>

              {open === m.manager && (
                <tr key={m.manager + "-detail"}>
                  <td colSpan={6} style={{ padding: 16, background: "#0f172a" }}>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                      {m.drafts.map((d) => (
                        <div
                          key={d.year}
                          style={{
                            border: `1px solid ${gradeColor(d.grade)}`,
                            borderRadius: 8,
                            padding: "6px 10px",
                          }}
                        >
                          <b>{d.year}</b>{" "}
                          <span style={{ color: gradeColor(d.grade), fontWeight: 700 }}>{d.grade}</span>
                          <div style={{ fontSize: 12, color: "#94a3b8" }}>
                            {d.team} · {d.rank}/{d.of} · {d.points} pts
                          </div>
                        </div>
                      ))}
                    </div>

                    {m.bestSteal && (
                      <div style={{ color: "#22c55e" }}>
                        💎 Best career steal: <b>{m.bestSteal.player}</b> ({m.bestSteal.year}) — drafted{" "}
                        {m.bestSteal.position}
                        {m.bestSteal.posDraftRank} → finished {m.bestSteal.position}
                        {m.bestSteal.posFinishRank} · {m.bestSteal.points} pts
                      </div>
                    )}
                    {m.worstBust && (
                      <div style={{ color: "#ef4444", marginTop: 4 }}>
                        💀 Worst career bust: <b>{m.worstBust.player}</b> ({m.worstBust.year}) — drafted{" "}
                        {m.worstBust.position}
                        {m.worstBust.posDraftRank} → finished {m.worstBust.position}
                        {m.worstBust.posFinishRank} · {m.worstBust.points} pts
                      </div>
                    )}
                  </td>
                </tr>
              )}
            </>
          ))}
        </tbody>
      </table>

      <p style={{ color: "#64748b", fontSize: 13, marginTop: 12 }}>
        Grades use each draft&apos;s finish among all teams that year, so 10-, 12- and 14-team seasons
        count equally. Faded rows have fewer than 3 drafts. Busts are rounds 1–5 only; steals skip
        kickers and defenses.
      </p>
    </section>
  );
}