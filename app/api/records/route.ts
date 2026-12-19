type MatchupSide = {
  teamId?: number;
  totalPoints?: number;
};

type Matchup = {
  id?: number;
  matchupPeriodId?: number;
  winner?: string;
playoffTierType?: string;
  home?: MatchupSide;
  away?: MatchupSide;
};

type ESPNTeam = {
  id: number;
  name?: string;
  location?: string;
  nickname?: string;
  record?: {
    overall?: {
      wins?: number;
      losses?: number;
      ties?: number;
      pointsFor?: number;
    };
  };
};

export async function GET(request: Request) {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const espnS2 = process.env.ESPN_S2;
  const swid = process.env.ESPN_SWID;

  if (!leagueId || !espnS2 || !swid) {
    return Response.json(
      { error: "ESPN configuration missing" },
      { status: 500 }
    );
  }
  // Read ?year= from the URL. Default to 2026.
  const { searchParams } = new URL(request.url);
  const year = Number(searchParams.get("year") ?? 2026);

  const validYears = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019];

  if (!validYears.includes(year)) {
    return Response.json(
      { error: "Season not available" },
      { status: 400 }
    );
  }
  try {
    const url =
      `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${year}/segments/0/leagues/${leagueId}?view=mMatchupScore&view=mTeam`;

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
        // Regular season games only (no playoffs, no consolation).
    const regularSeason = completed.filter(
      (m) => !m.playoffTierType || m.playoffTierType === "NONE"
    );

    // Real playoff games only.
    const winnersBracket = matchups.filter(
      (m) => m.playoffTierType === "WINNERS_BRACKET"
    );

    const playoffGamesPlayed = completed.filter(
      (m) => m.playoffTierType === "WINNERS_BRACKET"
    ).length;

    // Find the championship game.
    const finalPeriod = Math.max(
      0,
      ...winnersBracket.map((m) => m.matchupPeriodId ?? 0)
    );

    const finalGames = winnersBracket.filter(
      (m) => m.matchupPeriodId === finalPeriod
    );

    const getWinnerId = (m: Matchup) =>
      m.winner === "HOME" ? m.home?.teamId : m.winner === "AWAY" ? m.away?.teamId : undefined;

    const semifinalWinners = new Set(
      winnersBracket
        .filter((m) => m.matchupPeriodId === finalPeriod - 1)
        .map(getWinnerId)
        .filter((id) => id !== undefined)
    );

    // If there's more than one final-week game, pick the one
    // between the two semifinal winners.
    const championshipGame =
      finalGames.length === 1
        ? finalGames[0]
        : finalGames.find(
            (m) =>
              m.home?.teamId !== undefined &&
              m.away?.teamId !== undefined &&
              semifinalWinners.has(m.home.teamId) &&
              semifinalWinners.has(m.away.teamId)
          );

    let champion = null;

    if (
      championshipGame &&
      (championshipGame.winner === "HOME" || championshipGame.winner === "AWAY") &&
      championshipGame.home?.teamId !== undefined &&
      championshipGame.away?.teamId !== undefined
    ) {
      const homeWon = championshipGame.winner === "HOME";
      const winSide = homeWon ? championshipGame.home : championshipGame.away;
      const loseSide = homeWon ? championshipGame.away : championshipGame.home;

      champion = {
        team: getTeamName(winSide!.teamId!),
        runnerUp: getTeamName(loseSide!.teamId!),
        championPoints: winSide!.totalPoints ?? 0,
        runnerUpPoints: loseSide!.totalPoints ?? 0,
      };
    }

    const scores = regularSeason.flatMap((matchup) => [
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
// Calculate winning margins for completed matchups.
const margins = regularSeason
  .filter(
    (matchup) =>
      matchup.home &&
      matchup.away &&
      typeof matchup.home.totalPoints === "number" &&
      typeof matchup.away.totalPoints === "number"
  )
  .map((matchup) => {
    const homePoints = matchup.home!.totalPoints!;
    const awayPoints = matchup.away!.totalPoints!;

    const homeWon = homePoints > awayPoints;

    const winningTeamId = homeWon
      ? matchup.home!.teamId!
      : matchup.away!.teamId!;

    const losingTeamId = homeWon
      ? matchup.away!.teamId!
      : matchup.home!.teamId!;

    return {
      week: matchup.matchupPeriodId!,
      winner: getTeamName(winningTeamId),
      loser: getTeamName(losingTeamId),
      winningPoints: Math.max(homePoints, awayPoints),
      losingPoints: Math.min(homePoints, awayPoints),
      margin: Math.abs(homePoints - awayPoints),
    };
  })
  .filter((matchup) => matchup.margin > 0);

const biggestBlowout = [...margins].sort(
  (a, b) => b.margin - a.margin
)[0];

const closestVictory = [...margins].sort(
  (a, b) => a.margin - b.margin
)[0];

// Calculate season records.
const seasonTeams = teams.map((team) => {
  const record = team.record?.overall;

  const wins = record?.wins ?? 0;
  const losses = record?.losses ?? 0;
  const ties = record?.ties ?? 0;

  const games = wins + losses + ties;

  return {
    teamId: team.id,
    team: getTeamName(team.id),
    wins,
    losses,
    ties,
    pointsFor: record?.pointsFor ?? 0,
    winPercentage:
      games > 0 ? (wins + ties * 0.5) / games : 0,
  };
});

const bestSeasonRecord = [...seasonTeams].sort(
  (a, b) =>
    b.winPercentage - a.winPercentage ||
    b.wins - a.wins ||
    b.pointsFor - a.pointsFor
)[0];

const mostSeasonPoints = [...seasonTeams].sort(
  (a, b) => b.pointsFor - a.pointsFor
)[0];
    return Response.json(
  {
    season: year,
        completedMatchups: regularSeason.length,
    playoffGamesPlayed,
    champion,

    highestWeeklyScore: highest ?? null,
    lowestWeeklyScore: lowest ?? null,

    biggestBlowout: biggestBlowout ?? null,
    closestVictory: closestVictory ?? null,

    bestSeasonRecord: bestSeasonRecord ?? null,
    mostSeasonPoints: mostSeasonPoints ?? null,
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