type PlayerStat = {
  id?: string;
  seasonId?: number;
  statSourceId?: number;
  statSplitTypeId?: number;
  scoringPeriodId?: number;
  appliedTotal?: number;
};

type ESPNPlayer = {
  id?: number;
  fullName?: string;
  defaultPositionId?: number;
  proTeamId?: number;
  stats?: PlayerStat[];
};

type RosterEntry = {
  playerId?: number;
  playerPoolEntry?: {
    player?: ESPNPlayer;
  };
};

type ESPNTeam = {
  roster?: {
    entries?: RosterEntry[];
  };
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const playerId = Number(id);

  if (!Number.isSafeInteger(playerId) || playerId <= 0) {
    return Response.json(
      { error: "Invalid player ID" },
      { status: 400 }
    );
  }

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
      `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/2026/segments/0/leagues/${leagueId}?view=mRoster`;

    const response = await fetch(url, {
      headers: {
        Cookie: `espn_s2=${espnS2}; SWID=${swid}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return Response.json(
        { error: "Unable to retrieve ESPN data" },
        { status: 502 }
      );
    }

    const data = await response.json();

    const teams = data.teams as ESPNTeam[];

    if (!Array.isArray(teams)) {
      throw new Error("Invalid ESPN response");
    }

    const entries = teams.flatMap(
      (team) => team.roster?.entries ?? []
    );

    const entry = entries.find(
      (item) =>
        item.playerId === playerId ||
        item.playerPoolEntry?.player?.id === playerId
    );

    const player = entry?.playerPoolEntry?.player;

    if (!player) {
      return Response.json(
        { error: "Player not found on a current roster" },
        { status: 404 }
      );
    }

    // Request detailed player statistics for all 18 weeks.

const playerFilter = {
  players: {
    filterIds: {
      value: [playerId],
    },
   filterStatsForTopScoringPeriodIds: {
  value: 18,
  additionalValue: [
    "002026",
    "102026",
    "11202615",
    "11202616",
    "11202617",
    "11202618",
  ],
},

  },
};

const playerUrl =
  `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/2026/segments/0/leagues/${leagueId}?view=kona_playercard`;

const playerResponse = await fetch(playerUrl, {
  headers: {
    Cookie: `espn_s2=${espnS2}; SWID=${swid}`,
    Accept: "application/json",
    "X-Fantasy-Filter": JSON.stringify(playerFilter),
  },
  cache: "no-store",
});

if (!playerResponse.ok) {
  return Response.json(
    { error: "Unable to retrieve detailed player statistics" },
    { status: 502 }
  );
}

const playerData = await playerResponse.json();

const detailedPlayer = playerData.players?.find(
  (entry: {
    id?: number;
    player?: { id?: number };
  }) =>
    entry.id === playerId ||
    entry.player?.id === playerId
)?.player;

const stats: PlayerStat[] = Array.isArray(detailedPlayer?.stats)
  ? detailedPlayer.stats
  : [];

   type WeeklyScore = {
  week: number;
  points: number;
  type: "actual" | "projected";
};

const weeklyMap = new Map<number, WeeklyScore>();

for (const stat of stats) {
  const week = stat.scoringPeriodId;

  if (
    stat.seasonId !== 2026 ||
    stat.statSplitTypeId !== 1 ||
    typeof week !== "number" ||
    !Number.isInteger(week) ||
    week < 1 ||
    week > 18 ||
    typeof stat.appliedTotal !== "number" ||
    !Number.isFinite(stat.appliedTotal)
  ) {
    continue;
  }

  if (stat.statSourceId === 0) {
    weeklyMap.set(week, {
      week,
      points: stat.appliedTotal,
      type: "actual",
    });
  } else if (
    stat.statSourceId === 1 &&
    !weeklyMap.has(week)
  ) {
    weeklyMap.set(week, {
      week,
      points: stat.appliedTotal,
      type: "projected",
    });
  }
}

// Keep existing actual scores and projections.
const projectionMap = new Map(weeklyMap);

// Request missing future projections individually.
const remainingWeeks = [16, 17, 18];

await Promise.all(
  remainingWeeks.map(async (week) => {
    // Never overwrite an actual score.
    if (projectionMap.get(week)?.type === "actual") {
      return;
    }

    const filter = {
      players: {
        filterIds: {
          value: [playerId],
        },
        filterStatsForSourceIds: {
          value: [1],
        },
        filterStatsForExternalIds: {
          value: [`2026${week}`],
        },
      },
    };

    try {
      const url =
        `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/2026/segments/0/leagues/${leagueId}?view=kona_player_info&scoringPeriodId=${week}`;

      const response = await fetch(url, {
        headers: {
          Cookie: `espn_s2=${espnS2}; SWID=${swid}`,
          Accept: "application/json",
          "X-Fantasy-Filter": JSON.stringify(filter),
        },
        cache: "no-store",
      });

      if (!response.ok) return;

      const data = await response.json();

      const playerEntry = data.players?.find(
        (entry: {
          id?: number;
          player?: { id?: number };
        }) =>
          entry.id === playerId ||
          entry.player?.id === playerId
      );

      const projection = playerEntry?.player?.stats?.find(
        (stat: PlayerStat) =>
          stat.statSourceId === 1 &&
          stat.seasonId === 2026 &&
          stat.statSplitTypeId === 1 &&
          stat.scoringPeriodId === week &&
          typeof stat.appliedTotal === "number" &&
          Number.isFinite(stat.appliedTotal)
      );

      if (projection) {
        projectionMap.set(week, {
          week,
          points: projection.appliedTotal,
          type: "projected",
        });
      }
    } catch {
      // Keep existing data if this projection is unavailable.
    }
  })
);

const weeklyStats = [...projectionMap.values()].sort(
  (a, b) => a.week - b.week
);


    const total = (player.stats ?? []).find(
  (stat) =>
    stat.statSourceId === 0 &&
    stat.statSplitTypeId === 0 &&
    stat.scoringPeriodId === 0
);

    const seasonPoints =
      typeof total?.appliedTotal === "number"
        ? total.appliedTotal
        : null;

   return Response.json(
  {
    id: playerId,
    name: player.fullName ?? "Unknown Player",

    // Player details
    positionId: player.defaultPositionId ?? null,
    nflTeamId: player.proTeamId ?? null,

    // Fantasy statistics
    seasonPoints,
    weeklyStats,
  },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch {
    return Response.json(
      { error: "Unable to load player statistics" },
      { status: 502 }
    );
  }
}