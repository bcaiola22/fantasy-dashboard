type AvailableSeason = {
  year: number;
  available: boolean;
  leagueName: string | null;
  teams: number | null;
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

  // Start with recent seasons.
  const years = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];

  const seasons: AvailableSeason[] = [];

  for (const year of years) {
    try {
      const url =
        `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${year}/segments/0/leagues/${leagueId}?view=mSettings&view=mTeam`;

      const response = await fetch(url, {
        headers: {
          Cookie: `espn_s2=${espnS2}; SWID=${swid}`,
          Accept: "application/json",
        },
        cache: "no-store",
      });

      if (!response.ok) {
        seasons.push({
          year,
          available: false,
          leagueName: null,
          teams: null,
        });

        continue;
      }

      const data = await response.json();

      const validLeague =
        Number(data.id) === Number(leagueId) &&
        Number(data.seasonId) === year &&
        Array.isArray(data.teams) &&
        data.teams.length > 0;

      seasons.push({
        year,
        available: validLeague,
        leagueName: validLeague
          ? data.settings?.name ?? null
          : null,
        teams: validLeague
          ? data.teams.length
          : null,
      });
    } catch {
      seasons.push({
        year,
        available: false,
        leagueName: null,
        teams: null,
      });
    }
  }

  return Response.json(
    { seasons },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  );
}