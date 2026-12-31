"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import NavBar from "../../Components/NavBar";

type TeamInfo = {
  id: number;
  name: string;
  owner: string;
};

type TeamStats = {
  id: number;
  rank: number;
  team: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
};

type Player = {
  id: number;
  name: string;
  position: string;
  lineupSlot: string;
  fantasyPoints: number | null;
  nflTeamId: number | null;
};
const nflTeams: Record<
  number,
  { name: string; abbreviation: string }
> = {
  1: { name: "Atlanta Falcons", abbreviation: "atl" },
  2: { name: "Buffalo Bills", abbreviation: "buf" },
  3: { name: "Chicago Bears", abbreviation: "chi" },
  4: { name: "Cincinnati Bengals", abbreviation: "cin" },
  5: { name: "Cleveland Browns", abbreviation: "cle" },
  6: { name: "Dallas Cowboys", abbreviation: "dal" },
  7: { name: "Denver Broncos", abbreviation: "den" },
  8: { name: "Detroit Lions", abbreviation: "det" },
  9: { name: "Green Bay Packers", abbreviation: "gb" },
  10: { name: "Tennessee Titans", abbreviation: "ten" },
  11: { name: "Indianapolis Colts", abbreviation: "ind" },
  12: { name: "Kansas City Chiefs", abbreviation: "kc" },
  13: { name: "Las Vegas Raiders", abbreviation: "lv" },
  14: { name: "Los Angeles Rams", abbreviation: "lar" },
  15: { name: "Miami Dolphins", abbreviation: "mia" },
  16: { name: "Minnesota Vikings", abbreviation: "min" },
  17: { name: "New England Patriots", abbreviation: "ne" },
  18: { name: "New Orleans Saints", abbreviation: "no" },
  19: { name: "New York Giants", abbreviation: "nyg" },
  20: { name: "New York Jets", abbreviation: "nyj" },
  21: { name: "Philadelphia Eagles", abbreviation: "phi" },
  22: { name: "Arizona Cardinals", abbreviation: "ari" },
  23: { name: "Pittsburgh Steelers", abbreviation: "pit" },
  24: { name: "Los Angeles Chargers", abbreviation: "lac" },
  25: { name: "San Francisco 49ers", abbreviation: "sf" },
  26: { name: "Seattle Seahawks", abbreviation: "sea" },
  27: { name: "Tampa Bay Buccaneers", abbreviation: "tb" },
  28: { name: "Washington Commanders", abbreviation: "wsh" },
  29: { name: "Carolina Panthers", abbreviation: "car" },
  30: { name: "Jacksonville Jaguars", abbreviation: "jax" },
  33: { name: "Baltimore Ravens", abbreviation: "bal" },
  34: { name: "Houston Texans", abbreviation: "hou" },
};

