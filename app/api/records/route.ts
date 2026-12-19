type MatchupSide = {
  teamId?: number;
  totalPoints?: number;
};

type Matchup = {
  id?: number;
  matchupPeriodId?: number;
  winner?: string;
  home?: MatchupSide;
  away?: MatchupSide;
};

type ESPNTeam = {
  id: number;
  name?: string;
  location?: string;
  nickname?: string;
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
      `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/2026/segments/0/leagues/${leagueId}?view=mMatchupScore&view=mTeam`;

    const response = await fetch(url, {
      headers: {
        Cookie: `espn_s2=${espnS2}; SWID=${swid}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return Response.json(
        { error: "Unable to retrieve ESPN matchups" },
        { status: 502 }
      );
    }

    const data = await response.json();

    if (!Array.isArray(data.schedule)) {
      throw new Error("Matchup data unavailable");
    }

    const teams: ESPNTeam[] = Array.isArray(data.teams)
      ? data.teams
      : [];

    const getTeamName = (id: number) => {
      const team = teams.find((t) => t.id === id);

      return (
        team?.name ||
        [team?.location, team?.nickname]
          .filter(Boolean)
          .join(" ") ||
        `Team ${id}`
      );
    };

    const matchups = data.schedule as Matchup[];

    const completed = matchups.filter(
      (matchup) =>
        Number.isInteger(matchup.matchupPeriodId) &&
        (matchup.winner === "HOME" ||
          matchup.winner === "AWAY" ||
          matchup.winner === "TIE") &&
        matchup.home &&
        matchup.away &&
        typeof matchup.home.totalPoints === "number" &&
        typeof matchup.away.totalPoints === "number" &&
        Number.isFinite(matchup.home.totalPoints) &&
        Number.isFinite(matchup.away.totalPoints)
    );

    const scores = completed.flatMap((matchup) => [
      {
        teamId: matchup.home!.teamId!,
        team: getTeamName(matchup.home!.teamId!),
        week: matchup.matchupPeriodId!,
        points: matchup.home!.totalPoints!,
      },
      {
        teamId: matchup.away!.teamId!,
        team: getTeamName(matchup.away!.teamId!),
        week: matchup.matchupPeriodId!,
        points: matchup.away!.totalPoints!,
      },
    ]);

    const highest = [...scores].sort(
      (a, b) => b.points - a.points
    )[0];

    const lowest = [...scores].sort(
      (a, b) => a.points - b.points
    )[0];

    return Response.json(
      {
        season: 2026,
        completedMatchups: completed.length,
        highestWeeklyScore: highest ?? null,
        lowestWeeklyScore: lowest ?? null,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch {
    return Response.json(
      { error: "Unable to calculate league records" },
      { status: 502 }
    );
  }
}