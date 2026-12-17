type ESPNPlayer = {
  id?: number;
  fullName?: string;
  defaultPositionId?: number;
  proTeamId?: number;
  stats?: {
    appliedTotal?: number;
    statSourceId?: number;
    statSplitTypeId?: number;
    scoringPeriodId?: number;
  }[];
};

type RosterEntry = {
  playerId?: number;
  lineupSlotId?: number;
  playerPoolEntry?: {
    player?: ESPNPlayer;
  };
};

type ESPNTeam = {
  id: number;
  roster?: {
    entries?: RosterEntry[];
  };
};

const positions: Record<number, string> = {
  1: "QB",
  2: "RB",
  3: "WR",
  4: "TE",
  5: "K",
  16: "D/ST",
};

const lineupSlots: Record<number, string> = {
  0: "QB",
  2: "RB",
  3: "RB/WR",
  4: "WR",
  5: "WR/TE",
  6: "TE",
  7: "OP",
  16: "D/ST",
  17: "K",
  20: "Bench",
  21: "IR",
  23: "FLEX",
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const teamId = Number(id);

  if (!Number.isInteger(teamId) || teamId <= 0) {
    return Response.json(
      { error: "Invalid team ID" },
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
        { error: "Unable to retrieve ESPN roster" },
        { status: 502 }
      );
    }

    const data = await response.json();

    if (!Array.isArray(data.teams)) {
      throw new Error("Invalid ESPN response");
    }

    const team = (data.teams as ESPNTeam[]).find(
      (t) => t.id === teamId
    );

    if (!team) {
      return Response.json(
        { error: "Team not found" },
        { status: 404 }
      );
    }

    const entries = team.roster?.entries;

    if (!Array.isArray(entries)) {
      return Response.json(
        { error: "Roster data unavailable" },
        { status: 502 }
      );
    }

    const players = entries.map((entry) => {
  const player = entry.playerPoolEntry?.player;

  const seasonStats = player?.stats?.find(
    (stat) =>
      stat.statSourceId === 0 &&
      stat.statSplitTypeId === 0 &&
      stat.scoringPeriodId === 0
  );

  return {
    id: entry.playerId ?? player?.id,
    name: player?.fullName ?? "Unknown Player",

    position:
      positions[player?.defaultPositionId ?? -1] ??
      "Other",

    lineupSlot:
      lineupSlots[entry.lineupSlotId ?? -1] ??
      "Other",

    fantasyPoints:
      typeof seasonStats?.appliedTotal === "number"
        ? seasonStats.appliedTotal
        : null,

    nflTeamId: player?.proTeamId ?? null,
  };
});

    return Response.json(
      { teamId, players },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch {
    return Response.json(
      { error: "ESPN roster connection failed" },
      { status: 502 }
    );
  }
}