"use client";

import { useEffect, useState, type CSSProperties } from "react";
import NavBar from "../Components/NavBar";
import ThisWeekInHistory from "../Components/ThisWeekInHistory";

type Champion = {
  year: number;
  team: string;
  manager: string;
  runnerUp: string;
  score: string;
};

type Standing = {
  ownerId: string;
  manager: string;
  latestTeam: string;
  seasons: number;
  wins: number;
  losses: number;
  ties: number;
  titles: number;
  finals: number;
  championYears: number[];
  winPercentage: number;
  pointsPerGame: number;
    playoffYears: number[];
  playoffWins: number;
  playoffLosses: number;
  playoffWinPercentage: number;
    history: {
    year: number;
    team: string;
    wins: number;
    losses: number;
    ties: number;
    pointsFor: number;
    seed: number | null;
    result: string;
  }[];
};

type ScoreRecord = { year: number; week: number; team: string; manager: string; points: number };
type MarginRecord = { year: number; week: number; winner: string; loser: string; margin: number; score: string };

type H2H = {
  ownerId: string;
  opponentId: string;
  wins: number;
  losses: number;
  ties: number;
  playoffWins: number;
  playoffLosses: number;
  pointsFor: number;
  pointsAgainst: number;
  lastMeeting: { year: number; week: number; score: string; result: string; playoff: boolean } | null;
};
type GameRow = {
  year: number;
  week: number;
  team: string;
  opponent: string;
  score: string;
  points: number;
};

type Streak = { length: number; manager: string; start: string; end: string };

type TrashTalk = {
  mostPointsInLoss: GameRow | null;
  fewestPointsInWin: GameRow | null;
  unluckiestSeason: {
    year: number;
    team: string;
    manager: string;
    pointsAgainst: number;
    perGame: number;
    wins: number;
    losses: number;
  } | null;
  longestWinStreak: Streak;
  longestLosingStreak: Streak;
};

type AllTimeData = {
  headToHead: H2H[];
    highestPlayoffScore: ScoreRecord | null;
      trashTalk: TrashTalk;
  seasonsLoaded: number[];
  champions: Champion[];
  standings: Standing[];
  highestScore: ScoreRecord | null;
  lowestScore: ScoreRecord | null;
  biggestBlowout: MarginRecord | null;
  closestVictory: MarginRecord | null;
};

const card = (color: string) =>
  ({
    background:
      "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px, linear-gradient(180deg, #0b1220, #04070d)",
    padding: "22px",
    borderRadius: "16px",
    border: `1px solid ${color}66`,
    boxShadow: `inset 0 0 30px rgba(0,0,0,0.6), 0 0 18px ${color}1a`,
    "--c": color,
  }) as CSSProperties;

