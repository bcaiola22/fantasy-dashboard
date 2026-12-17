export async function GET() {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const espnS2 = process.env.ESPN_S2;
  const swid = process.env.ESPN_SWID;

  if (!leagueId || !espnS2 || !swid) {
    return Response.json(
      { connected: false, message: "Configuration missing" },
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
        redirect: "manual",
        cache: "no-store",
      }
    );

    const isJson = response.headers
      .get("content-type")
      ?.includes("application/json");

    const connected = response.ok && Boolean(isJson);

    return Response.json(
      {
        connected,
        espnStatus: response.status,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch {
    return Response.json(
      { connected: false, message: "ESPN connection failed" },
      { status: 502 }
    );
  }
}