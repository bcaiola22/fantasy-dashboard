"use client";

import { useEffect, useState, Suspense } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import NavBar from "../../Components/NavBar";

type Season = {
  year: number;
  team: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  seed: number;
  result: string;
};

type Manager = {
  ownerId: string;
  manager: string;
  latestTeam: string;
  seasons: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  titles: number;
  finals: number;
  championYears: number[];
  playoffYears: number[];
  playoffWins: number;
  playoffLosses: number;
  history: Season[];
  winPercentage: number;
  pointsPerGame: number;
};

type Pickup = {
  year: number;
  player: string;
  position: string;
  manager: string;
  week: number;
  startedPoints: number;
  startedWeeks: number;
};

const clean = (s: string) => (s ?? "").replace(/\s+/g, " ").trim();
const key = (s: string) => clean(s).toLowerCase();
export const slugify = (s: string) =>
  clean(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019];

function resultColor(r: string) {
  if (r === "Champion") return "#eab308";
  if (r === "Runner-up") return "#94a3b8";
    if (r === "Made Playoffs" || r === "In Playoffs") return "#22c55e";
  return "#64748b";
}

function gradeColor(g: string) {
  if (g?.startsWith("A")) return "#22c55e";
  if (g === "B") return "#84cc16";
  if (g === "C") return "#eab308";
  if (g === "D") return "#f97316";
  return "#ef4444";
}

