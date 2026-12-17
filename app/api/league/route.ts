type ESPNTeam = {
  id: number;
  name?: string;
  location?: string;
  nickname?: string;
  playoffSeed?: number;
  record?: {
    overall?: {
      wins?: number;
      losses?: number;
      ties?: number;
      pointsFor?: number;
      pointsAgainst?: number;
    };
  };
};

export async function GET() {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const espnS2 = process.env.ESPN_S2;
  const swid = process.env.ESPN_SWID;

  if (!leagueId || !espnS2 || !swid) {
    return Response.json(
      { error: "ESPN configuration missing" },
      { status: 500 }
    );
  }

  try {
    const url =
      `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/2026/segments/0/leagues/${leagueId}?view=mTeam&view=mStandings`;

    const response = await fetch(url, {
      headers: {
        Cookie: `espn_s2=${espnS2}; SWID=${swid}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return Response.json(
        { error: "Unable to retrieve ESPN standings" },
        { status: 502 }
      );
    }

    const data = await response.json();

    if (!Array.isArray(data.teams)) {
      return Response.json(
        { error: "Unexpected ESPN response" },
        { status: 502 }
      );
    }

    const teams = (data.teams as ESPNTeam[]).map((team) => {
      const record = team.record?.overall;

      return {
        id: team.id,
        rank: team.playoffSeed,
        team:
          team.name ||
          [team.location, team.nickname]
            .filter(Boolean)
            .join(" ") ||
          `Team ${team.id}`,
        wins: record?.wins ?? 0,
        losses: record?.losses ?? 0,
        ties: record?.ties ?? 0,
        record: `${record?.wins ?? 0}-${record?.losses ?? 0}`,
        pointsFor: record?.pointsFor ?? 0,
        pointsAgainst: record?.pointsAgainst ?? 0,
      };
    });

    teams.sort((a, b) => {
      const rankA = a.rank || 999;
      const rankB = b.rank || 999;

      return rankA - rankB;
    });

    return Response.json(teams, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return Response.json(
      { error: "ESPN connection failed" },
      { status: 502 }
    );
  }
}