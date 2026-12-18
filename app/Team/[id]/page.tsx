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

  const renderPlayers = (list: Player[]) =>
    list.map((player, index) => {
      const nflTeam = nflTeams[player.nflTeamId ?? -1];

      return (
        <div
          key={`${player.id ?? "unknown"}-${index}`}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "20px",
            padding: "20px",
            marginBottom: "12px",
            backgroundColor: "#0f172a",
            borderRadius: "12px",
            border: "1px solid #334155",
            flexWrap: "wrap",
          }}
        >
          <PlayerPhoto player={player} />

          <div style={{ flex: "1 1 180px" }}>
            <Link
  href={`/Players/${player.id}`}
  style={{
    color: "#ffffff",
    textDecoration: "none",
  }}
>
  <h3
    style={{
      fontSize: "20px",
      marginBottom: "5px",
    }}
  >
    {player.name} ↗
  </h3>
</Link>

            <p style={{ color: "#94a3b8" }}>
              🏟️ {nflTeam?.name ?? "NFL Team Unavailable"}
            </p>

            <p>Position: {player.position}</p>

            <p>Lineup Slot: {player.lineupSlot}</p>
          </div>

          <div
            style={{
              textAlign: "center",
              backgroundColor: "#1e293b",
              padding: "15px",
              borderRadius: "10px",
              minWidth: "130px",
            }}
          >
            <p
              style={{
                color: "#94a3b8",
                fontSize: "13px",
              }}
            >
              SEASON POINTS
            </p>

            <h2
              style={{
                color: "#22c55e",
                fontSize: "26px",
                marginTop: "5px",
              }}
            >
              {typeof player.fantasyPoints === "number"
                ? player.fantasyPoints.toFixed(2)
                : "N/A"}
            </h2>
          </div>
        </div>
      );
    });

  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        <Link href="/Teams">← Back to Teams</Link>

        {loading && <p>Loading team profile...</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && team && stats && (
          <>
            <h1>🏈 {team.name}</h1>

            <p>👤 Owner: {team.owner}</p>

            <div className="card">
              <h2>🏆 Season Record</h2>
              <p>
                {stats.wins}-{stats.losses}
                {stats.ties > 0 ? `-${stats.ties}` : ""}
              </p>
            </div>

            <div className="card">
              <h2>🔥 Points Scored</h2>
              <p>{stats.pointsFor.toFixed(2)}</p>
            </div>

            <div className="card">
              <h2>🛡️ Points Against</h2>
              <p>{stats.pointsAgainst.toFixed(2)}</p>
            </div>

            <div className="card">
              <h2>📊 Average Points Per Game</h2>
              <p>
                {(
                  stats.pointsFor /
                  Math.max(
                    1,
                    stats.wins + stats.losses + stats.ties
                  )
                ).toFixed(2)}
              </p>
            </div>

            <div className="card">
              <h2>🏆 ESPN Playoff Seed</h2>
              <p>{stats.rank ?? "Unavailable"}</p>
            </div>

            <h1 style={{ marginTop: "35px" }}>
              🏈 Team Roster
            </h1>

            {players.length === 0 ? (
              <p>
                No roster information available.
              </p>
            ) : (
              <>
                <div className="card">
                  <h2>⭐ Starting Lineup</h2>
                  {renderPlayers(starters)}
                </div>

                <div className="card">
                  <h2>🪑 Bench & Injured Reserve</h2>
                  {renderPlayers(bench)}
                </div>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}export default function TeamProfilePage() {
  return (
    <Suspense fallback={<p>Loading team profile...</p>}>
      <TeamProfileContent />
    </Suspense>
  );
}