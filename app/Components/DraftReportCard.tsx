"use client";

import { Fragment, useEffect, useState } from "react";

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
  if (g.startsWith("B")) return "#84cc16";
  if (g.startsWith("C")) return "#facc15";
  if (g === "D") return "#f97316";
  return "#ef4444";
}

const MEDALS = ["🥇", "🥈", "🥉"];

const fixName = (s: string) => s.trim().replace(/\b\w/g, (c) => c.toUpperCase());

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

  const styles = (
    <style>{`
      .drc-wrap { max-width: 1200px; margin: 10px auto 40px; padding: 0 30px; }
      .drc {
        background:
          radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
          linear-gradient(180deg, #0b1220, #04070d);
        border: 1px solid rgba(250,204,21,0.35);
        border-radius: 16px;
        box-shadow: inset 0 0 30px rgba(0,0,0,0.6), 0 0 24px rgba(250,204,21,0.08);
        padding: 24px;
      }
      .drc-led { font-family: 'DotGothic16', monospace; letter-spacing: 1px; }
      .drc-table { width: 100%; border-collapse: separate; border-spacing: 0; margin-top: 16px; }
      .drc-table th {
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
      .drc-table td { padding: 10px; border-top: 1px solid #1e293b; vertical-align: middle; }
      .drc-row { cursor: pointer; transition: background .15s; }
      .drc-row:hover { background: rgba(250,204,21,0.06); }
      .drc-row.open { background: rgba(250,204,21,0.08); }
      .drc-name { font-family: 'Oswald', sans-serif; font-size: 17px; color: #f8fafc; }
      .drc-caret { color: #facc15; display: inline-block; width: 16px; transition: transform .15s; }
      .drc-row.open .drc-caret { transform: rotate(90deg); }
      .drc-grade {
        display: inline-block;
        font-family: 'DotGothic16', monospace;
        font-size: 24px;
        min-width: 46px;
        text-align: center;
        padding: 2px 6px;
        border-radius: 8px;
        background: #04070d;
        border: 1px solid;
      }
      .drc-pill {
        display: inline-block;
        font-family: 'DotGothic16', monospace;
        font-size: 14px;
        padding: 3px 10px;
        border-radius: 999px;
        border: 1px solid;
        white-space: nowrap;
      }
      .drc-detail { background: #04070d; padding: 18px !important; }
      .drc-years { display: flex; gap: 10px; flex-wrap: wrap; }
      .drc-year {
        background: linear-gradient(180deg, #0b1220, #04070d);
        border: 1px solid;
        border-radius: 10px;
        padding: 10px 12px;
        min-width: 130px;
        text-align: center;
      }
      .drc-moments { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 10px; margin-top: 14px; }
      .drc-moment { border-radius: 10px; padding: 12px 14px; border: 1px solid; }
      .drc-mlabel { font-family: 'Oswald', sans-serif; font-size: 12px; letter-spacing: 2px; text-transform: uppercase; }
    `}</style>
  );

  if (loading)
    return (
      <div className="drc-wrap">
        {styles}
        <div className="drc drc-led" style={{ color: "#facc15" }}>LOADING THE REPORT CARD...</div>
      </div>
    );
  if (managers.length === 0)
    return (
      <div className="drc-wrap">
        {styles}
        <div className="drc">No draft history found.</div>
      </div>
    );

  let rank = 0;

  return (
    <div className="drc-wrap">
      {styles}
      <section className="drc" id="report-card">
        <h2 style={{ margin: 0 }}>🏅 All-Time Draft Report Card</h2>
        <p style={{ color: "#94a3b8", marginTop: 4 }}>
          Every finished draft ({years[0]}–{years[years.length - 1]}), ranked by how many points each
          manager&apos;s picks scored. Click a manager for their year-by-year grades.
        </p>

        <div style={{ overflowX: "auto" }}>
          <table className="drc-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Manager</th>
                <th>Grade</th>
                <th>Drafts</th>
                <th>Best</th>
                <th>Worst</th>
              </tr>
            </thead>
            <tbody>
              {managers.map((m) => {
                const qualified = m.drafts.length >= 3;
                if (qualified) rank += 1;
                const isOpen = open === m.manager;
                const gc = gradeColor(m.grade);

                return (
                  <Fragment key={m.manager}>
                    <tr
                      className={`drc-row${isOpen ? " open" : ""}`}
                      onClick={() => setOpen(isOpen ? null : m.manager)}
                      style={{ opacity: qualified ? 1 : 0.55 }}
                    >
                      <td className="drc-led" style={{ fontSize: 18, color: qualified ? "#facc15" : "#64748b" }}>
                        {qualified ? (rank <= 3 ? MEDALS[rank - 1] : rank) : "–"}
                      </td>
                      <td>
                        <span className="drc-caret">▸</span>
                        <span className="drc-name">{fixName(m.manager)}</span>
                      </td>
                      <td>
                        <span
                          className="drc-grade"
                          style={{ color: gc, borderColor: `${gc}88`, textShadow: `0 0 10px ${gc}` }}
                        >
                          {m.grade}
                        </span>
                      </td>
                      <td className="drc-led" style={{ color: "#cbd5e1", fontSize: 18 }}>
                        {m.drafts.length}
                      </td>
                      <td>
                        {m.best && (
                          <span
                            className="drc-pill"
                            style={{
                              color: gradeColor(m.best.grade),
                              borderColor: `${gradeColor(m.best.grade)}66`,
                              background: `${gradeColor(m.best.grade)}14`,
                            }}
                          >
                            {m.best.year} · {m.best.grade} · {m.best.rank}/{m.best.of}
                          </span>
                        )}
                      </td>
                      <td>
                        {m.worst && (
                          <span
                            className="drc-pill"
                            style={{
                              color: gradeColor(m.worst.grade),
                              borderColor: `${gradeColor(m.worst.grade)}66`,
                              background: `${gradeColor(m.worst.grade)}14`,
                            }}
                          >
                            {m.worst.year} · {m.worst.grade} · {m.worst.rank}/{m.worst.of}
                          </span>
                        )}
                      </td>
                    </tr>

                    {isOpen && (
                      <tr>
                        <td colSpan={6} className="drc-detail">
                          <div className="drc-years">
                            {[...m.drafts]
                              .sort((a, b) => b.year - a.year)
                              .map((d) => {
                                const c = gradeColor(d.grade);
                                return (
                                  <div key={d.year} className="drc-year" style={{ borderColor: `${c}66` }}>
                                    <div className="drc-led" style={{ color: "#94a3b8", fontSize: 14 }}>
                                      {d.year}
                                    </div>
                                    <div
                                      className="drc-led"
                                      style={{ color: c, fontSize: 30, textShadow: `0 0 12px ${c}` }}
                                    >
                                      {d.grade}
                                    </div>
                                    <div style={{ fontSize: 12, color: "#cbd5e1" }}>{d.team.trim()}</div>
                                    <div className="drc-led" style={{ fontSize: 12, color: "#64748b" }}>
                                      {d.rank}/{d.of} · {Number(d.points).toFixed(1)}
                                    </div>
                                  </div>
                                );
                              })}
                          </div>

                          <div className="drc-moments">
                            {m.bestSteal && (
                              <div
                                className="drc-moment"
                                style={{ borderColor: "#22c55e66", background: "#22c55e0d" }}
                              >
                                <div className="drc-mlabel" style={{ color: "#22c55e" }}>
                                  💎 Best Career Steal · {m.bestSteal.year}
                                </div>
                                <div className="drc-name" style={{ marginTop: 4 }}>{m.bestSteal.player}</div>
                                <div className="drc-led" style={{ color: "#22c55e", fontSize: 14 }}>
                                  {m.bestSteal.position}
                                  {m.bestSteal.posDraftRank} → {m.bestSteal.position}
                                  {m.bestSteal.posFinishRank} · {Number(m.bestSteal.points).toFixed(1)} PTS
                                </div>
                              </div>
                            )}
                            {m.worstBust && (
                              <div
                                className="drc-moment"
                                style={{ borderColor: "#ef444466", background: "#ef44440d" }}
                              >
                                <div className="drc-mlabel" style={{ color: "#ef4444" }}>
                                  💀 Worst Career Bust · {m.worstBust.year}
                                </div>
                                <div className="drc-name" style={{ marginTop: 4 }}>{m.worstBust.player}</div>
                                <div className="drc-led" style={{ color: "#ef4444", fontSize: 14 }}>
                                  {m.worstBust.position}
                                  {m.worstBust.posDraftRank} → {m.worstBust.position}
                                  {m.worstBust.posFinishRank} · {Number(m.worstBust.points).toFixed(1)} PTS
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        <p style={{ color: "#64748b", fontSize: 13, marginTop: 14, marginBottom: 0 }}>
          Grades use each draft&apos;s finish among all teams that year, so 10-, 12- and 14-team seasons
          count equally. Faded rows have fewer than 3 drafts. Busts are rounds 1–5 only; steals skip
          kickers and defenses.
        </p>
      </section>
    </div>
  );
}