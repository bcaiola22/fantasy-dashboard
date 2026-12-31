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
    const response = await fetch(
      `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/2026/segments/0/leagues/${leagueId}?view=mTeam`,
      {
        headers: {
          Cookie: `espn_s2=${espnS2}; SWID=${swid}`,
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );

    if (!response.ok) {
      return Response.json(
        { error: "Unable to load ESPN teams" },
        { status: 502 }
      );
    }

    const data = await response.json();

    if (!Array.isArray(data.teams)) {
      return Response.json(
        { error: "ESPN returned unexpected team data" },
        { status: 502 }
      );
    }

    const teams = data.teams.map((team: any) => {
      const ownerId = team.owners?.[0];

      const member = data.members?.find(
        (m: any) => m.id === ownerId
      );

      return {
        id: team.id,
        name:
          team.name ||
          [team.location, team.nickname]
            .filter(Boolean)
            .join(" ") ||
          `Team ${team.id}`,
        owner:
          [member?.firstName, member?.lastName]
            .filter(Boolean)
            .join(" ")
            .replace(/\s+/g, " ")
                        .trim()
            .replace(/\b\w/g, (c: string) => c.toUpperCase()) ||
          member?.displayName ||
          "Unknown",
      };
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