export default function RecordBookPage() {
  const [data, setData] = useState<AllTimeData | null>(null);
  const [error, setError] = useState("");
    const [managerA, setManagerA] = useState("");
  const [managerB, setManagerB] = useState("");

  // Default matchup: Brandon vs. Chris (2023 final rematch).
  useEffect(() => {
    if (!data || managerA) return;
    const find = (name: string) =>
      data.standings.find((s) => s.manager.toLowerCase().includes(name))?.ownerId;
        const params = new URLSearchParams(window.location.search);
    const valid = (id: string | null) =>
      id && data.standings.some((s) => s.ownerId === id) ? id : undefined;

    setManagerA(valid(params.get("a")) ?? find("caiola") ?? data.standings[0]?.ownerId ?? "");
    setManagerB(valid(params.get("b")) ?? find("malantonio") ?? data.standings[1]?.ownerId ?? "");
  }, [data, managerA]);
  
  const [careerId, setCareerId] = useState("");

    const [copied, setCopied] = useState("");

  useEffect(() => {
    if (!data || careerId) return;
        const params = new URLSearchParams(window.location.search);
    const shared = params.get("career");
    const me = data.standings.find((s) => s.manager.toLowerCase().includes("caiola"));

    setCareerId(
      (shared && data.standings.some((s) => s.ownerId === shared) ? shared : undefined) ??
        me?.ownerId ??
        data.standings[0]?.ownerId ??
        ""
    );

    // Jump to the shared section once the page has loaded.
    if (window.location.hash) {
      setTimeout(() => {
        document
          .getElementById(window.location.hash.slice(1))
          ?.scrollIntoView({ behavior: "smooth" });
      }, 300);
    }
  }, [data, careerId]);

  useEffect(() => {
    fetch("/api/alltime", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then(setData)
      .catch(() => setError("Unable to load the Record Book."));
  }, []);
  const MIN_SEASONS = 3;
  const qualified = data?.standings.filter((s) => s.seasons >= MIN_SEASONS) ?? [];
  const guests = data?.standings.filter((s) => s.seasons < MIN_SEASONS) ?? [];
    const playoffLeaders = [...(data?.standings ?? [])]
    .filter((s) => s.playoffYears.length > 0)
    .sort(
      (a, b) =>
        b.titles - a.titles ||
        b.playoffWins - a.playoffWins ||
        b.playoffWinPercentage - a.playoffWinPercentage
    );
    const managerList = [...(data?.standings ?? [])].sort((a, b) =>
    a.manager.localeCompare(b.manager)
  );
  const nameOf = (id: string) =>
    data?.standings.find((s) => s.ownerId === id)?.manager ?? "";
  const rivalry = data?.headToHead.find(
    (r) => r.ownerId === managerA && r.opponentId === managerB
  );
  const career = data?.standings.find((s) => s.ownerId === careerId);
  const history = [...(career?.history ?? [])].sort((a, b) => b.year - a.year);

  const pct = (w: number, l: number, t: number) =>
    w + l + t > 0 ? (w + t * 0.5) / (w + l + t) : 0;

  const bestSeason = [...history].sort(
    (a, b) =>
      pct(b.wins, b.losses, b.ties) - pct(a.wins, a.losses, a.ties) ||
      b.pointsFor - a.pointsFor
  )[0];

  const worstSeason = [...history].sort(
    (a, b) =>
      pct(a.wins, a.losses, a.ties) - pct(b.wins, b.losses, b.ties) ||
      a.pointsFor - b.pointsFor
  )[0];

  const rivals = (data?.headToHead ?? [])
    .filter((r) => r.ownerId === careerId)
    .map((r) => {
      const w = r.wins + r.playoffWins;
      const l = r.losses + r.playoffLosses;
      return { ...r, w, l, games: w + l + r.ties, pct: pct(w, l, r.ties) };
    })
    .filter((r) => r.games >= 3);

  const nemesis = [...rivals].sort((a, b) => a.pct - b.pct || b.games - a.games)[0];
  const victim = [...rivals].sort((a, b) => b.pct - a.pct || b.games - a.games)[0];
  const mostPlayed = [...rivals].sort((a, b) => b.games - a.games)[0];

  const resultBadge: Record<string, { label: string; color: string }> = {
    Champion: { label: "🏆 Champion", color: "#facc15" },
    "Runner-up": { label: "🥈 Runner-up", color: "#cbd5e1" },
    "Made Playoffs": { label: "🎟️ Playoffs", color: "#22c55e" },
    "Missed Playoffs": { label: "❌ Missed", color: "#94a3b8" },
  };
  const copyLink = async (params: Record<string, string>, section: string) => {
    const url = `${window.location.origin}/record-book?${new URLSearchParams(params).toString()}#${section}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(section);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      window.prompt("Copy this link:", url);
    }
  };

   const shareButton = {
    background: "#04070d",
    color: "#facc15",
    border: "1px solid rgba(250,204,21,0.5)",
    borderRadius: "10px",
    padding: "10px 14px",
    fontSize: "14px",
    fontFamily: "'Oswald', sans-serif",
    letterSpacing: "2px",
    textTransform: "uppercase" as const,
    cursor: "pointer",
  };

  const selectStyle = {
    backgroundColor: "#04070d",
    color: "#f8fafc",
    border: "1px solid rgba(250,204,21,0.45)",
    borderRadius: "10px",
    padding: "10px 14px",
    fontSize: "16px",
    minWidth: "200px",
  };
  return (
    <>
      <NavBar />

      <style>{`
        .rb > h2 {
          border-left: 4px solid #facc15;
          padding-left: 12px;
        }
                .rb div h1 {
          font-family: 'DotGothic16', monospace !important;
          font-size: 40px !important;
          font-weight: 400 !important;
          letter-spacing: 2px;
          color: var(--c, #facc15) !important;
          text-shadow: 0 0 14px var(--c, #facc15) !important;
          margin: 8px 0;
        }
        .rb div > h3:first-child {
          font-family: 'Oswald', sans-serif;
          font-size: 14px;
          letter-spacing: 3px;
          text-transform: uppercase;
          color: #94a3b8;
          margin: 0;
        }
        .rb table {
          background:
            radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg, #0b1220, #04070d) !important;
          border: 1px solid rgba(250,204,21,0.3);
          border-radius: 14px;
          border-collapse: separate !important;
          border-spacing: 0;
          overflow: hidden;
        }
        .rb th {
          font-family: 'Oswald', sans-serif;
          font-size: 12px;
          letter-spacing: 2px;
          text-transform: uppercase;
          color: #facc15;
          background: rgba(250,204,21,0.06);
          border-bottom: 1px solid rgba(250,204,21,0.3);
        }
        .rb tbody tr { border-top: none !important; }
        .rb tbody td { border-top: 1px solid #1e293b; }
        .rb tbody tr:nth-child(even) { background: rgba(255,255,255,0.02); }
        .rb tbody tr:hover { background: rgba(250,204,21,0.06); }
        .rb-banners {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
          gap: 15px;
          margin-top: 15px;
        }
        .rb-banner {
          position: relative;
          overflow: hidden;
          text-align: center;
          padding: 24px 16px 20px;
          border-radius: 14px;
          border: 2px solid #facc15;
          background:
            radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg, #1a1405, #04070d);
          box-shadow: 0 0 22px rgba(250,204,21,0.15), inset 0 0 30px rgba(0,0,0,0.7);
        }
        .rb-banner::before {
          content: "🏆";
          position: absolute;
          font-size: 130px;
          opacity: 0.07;
          left: 50%;
          top: 45%;
          transform: translate(-50%, -50%);
          pointer-events: none;
        }
        .rb-year {
          font-family: 'DotGothic16', monospace;
          font-size: 34px;
          color: #facc15;
          letter-spacing: 3px;
          text-shadow: 0 0 14px rgba(250,204,21,0.8);
        }
        .rb-team {
          font-family: 'Oswald', sans-serif;
          font-size: 19px;
          text-transform: uppercase;
          color: #f8fafc;
          margin-top: 6px;
        }
        .rb-score {
          font-family: 'DotGothic16', monospace;
          color: #22c55e;
          margin-top: 8px;
          padding-bottom: 14px;
        }
      `}</style>

      <main className="rb" style={{ padding: "30px", maxWidth: "1200px", margin: "auto" }}>
        <h1>📖 PJP BOYS All-Time Record Book</h1>
        <p style={{ color: "#94a3b8" }}>
          {data
            ? `${Math.min(...data.seasonsLoaded)}–${Math.max(...data.seasonsLoaded)} · ${data.seasonsLoaded.length} seasons`
            : "Every season of PJP BOYS history"}
        </p>

        {!data && !error && <p>Loading league history... (this takes a few seconds)</p>}
        {error && <p role="alert">{error}</p>}

        {data && (
          <>
            {/* Championship Banners */}
                        <h2 style={{ marginTop: "35px" }}>🏆 Championship Banners</h2>
            <div className="rb-banners">
              {data.champions.map((c) => (
                <div key={c.year} className="rb-banner">
                  <div className="rb-year">{c.year}</div>
                  <div className="rb-team">{c.team.trim()}</div>
                  <div style={{ color: "#cbd5e1" }}>{c.manager}</div>
                  <div style={{ color: "#94a3b8", fontSize: "14px", marginTop: "8px" }}>
                    def. {c.runnerUp.trim()}
                  </div>
                  <div className="rb-score">{c.score}</div>
                </div>
              ))}
            </div>

            {/* All-Time Records */}
            <h2 style={{ marginTop: "40px" }}>🔥 All-Time Records</h2>
            <p style={{ color: "#94a3b8" }}>Regular-season games only.</p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
                gap: "15px",
                marginTop: "15px",
              }}
            >
              <div style={card("#22c55e")}>
                <h3>🔥 Highest Score Ever</h3>
                {data.highestScore && (
                  <>
                    <h1 style={{ color: "#22c55e" }}>{data.highestScore.points.toFixed(2)}</h1>
                    <p>{data.highestScore.team}</p>
                    <p style={{ color: "#94a3b8" }}>
                      {data.highestScore.year} · Week {data.highestScore.week}
                    </p>
                  </>
                )}
              </div>

              <div style={card("#60a5fa")}>
                <h3>🧊 Lowest Score Ever</h3>
                {data.lowestScore && (
                  <>
                    <h1 style={{ color: "#60a5fa" }}>{data.lowestScore.points.toFixed(2)}</h1>
                    <p>{data.lowestScore.team}</p>
                    <p style={{ color: "#94a3b8" }}>
                      {data.lowestScore.year} · Week {data.lowestScore.week}
                    </p>
                  </>
                )}
              </div>

              <div style={card("#f97316")}>
                <h3>💥 Biggest Blowout Ever</h3>
                {data.biggestBlowout && (
                  <>
                    <h1 style={{ color: "#f97316" }}>{data.biggestBlowout.margin.toFixed(2)} PTS</h1>
                    <p>
                      {data.biggestBlowout.winner} def. {data.biggestBlowout.loser}
                    </p>
                    <p style={{ color: "#94a3b8" }}>
                      {data.biggestBlowout.score} · {data.biggestBlowout.year} Week{" "}
                      {data.biggestBlowout.week}
                    </p>
                  </>
                )}
              </div>

              <div style={card("#eab308")}>
                <h3>😱 Closest Win Ever</h3>
                {data.closestVictory && (
                  <>
                    <h1 style={{ color: "#eab308" }}>{data.closestVictory.margin.toFixed(2)} PTS</h1>
                    <p>
                      {data.closestVictory.winner} def. {data.closestVictory.loser}
                    </p>
                    <p style={{ color: "#94a3b8" }}>
                      {data.closestVictory.score} · {data.closestVictory.year} Week{" "}
                      {data.closestVictory.week}
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* All-Time Standings */}
            <h2 style={{ marginTop: "40px" }}>📈 All-Time Manager Standings</h2>
            <p style={{ color: "#94a3b8" }}>
                            Regular-season records, ranked by titles, then win %. Minimum 3 seasons.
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
                    {["#", "Manager", "Current Team", "Seasons", "Record", "Win %", "PPG", "🏆", "Finals"].map(
                      (h) => (
                        <th key={h} style={{ padding: "12px" }}>
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                {qualified.map((s, i) => (
                    <tr key={s.ownerId} style={{ borderTop: "1px solid #334155" }}>
                      <td style={{ padding: "12px" }}>{i + 1}</td>
                      <td style={{ padding: "12px", fontWeight: "bold" }}>{s.manager}</td>
                      <td style={{ padding: "12px" }}>{s.latestTeam}</td>
                      <td style={{ padding: "12px" }}>{s.seasons}</td>
                      <td style={{ padding: "12px" }}>
                        {s.wins}-{s.losses}
                        {s.ties > 0 ? `-${s.ties}` : ""}
                      </td>
                      <td style={{ padding: "12px" }}>{(s.winPercentage * 100).toFixed(1)}%</td>
                      <td style={{ padding: "12px" }}>{s.pointsPerGame.toFixed(1)}</td>
                      <td style={{ padding: "12px", color: "#facc15" }}>
                        {s.titles > 0 ? `${s.titles} (${s.championYears.join(", ")})` : "—"}
                      </td>
                      <td style={{ padding: "12px" }}>{s.finals}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
                        {guests.length > 0 && (
              <div style={{ ...card("#475569"), marginTop: "20px" }}>
                <h3>👋 Guest Appearances</h3>
                <p style={{ color: "#94a3b8", marginBottom: "10px" }}>
                  Managers with fewer than {MIN_SEASONS} seasons.
                </p>
                {guests.map((s) => (
                  <p key={s.ownerId} style={{ marginTop: "6px" }}>
                    <strong>{s.manager}</strong> ({s.latestTeam}) · {s.seasons}{" "}
                    {s.seasons === 1 ? "season" : "seasons"} · {s.wins}-{s.losses}
                    {s.ties > 0 ? `-${s.ties}` : ""} ·{" "}
                    {(s.winPercentage * 100).toFixed(1)}%
                  </p>
                ))}
              </div>
            )}
                        {/* Trash Talk */}
            <h2 style={{ marginTop: "40px" }}>🗑️ Trash-Talk Stats</h2>
            <p style={{ color: "#94a3b8" }}>Regular-season games only. Screenshot responsibly.</p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
                gap: "15px",
                marginTop: "15px",
              }}
            >
              {data.trashTalk.mostPointsInLoss && (
                <div style={card("#ef4444")}>
                  <h3>😭 Most Points in a Loss</h3>
                  <h1 style={{ color: "#ef4444" }}>
                    {data.trashTalk.mostPointsInLoss.points.toFixed(2)}
                  </h1>
                  <p>
                    {data.trashTalk.mostPointsInLoss.team} lost to{" "}
                    {data.trashTalk.mostPointsInLoss.opponent}
                  </p>
                  <p style={{ color: "#94a3b8" }}>
                    {data.trashTalk.mostPointsInLoss.score} ·{" "}
                    {data.trashTalk.mostPointsInLoss.year} Week{" "}
                    {data.trashTalk.mostPointsInLoss.week}
                  </p>
                </div>
              )}

              {data.trashTalk.fewestPointsInWin && (
                <div style={card("#22c55e")}>
                  <h3>🍀 Luckiest Win</h3>
                  <h1 style={{ color: "#22c55e" }}>
                    {data.trashTalk.fewestPointsInWin.points.toFixed(2)}
                  </h1>
                  <p>
                    {data.trashTalk.fewestPointsInWin.team} beat{" "}
                    {data.trashTalk.fewestPointsInWin.opponent}
                  </p>
                  <p style={{ color: "#94a3b8" }}>
                    {data.trashTalk.fewestPointsInWin.score} ·{" "}
                    {data.trashTalk.fewestPointsInWin.year} Week{" "}
                    {data.trashTalk.fewestPointsInWin.week}
                  </p>
                </div>
              )}

              {data.trashTalk.unluckiestSeason && (
                <div style={card("#60a5fa")}>
                  <h3>⛈️ Unluckiest Season</h3>
                  <h1 style={{ color: "#60a5fa" }}>
                    {data.trashTalk.unluckiestSeason.perGame.toFixed(1)}
                  </h1>
                  <p>points allowed per game</p>
                  <p>
                    {data.trashTalk.unluckiestSeason.team} (
                    {data.trashTalk.unluckiestSeason.manager})
                  </p>
                  <p style={{ color: "#94a3b8" }}>
                    {data.trashTalk.unluckiestSeason.year} ·{" "}
                    {data.trashTalk.unluckiestSeason.wins}-
                    {data.trashTalk.unluckiestSeason.losses} ·{" "}
                    {data.trashTalk.unluckiestSeason.pointsAgainst.toFixed(1)} total
                  </p>
                </div>
              )}

              <div style={card("#f97316")}>
                <h3>🔥 Longest Win Streak</h3>
                <h1 style={{ color: "#f97316" }}>
                  {data.trashTalk.longestWinStreak.length}
                  <span style={{ fontSize: "20px" }}> STRAIGHT</span>
                </h1>
                <p>{data.trashTalk.longestWinStreak.manager}</p>
                <p style={{ color: "#94a3b8" }}>
                  {data.trashTalk.longestWinStreak.start} → {data.trashTalk.longestWinStreak.end}
                </p>
              </div>

              <div style={card("#94a3b8")}>
                <h3>💀 Longest Losing Streak</h3>
                <h1 style={{ color: "#94a3b8" }}>
                                   {data.trashTalk.longestLosingStreak.length}
                  <span style={{ fontSize: "20px" }}> STRAIGHT</span>
                </h1>
                <p>{data.trashTalk.longestLosingStreak.manager}</p>
                <p style={{ color: "#94a3b8" }}>
                  {data.trashTalk.longestLosingStreak.start} →{" "}
                  {data.trashTalk.longestLosingStreak.end}
                </p>
              </div>
            </div>

                             {/* Manager Careers */}
                        <h2 id="career" style={{ marginTop: "40px" }}>👤 Manager Careers</h2>

            <select
              value={careerId}
              onChange={(e) => setCareerId(e.target.value)}
              style={{ ...selectStyle, marginTop: "15px" }}
            >
              {managerList.map((m) => (
                <option key={m.ownerId} value={m.ownerId}>
                  {m.manager}
                </option>
              ))}
            </select>
            
            <button
              onClick={() => copyLink({ career: careerId }, "career")}
              style={{ ...shareButton, marginLeft: "10px" }}
            >
              {copied === "career" ? "✅ Link copied!" : "🔗 Copy Link"}
            </button>

            {career && (
              <div style={{ ...card("#a78bfa"), marginTop: "15px" }}>
                <h2 style={{ color: "#a78bfa" }}>{career.manager}</h2>
                <p style={{ color: "#94a3b8" }}>Currently: {career.latestTeam}</p>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 140px), 1fr))",
                    gap: "15px",
                    marginTop: "20px",
                    textAlign: "center",
                  }}
                >
                  {[
                    ["Seasons", career.seasons],
                    ["Record", `${career.wins}-${career.losses}${career.ties ? `-${career.ties}` : ""}`],
                    ["Win %", `${(career.winPercentage * 100).toFixed(1)}%`],
                    ["PPG", career.pointsPerGame.toFixed(1)],
                    ["Playoffs", `${career.playoffWins}-${career.playoffLosses}`],
                    ["Titles", career.titles > 0 ? `🏆 ${career.titles}` : "—"],
                  ].map(([label, value]) => (
                    <div key={label as string}>
                      <p style={{ color: "#94a3b8" }}>{label}</p>
                      <h3>{value}</h3>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
                    gap: "15px",
                    marginTop: "25px",
                  }}
                >
                  {bestSeason && (
                    <div style={card("#22c55e")}>
                      <p style={{ color: "#94a3b8" }}>⭐ Best Season</p>
                      <h3>
                        {bestSeason.year}: {bestSeason.wins}-{bestSeason.losses}
                      </h3>
                      <p>{bestSeason.team}</p>
                    </div>
                  )}
                  {worstSeason && (
                    <div style={card("#60a5fa")}>
                      <p style={{ color: "#94a3b8" }}>🥶 Worst Season</p>
                      <h3>
                        {worstSeason.year}: {worstSeason.wins}-{worstSeason.losses}
                      </h3>
                      <p>{worstSeason.team}</p>
                    </div>
                  )}
                  {nemesis && (
                    <div style={card("#ef4444")}>
                      <p style={{ color: "#94a3b8" }}>😈 Nemesis</p>
                      <h3>{nameOf(nemesis.opponentId)}</h3>
                      <p>
                        {nemesis.w}-{nemesis.l}
                        {nemesis.ties ? `-${nemesis.ties}` : ""} all-time
                      </p>
                    </div>
                  )}
                  {victim && (
                    <div style={card("#f97316")}>
                      <p style={{ color: "#94a3b8" }}>🎯 Favorite Victim</p>
                      <h3>{nameOf(victim.opponentId)}</h3>
                      <p>
                        {victim.w}-{victim.l}
                        {victim.ties ? `-${victim.ties}` : ""} all-time
                      </p>
                    </div>
                  )}
                  {mostPlayed && (
                    <div style={card("#eab308")}>
                      <p style={{ color: "#94a3b8" }}>🔁 Most-Played Rival</p>
                      <h3>{nameOf(mostPlayed.opponentId)}</h3>
                      <p>
                        {mostPlayed.games} games · {mostPlayed.w}-{mostPlayed.l}
                      </p>
                    </div>
                  )}
                </div>

                <h3 style={{ marginTop: "25px" }}>📅 Year by Year</h3>
                <div style={{ overflowX: "auto", marginTop: "10px" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ color: "#94a3b8", textAlign: "left" }}>
                        {["Year", "Team", "Record", "Points", "Seed", "Result"].map((h) => (
                          <th key={h} style={{ padding: "10px" }}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((h) => {
                        const badge = resultBadge[h.result] ?? { label: h.result, color: "white" };
                        return (
                          <tr key={h.year} style={{ borderTop: "1px solid #334155" }}>
                            <td style={{ padding: "10px", fontWeight: "bold" }}>{h.year}</td>
                            <td style={{ padding: "10px" }}>{h.team}</td>
                            <td style={{ padding: "10px" }}>
                              {h.wins}-{h.losses}
                              {h.ties ? `-${h.ties}` : ""}
                            </td>
                            <td style={{ padding: "10px" }}>{h.pointsFor.toFixed(1)}</td>
                            <td style={{ padding: "10px" }}>{h.seed ? `#${h.seed}` : "—"}</td>
                            <td style={{ padding: "10px", color: badge.color, fontWeight: "bold" }}>
                              {badge.label}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
       
                        
                        {/* Playoff Records */}
            <h2 style={{ marginTop: "40px" }}>🏟️ Playoff Records</h2>
            <p style={{ color: "#94a3b8" }}>
              Winners-bracket games only. Consolation games excluded.
            </p>

            {data.highestPlayoffScore && (
              <div style={{ ...card("#facc15"), marginTop: "15px", maxWidth: "400px" }}>
                <h3>🔥 Highest Playoff Score Ever</h3>
                <h1 style={{ color: "#facc15" }}>
                  {data.highestPlayoffScore.points.toFixed(2)}
                </h1>
                <p>
                  {data.highestPlayoffScore.team} ({data.highestPlayoffScore.manager})
                </p>
                <p style={{ color: "#94a3b8" }}>
                  {data.highestPlayoffScore.year} Playoffs
                </p>
              </div>
            )}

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
                    {["#", "Manager", "Appearances", "Playoff W-L", "Playoff Win %", "Finals", "🏆"].map(
                      (h) => (
                        <th key={h} style={{ padding: "12px" }}>
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {playoffLeaders.map((s, i) => (
                    <tr key={s.ownerId} style={{ borderTop: "1px solid #334155" }}>
                      <td style={{ padding: "12px" }}>{i + 1}</td>
                      <td style={{ padding: "12px", fontWeight: "bold" }}>{s.manager}</td>
                      <td style={{ padding: "12px" }}>{s.playoffYears.length}</td>
                      <td style={{ padding: "12px" }}>
                        {s.playoffWins}-{s.playoffLosses}
                      </td>
                      <td style={{ padding: "12px" }}>
                        {(s.playoffWinPercentage * 100).toFixed(1)}%
                      </td>
                      <td style={{ padding: "12px" }}>{s.finals}</td>
                      <td style={{ padding: "12px", color: "#facc15" }}>
                        {s.titles > 0 ? s.titles : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

                        {/* Head-to-Head */}
                        <h2 id="h2h" style={{ marginTop: "40px" }}>⚔️ Head-to-Head</h2>
            <p style={{ color: "#94a3b8" }}>
              Regular season and playoffs. Consolation games excluded.
            </p>

            <div style={{ ...card("#ef4444"), marginTop: "15px" }}>
              <div
                style={{
                  display: "flex",
                  gap: "15px",
                  alignItems: "center",
                  justifyContent: "center",
                  flexWrap: "wrap",
                }}
              >
                <select value={managerA} onChange={(e) => setManagerA(e.target.value)} style={selectStyle}>
                  {managerList.map((m) => (
                    <option key={m.ownerId} value={m.ownerId}>
                      {m.manager}
                    </option>
                  ))}
                </select>

                <strong style={{ fontSize: "20px", color: "#ef4444" }}>VS</strong>

                <select value={managerB} onChange={(e) => setManagerB(e.target.value)} style={selectStyle}>
                  {managerList.map((m) => (
                    <option key={m.ownerId} value={m.ownerId}>
                      {m.manager}
                    </option>
                  ))}
                </select>
                             <button
               onClick={() => copyLink({ a: managerA, b: managerB }, "h2h")}
               style={shareButton}
             >
               {copied === "h2h" ? "✅ Link copied!" : "🔗 Copy Link"}
             </button>
              </div>

              {managerA === managerB ? (
                <p style={{ textAlign: "center", marginTop: "25px", color: "#94a3b8" }}>
                  Pick two different managers.
                </p>
              ) : !rivalry ? (
                <p style={{ textAlign: "center", marginTop: "25px", color: "#94a3b8" }}>
                  These two have never played each other.
                </p>
              ) : (
                <div style={{ textAlign: "center", marginTop: "25px" }}>
                  <h1 style={{ fontSize: "52px", color: "#ef4444" }}>
                    {rivalry.wins + rivalry.playoffWins}–{rivalry.losses + rivalry.playoffLosses}
                    {rivalry.ties > 0 ? `–${rivalry.ties}` : ""}
                  </h1>

                  <p style={{ fontSize: "18px", marginTop: "5px" }}>
                    {rivalry.wins + rivalry.playoffWins > rivalry.losses + rivalry.playoffLosses
                      ? `${nameOf(managerA)} leads the series`
                      : rivalry.wins + rivalry.playoffWins < rivalry.losses + rivalry.playoffLosses
                      ? `${nameOf(managerB)} leads the series`
                      : "Series is tied"}
                  </p>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))",
                      gap: "15px",
                      marginTop: "25px",
                    }}
                  >
                    <div>
                      <p style={{ color: "#94a3b8" }}>Regular Season</p>
                      <h3>
                        {rivalry.wins}–{rivalry.losses}
                        {rivalry.ties > 0 ? `–${rivalry.ties}` : ""}
                      </h3>
                    </div>
                    <div>
                      <p style={{ color: "#94a3b8" }}>Playoffs</p>
                      <h3>
                        {rivalry.playoffWins + rivalry.playoffLosses > 0
                          ? `${rivalry.playoffWins}–${rivalry.playoffLosses}`
                          : "Never met"}
                      </h3>
                    </div>
                    <div>
                      <p style={{ color: "#94a3b8" }}>Total Points</p>
                      <h3>
                        {rivalry.pointsFor.toFixed(1)} – {rivalry.pointsAgainst.toFixed(1)}
                      </h3>
                    </div>
                    <div>
                      <p style={{ color: "#94a3b8" }}>Last Meeting</p>
                      <h3>
                        {rivalry.lastMeeting
                          ? `${rivalry.lastMeeting.result} ${rivalry.lastMeeting.score}`
                          : "—"}
                      </h3>
                      {rivalry.lastMeeting && (
                        <p style={{ color: "#94a3b8", fontSize: "14px" }}>
                          {rivalry.lastMeeting.year} Week {rivalry.lastMeeting.week}
                          {rivalry.lastMeeting.playoff ? " · Playoffs" : ""}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
                <ThisWeekInHistory />
      </main>
    </>
  );
}