function PlayerPhoto({ player }: { player: Player }) {
  const [imageFailed, setImageFailed] = useState(false);

  const nflTeam = nflTeams[player.nflTeamId ?? -1];

  const imageUrl =
    player.position === "D/ST"
      ? nflTeam
        ? `https://a.espncdn.com/i/teamlogos/nfl/500/${nflTeam.abbreviation}.png`
        : null
      : player.id > 0
        ? `https://a.espncdn.com/i/headshots/nfl/players/full/${player.id}.png`
        : null;

  if (!imageUrl || imageFailed) {
    return (
      <div
        style={{
          width: "75px",
          height: "75px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "35px",
          flexShrink: 0,
        }}
      >
        🏈
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imageUrl}
      alt={`${player.name} photo`}
      width={75}
      height={75}
      loading="lazy"
      onError={() => setImageFailed(true)}
      style={{
        width: "75px",
        height: "75px",
        objectFit: "contain",
        borderRadius: "12px",
        backgroundColor: "#1e293b",
        flexShrink: 0,
      }}
    />
  );
}
function TeamProfileContent() {
  const params = useParams<{ id: string }>();
  const teamId = Number(params.id);

  const [team, setTeam] = useState<TeamInfo | null>(null);
  const [stats, setStats] = useState<TeamStats | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadProfile() {
      setLoading(true);
      setError("");

      try {
        const [teamsRes, statsRes, rosterRes] =
          await Promise.all([
            fetch("/api/teams", {
              signal: controller.signal,
              cache: "no-store",
            }),
            fetch("/api/league", {
              signal: controller.signal,
              cache: "no-store",
            }),
            fetch(`/api/roster/${teamId}`, {
              signal: controller.signal,
              cache: "no-store",
            }),
          ]);

        if (!teamsRes.ok || !statsRes.ok) {
          throw new Error("Unable to load team");
        }

        const teams = await teamsRes.json();
        const standings = await statsRes.json();

        if (
          !Array.isArray(teams) ||
          !Array.isArray(standings)
        ) {
          throw new Error("Invalid team data");
        }

        const selectedTeam = teams.find(
          (t: TeamInfo) => t.id === teamId
        );

        const selectedStats = standings.find(
          (t: TeamStats) => t.id === teamId
        );

        if (!selectedTeam || !selectedStats) {
          throw new Error("Team not found");
        }

        let rosterPlayers: Player[] = [];

        if (rosterRes.ok) {
          const rosterData = await rosterRes.json();

          if (Array.isArray(rosterData.players)) {
            rosterPlayers = rosterData.players;
          }
        }

        if (!controller.signal.aborted) {
          setTeam(selectedTeam);
          setStats(selectedStats);
          setPlayers(rosterPlayers);
        }
      } catch {
        if (!controller.signal.aborted) {
          setError("Unable to load team profile.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadProfile();

    return () => controller.abort();
  }, [teamId]);

  const starters = players.filter(
    (p) =>
      p.lineupSlot !== "Bench" &&
      p.lineupSlot !== "IR"
  );

  const bench = players.filter(
    (p) =>
      p.lineupSlot === "Bench" ||
      p.lineupSlot === "IR"
  );
  const posColor: Record<string, string> = {
    QB: "#ef4444",
    RB: "#22c55e",
    WR: "#38bdf8",
    TE: "#f97316",
    K: "#a78bfa",
    "D/ST": "#94a3b8",
  };

  const renderPlayers = (list: Player[], dim = false) =>
    list.map((player, index) => {
      const nflTeam = nflTeams[player.nflTeamId ?? -1];
      const c = posColor[player.position] ?? "#94a3b8";
      return (
        <div key={`${player.id ?? "unknown"}-${index}`} className={`lk-row ${dim ? "lk-dim" : ""}`}>
          <PlayerPhoto player={player} />
          <div style={{ flex: "1 1 160px", minWidth: 0 }}>
            <Link href={`/Players/${player.id}`} className="lk-name">
              {player.name} ↗
            </Link>
            <div className="lk-meta">
              <span className="lk-pos" style={{ color: c, borderColor: c }}>
                {player.lineupSlot === player.position || dim ? player.position : `${player.lineupSlot} · ${player.position}`}
              </span>
              {nflTeam?.name ?? "Free Agent"}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="lk-pts">
              {typeof player.fantasyPoints === "number" ? player.fantasyPoints.toFixed(1) : "—"}
            </div>
            <div className="lk-lbl">SEASON PTS</div>
          </div>
        </div>
      );
    });

  const games = stats ? Math.max(1, stats.wins + stats.losses + stats.ties) : 1;
  const inPlayoffs = stats ? Number(stats.rank) <= 6 : false;

  return (
    <>
      <NavBar />
      <style>{`
        .lk-back {
          display: inline-block; color: #facc15; text-decoration: none; font-family: "Oswald", sans-serif;
          letter-spacing: 1px; border: 1px solid rgba(250,204,21,0.4); border-radius: 8px; padding: 4px 12px;
        }
        .lk-back:hover { box-shadow: 0 0 12px rgba(250,204,21,0.4); }
        .lk-banner { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; margin-top: 14px; }
        .lk-seed {
          font-family: "Oswald", sans-serif; letter-spacing: 2px; font-size: 13px; padding: 3px 12px;
          border-radius: 999px; border: 1px solid #475569; color: #94a3b8;
        }
        .lk-seed.in { border-color: #facc15; color: #facc15; box-shadow: 0 0 10px rgba(250,204,21,0.3); }
        .lk-owner { color: #94a3b8; margin-top: 2px; }
        .lk-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 14px; margin: 22px 0 30px; }
        .lk-tile, .lk-box {
          border-radius: 14px;
          background:
            radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg, #0b1220, #04070d);
          border: 1px solid rgba(250,204,21,0.3);
          box-shadow: inset 0 0 30px rgba(0,0,0,0.6);
        }
        .lk-tile { padding: 16px; text-align: center; }
        .lk-tl { font-family: "Oswald", sans-serif; letter-spacing: 2px; font-size: 12px; color: #94a3b8; text-transform: uppercase; }
        .lk-tv {
          font-family: "DotGothic16", monospace; font-size: 36px; color: #facc15; margin-top: 6px;
          text-shadow: 0 0 8px rgba(250,204,21,0.8), 0 0 22px rgba(250,160,21,0.4);
        }
        .lk-box { padding: 18px; margin-top: 14px; }
        .lk-box h2 { margin: 0 0 10px; }
        .lk-row {
          display: flex; align-items: center; gap: 14px; padding: 10px 12px;
          border-bottom: 1px solid rgba(148,163,184,0.12); border-radius: 10px;
        }
        .lk-row:hover { background: rgba(34,197,94,0.06); }
        .lk-row img, .lk-row > div:first-child { width: 52px !important; height: 52px !important; font-size: 26px !important; }
        .lk-dim { opacity: 0.65; }
        .lk-name { color: #f8fafc; text-decoration: none; font-family: "Oswald", sans-serif; font-size: 18px; letter-spacing: .5px; }
        .lk-name:hover { color: #facc15; }
        .lk-meta { color: #94a3b8; font-size: 14px; display: flex; align-items: center; gap: 8px; margin-top: 2px; flex-wrap: wrap; }
        .lk-pos { font-family: "Rajdhani", sans-serif; font-weight: 700; font-size: 12px; border: 1px solid; border-radius: 6px; padding: 0 6px; }
        .lk-pts {
          font-family: "DotGothic16", monospace; font-size: 26px; color: #facc15;
          text-shadow: 0 0 6px rgba(250,204,21,0.6);
        }
        .lk-lbl { font-family: "Oswald", sans-serif; letter-spacing: 1.5px; font-size: 10px; color: #64748b; }
        @media (max-width: 600px) {
          .lk-tv { font-size: 28px; }
          .lk-pts { font-size: 20px; }
          .lk-name { font-size: 16px; }
        }
      `}</style>

      <main style={{ padding: "2rem", maxWidth: 1100, margin: "0 auto" }}>
        <Link href="/teams" className="lk-back">← Teams</Link>

        {loading && <p>Loading team profile...</p>}
        {error && <p role="alert">{error}</p>}

        {!loading && !error && team && stats && (
          <>
            <div className="lk-banner">
              <h1 style={{ margin: 0 }}>🏈 {team.name.trim()}</h1>
              {stats.rank != null && (
                <span className={`lk-seed ${inPlayoffs ? "in" : ""}`}>
                  {inPlayoffs ? `#${stats.rank} SEED` : `#${stats.rank}`}
                </span>
              )}
            </div>
            <div className="lk-owner">👤 {team.owner}</div>

            <div className="lk-tiles">
              <div className="lk-tile">
                <div className="lk-tl">🏆 Record</div>
                <div className="lk-tv">
                  {stats.wins}-{stats.losses}
                  {stats.ties > 0 ? `-${stats.ties}` : ""}
                </div>
              </div>
              <div className="lk-tile">
                <div className="lk-tl">🔥 Points For</div>
                <div className="lk-tv">{stats.pointsFor.toFixed(1)}</div>
              </div>
              <div className="lk-tile">
                <div className="lk-tl">🛡️ Points Against</div>
                <div className="lk-tv">{stats.pointsAgainst.toFixed(1)}</div>
              </div>
              <div className="lk-tile">
                <div className="lk-tl">📊 Per Game</div>
                <div className="lk-tv">{(stats.pointsFor / games).toFixed(1)}</div>
              </div>
              <div className="lk-tile">
                <div className="lk-tl">🎯 Seed</div>
                <div className="lk-tv">#{stats.rank ?? "—"}</div>
              </div>
            </div>

            {players.length === 0 ? (
              <p>No roster information available.</p>
            ) : (
              <>
                <div className="lk-box">
                  <h2>⭐ Starting Lineup</h2>
                  {renderPlayers(starters)}
                </div>
                <div className="lk-box" style={{ borderColor: "rgba(148,163,184,0.2)" }}>
                  <h2>🪑 Bench & IR</h2>
                  {renderPlayers(bench, true)}
                </div>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}

export default function TeamProfilePage() {
  return (
    <Suspense fallback={<p>Loading team profile...</p>}>
      <TeamProfileContent />
    </Suspense>
  );
}