export function ManagerProfile() {
  const { slug } = useParams<{ slug: string }>();

  const [all, setAll] = useState<Manager[]>([]);
  const [me, setMe] = useState<Manager | null>(null);
  const [draft, setDraft] = useState<any>(null);
  const [draftRank, setDraftRank] = useState<number | null>(null);
  const [draftCount, setDraftCount] = useState(0);
  const [pickups, setPickups] = useState<Pickup[] | null>(null);
  const [waiverRank, setWaiverRank] = useState<number | null>(null);
  const [waiverCount, setWaiverCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
    const [h2h, setH2h] = useState<any[]>([]);

  // Record Book + Draft data
  useEffect(() => {
    Promise.all([
      fetch("/api/alltime").then((r) => r.json()),
      fetch("/api/draft-alltime").then((r) => r.json()).catch(() => null),
    ])
      .then(([alltime, drafts]) => {
        const list: Manager[] = alltime.standings ?? [];
        setAll(list);
        const found = list.find((m) => slugify(m.manager) === slug) ?? null;
        setMe(found);
                if (found) {
          setH2h((alltime.headToHead ?? []).filter((r: any) => r.ownerId === found.ownerId));
        }

        if (found && drafts?.managers) {
          const ranked = drafts.managers.filter((m: any) => m.drafts.length >= 3);
          const idx = ranked.findIndex((m: any) => key(m.manager) === key(found.manager));
          setDraftCount(ranked.length);
          setDraftRank(idx >= 0 ? idx + 1 : null);
          setDraft(drafts.managers.find((m: any) => key(m.manager) === key(found.manager)) ?? null);
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  // Waiver data (slower, loads separately)
  useEffect(() => {
    if (!me) return;
    Promise.all(
      YEARS.map((y) =>
        fetch(`/api/waivers?year=${y}`)
          .then((r) => (r.ok ? r.json() : { pickups: [] }))
          .catch(() => ({ pickups: [] }))
      )
    ).then((results) => {
      const everything: Pickup[] = results.flatMap((r) => r.pickups ?? []);
      const totals = new Map<string, number>();
      for (const p of everything) {
        totals.set(key(p.manager), (totals.get(key(p.manager)) ?? 0) + p.startedPoints);
      }
      const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]);
      setWaiverCount(ranked.length);
      const idx = ranked.findIndex(([k]) => k === key(me.manager));
      setWaiverRank(idx >= 0 ? idx + 1 : null);
      setPickups(
        everything
          .filter((p) => key(p.manager) === key(me.manager))
          .sort((a, b) => b.startedPoints - a.startedPoints)
      );
    });
  }, [me]);

    const card: React.CSSProperties = {
    background:
      "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px, linear-gradient(180deg, #0b1220, #04070d)",
    border: "1px solid rgba(250,204,21,0.3)",
    borderRadius: 16,
    boxShadow: "inset 0 0 30px rgba(0,0,0,0.6)",
    padding: 22,
    marginTop: 22,
  };
  const stat: React.CSSProperties = {
    background:
      "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px, linear-gradient(180deg, #0b1220, #04070d)",
    border: "1px solid rgba(250,204,21,0.3)",
    borderRadius: 14,
    boxShadow: "inset 0 0 24px rgba(0,0,0,0.6)",
    padding: 16,
    textAlign: "center",
    flex: "1 1 160px",
  };
  const th: React.CSSProperties = { padding: "11px 10px", textAlign: "left" };
  const td: React.CSSProperties = { padding: "10px" };

  if (loading) {
    return (
      <>
        <NavBar />
        <main style={{ maxWidth: 1100, margin: "0 auto", padding: 24 }}>Loading profile...</main>
      </>
    );
  }

  if (!me) {
    return (
      <>
        <NavBar />
        <main style={{ maxWidth: 1100, margin: "0 auto", padding: 24 }}>
          <h1>Manager not found</h1>
          <Link href="/manager" style={{ color: "#60a5fa" }}>
            ← See all managers
          </Link>
        </main>
      </>
    );
  }

  const hitCount = pickups?.filter((p) => p.startedWeeks >= 4).length ?? 0;
  const pickupPts = pickups?.reduce((s, p) => s + p.startedPoints, 0) ?? 0;
  const bestPickups = (pickups ?? []).filter((p) => p.position !== "K" && p.position !== "D/ST").slice(0, 5);
  const allRank = [...all].sort((a, b) => b.winPercentage - a.winPercentage).findIndex((m) => m.ownerId === me.ownerId) + 1;
  
  return (
    <>
      <NavBar />
            <style>{`
        .mp table { border-collapse: separate !important; border-spacing: 0; margin-top: 14px; }
        .mp th {
          font-family: 'Oswald', sans-serif !important;
          font-size: 12px !important;
          letter-spacing: 2px;
          text-transform: uppercase;
          color: #facc15 !important;
          background: rgba(250,204,21,0.06);
          border-bottom: 1px solid rgba(250,204,21,0.3);
        }
        .mp tbody tr { border-bottom: none !important; }
        .mp tbody td { border-top: 1px solid #1e293b; }
        .mp tbody tr:nth-child(even) { background: rgba(255,255,255,0.02); }
        .mp tbody tr:hover { background: rgba(250,204,21,0.06); }
        .mp-stats > div > div:first-child {
          font-family: 'DotGothic16', monospace !important;
          font-weight: 400 !important;
          font-size: 32px !important;
          color: #facc15;
          text-shadow: 0 0 12px rgba(250,204,21,0.7);
          letter-spacing: 1px;
        }
        .mp-stats > div > div:last-child {
          font-family: 'Oswald', sans-serif;
          font-size: 12px;
          letter-spacing: 2px;
          text-transform: uppercase;
          margin-top: 4px;
        }
        .mp a { color: #facc15 !important; text-decoration: none; }
        .mp a:hover { text-shadow: 0 0 10px rgba(250,204,21,0.7); }
        .mp-back {
          display: inline-block;
          font-family: 'Oswald', sans-serif;
          letter-spacing: 2px;
          text-transform: uppercase;
          font-size: 13px;
          padding: 8px 14px;
          border-radius: 10px;
          border: 1px solid rgba(250,204,21,0.5);
          background: #04070d;
        }
      `}</style>

      <main className="mp" style={{ maxWidth: 1200, margin: "0 auto", padding: 30 }}>
        <Link href="/manager" className="mp-back">
          ← All Managers
        </Link>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
          <div>
            <h1 style={{ fontSize: 40, fontWeight: 800, margin: "12px 0 0" }}>
              {"🏆".repeat(me.titles)} {clean(me.manager)}
            </h1>
            <p style={{ color: "#94a3b8", marginTop: 4 }}>
              Currently: <b>{clean(me.latestTeam)}</b> · {me.seasons} seasons
            </p>
          </div>
          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            style={{
                          background: "#04070d",
              color: "#facc15",
              border: "1px solid rgba(250,204,21,0.5)",
              borderRadius: 10,
              padding: "9px 14px",
              fontFamily: "'Oswald', sans-serif",
              letterSpacing: "2px",
              textTransform: "uppercase",
              cursor: "pointer",
              marginTop: 16,
            }}
          >
            {copied ? "✅ Copied!" : "🔗 Copy Link"}
          </button>
        </div>

        {/* Headline stats */}
             <div className="mp-stats" style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 18 }}>
          <div style={stat}>
            <div style={{ fontSize: 28, fontWeight: 800 }}>{me.titles}</div>
            <div style={{ color: "#94a3b8" }}>🏆 Titles</div>
          </div>
          <div style={stat}>
            <div style={{ fontSize: 28, fontWeight: 800 }}>{me.finals}</div>
            <div style={{ color: "#94a3b8" }}>🥈 Finals</div>
          </div>
          <div style={stat}>
            <div style={{ fontSize: 28, fontWeight: 800 }}>
              {me.wins}-{me.losses}
              {me.ties ? `-${me.ties}` : ""}
            </div>
            <div style={{ color: "#94a3b8" }}>
              📈 Record ({(me.winPercentage * 100).toFixed(1)}%) · #{allRank}
            </div>
          </div>
          <div style={stat}>
            <div style={{ fontSize: 28, fontWeight: 800 }}>
              {me.playoffWins}-{me.playoffLosses}
            </div>
            <div style={{ color: "#94a3b8" }}>
              🔥 Playoffs ({me.playoffYears.length} trips)
            </div>
          </div>
          <div style={stat}>
            <div style={{ fontSize: 28, fontWeight: 800 }}>{me.pointsPerGame.toFixed(1)}</div>
            <div style={{ color: "#94a3b8" }}>⚡ Points / Game</div>
          </div>
        </div>

        {/* Season history */}
        <div style={card}>
          <h2 style={{ fontSize: 26, margin: 0 }}>📅 Season by Season</h2>
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #334155" }}>
                <th style={th}>Year</th>
                <th style={th}>Team</th>
                <th style={th}>Record</th>
                <th style={th}>Points</th>
                <th style={th}>Seed</th>
                <th style={th}>Result</th>
              </tr>
            </thead>
            <tbody>
              {[...me.history]
                .sort((a, b) => b.year - a.year)
                .map((s) => (
                  <tr key={s.year} style={{ borderBottom: "1px solid #334155" }}>
                    <td style={td}>{s.year}</td>
                    <td style={td}>{clean(s.team)}</td>
                    <td style={td}>
                      {s.wins}-{s.losses}
                      {s.ties ? `-${s.ties}` : ""}
                    </td>
                    <td style={td}>{s.pointsFor.toFixed(1)}</td>
                    <td style={td}>{s.seed}</td>
                    <td style={{ ...td, color: resultColor(s.result), fontWeight: 600 }}>
                      {s.result === "Champion" ? "🏆 " : ""}
                      {s.result}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {/* Head-to-Head */}
        <div style={card}>
          <h2 style={{ fontSize: 26, margin: 0 }}>⚔️ Head-to-Head</h2>
          <p style={{ color: "#94a3b8", marginTop: 4 }}>
            Regular season record vs. every manager, plus playoff meetings.
          </p>
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #334155" }}>
                <th style={th}>Opponent</th>
                <th style={th}>Record</th>
                <th style={th}>Playoffs</th>
                <th style={th}>Avg Score</th>
                <th style={th}>Last Meeting</th>
              </tr>
            </thead>
            <tbody>
              {[...h2h]
                .map((r) => {
                  const games = r.wins + r.losses + r.ties;
                  const all = games + r.playoffWins + r.playoffLosses;
                  return { ...r, games, all, pct: games ? (r.wins + r.ties / 2) / games : 0 };
                })
                .sort((a, b) => b.pct - a.pct || b.games - a.games)
                .map((r) => {
                  const opp = all.find((m) => m.ownerId === r.opponentId);
                  const name = opp ? clean(opp.manager) : "Unknown";
                  const color =
                    r.wins > r.losses ? "#22c55e" : r.wins < r.losses ? "#ef4444" : "#eab308";
                  return (
                    <tr key={r.opponentId} style={{ borderBottom: "1px solid #334155" }}>
                      <td style={td}>
                        {opp ? (
                          <Link href={`/manager/${slugify(opp.manager)}`} style={{ color: "#60a5fa" }}>
                            {name}
                          </Link>
                        ) : (
                          name
                        )}
                      </td>
                      <td style={{ ...td, color, fontWeight: 700 }}>
                        {r.wins}-{r.losses}
                        {r.ties ? `-${r.ties}` : ""}
                      </td>
                      <td style={td}>
                        {r.playoffWins + r.playoffLosses > 0 ? `${r.playoffWins}-${r.playoffLosses}` : "–"}
                      </td>
                      <td style={td}>
                        {r.all ? `${(r.pointsFor / r.all).toFixed(1)} – ${(r.pointsAgainst / r.all).toFixed(1)}` : "–"}
                      </td>
                      <td style={td}>
                        {r.lastMeeting ? (
                          <>
                            <span
                              style={{
                                color: r.lastMeeting.result === "W" ? "#22c55e" : r.lastMeeting.result === "L" ? "#ef4444" : "#eab308",
                                fontWeight: 700,
                              }}
                            >
                              {r.lastMeeting.result}
                            </span>{" "}
                            {r.lastMeeting.score}{" "}
                            <span style={{ color: "#94a3b8", fontSize: 13 }}>
                              ({r.lastMeeting.year} Wk {r.lastMeeting.week}
                              {r.lastMeeting.playoff ? " · Playoffs" : ""})
                            </span>
                          </>
                        ) : (
                          "–"
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        {/* Draft */}
        <div style={card}>
          <h2 style={{ fontSize: 26, margin: 0 }}>📋 Draft Report</h2>
          {!draft ? (
            <p style={{ color: "#94a3b8" }}>No draft data found.</p>
          ) : (
            <>
              <p style={{ fontSize: 18 }}>
                Career grade:{" "}
                <b style={{ color: gradeColor(draft.grade), fontSize: 24 }}>{draft.grade}</b>
                {draftRank && (
                  <span style={{ color: "#94a3b8" }}>
                    {" "}
                    · #{draftRank} of {draftCount} drafters
                  </span>
                )}
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {draft.drafts.map((d: any) => (
                  <div
                    key={d.year}
                    style={{ border: `1px solid ${gradeColor(d.grade)}`, borderRadius: 8, padding: "6px 10px" }}
                  >
                    <b>{d.year}</b>{" "}
                    <span style={{ color: gradeColor(d.grade), fontWeight: 700 }}>{d.grade}</span>
                    <div style={{ fontSize: 12, color: "#94a3b8" }}>
                      {d.rank}/{d.of}
                    </div>
                  </div>
                ))}
              </div>
              {draft.bestSteal && (
                <p style={{ color: "#22c55e", marginBottom: 0 }}>
                  💎 Best steal: <b>{draft.bestSteal.player}</b> ({draft.bestSteal.year}) — drafted{" "}
                  {draft.bestSteal.position}
                  {draft.bestSteal.posDraftRank} → finished {draft.bestSteal.position}
                  {draft.bestSteal.posFinishRank}
                </p>
              )}
              {draft.worstBust && (
                <p style={{ color: "#ef4444", marginTop: 4 }}>
                  💀 Worst bust: <b>{draft.worstBust.player}</b> ({draft.worstBust.year}) — drafted{" "}
                  {draft.worstBust.position}
                  {draft.worstBust.posDraftRank} → finished {draft.worstBust.position}
                  {draft.worstBust.posFinishRank}
                </p>
              )}
            </>
          )}
          <Link href="/draft-history" style={{ color: "#60a5fa" }}>
            See full Draft History →
          </Link>
        </div>

        {/* Waivers */}
        <div style={card}>
          <h2 style={{ fontSize: 26, margin: 0 }}>🧲 Waiver Wire</h2>
          {pickups === null ? (
            <p style={{ color: "#94a3b8" }}>Loading pickups from every season (about 20–30 seconds)...</p>
          ) : (
            <>
              <p style={{ fontSize: 18 }}>
                <b>{Math.round(pickupPts)}</b> starting points from <b>{pickups.length}</b> pickups ·{" "}
                {hitCount} hits ·{" "}
                {pickups.length ? (pickupPts / pickups.length).toFixed(1) : "0.0"} pts/pickup
                {waiverRank && (
                  <span style={{ color: "#94a3b8" }}>
                    {" "}
                    · #{waiverRank} of {waiverCount} all-time
                  </span>
                )}
              </p>
              {bestPickups.length > 0 && (
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid #334155" }}>
                      <th style={th}>Best Pickups</th>
                      <th style={th}>Year</th>
                      <th style={th}>Added</th>
                      <th style={th}>Starts</th>
                      <th style={th}>Start Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bestPickups.map((p) => (
                      <tr key={`${p.year}-${p.player}`} style={{ borderBottom: "1px solid #334155" }}>
                        <td style={td}>
                          <b>{p.player}</b> <span style={{ color: "#94a3b8" }}>({p.position})</span>
                        </td>
                        <td style={td}>{p.year}</td>
                        <td style={td}>Wk {p.week}</td>
                        <td style={td}>{p.startedWeeks}</td>
                        <td style={{ ...td, color: "#22c55e", fontWeight: 700 }}>{p.startedPoints}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
          <Link href="/waivers" style={{ color: "#60a5fa" }}>
            See Waiver Wire Heroes →
          </Link>
        </div>
      </main>
    </>
  );
}
export default function Page() {
  return (
    <Suspense
      fallback={
        <main style={{ maxWidth: 1100, margin: "0 auto", padding: 24 }}>Loading profile...</main>
      }
    >
      <ManagerProfile />
    </Suspense>
  );
}