type DraftPick = {
  playerId?: number;
  teamId?: number;
  roundId?: number;
  roundPickNumber?: number;
  overallPickNumber?: number;
};

type Team = {
  id: number;
  name?: string;
  location?: string;
  nickname?: string;
  primaryOwner?: string;
  owners?: string[];
};

type Member = { id: string; firstName?: string; lastName?: string; displayName?: string };

type PlayerStat = {
  seasonId?: number;
  statSourceId?: number;
  statSplitTypeId?: number;
  appliedTotal?: number;
};

type KonaPlayer = {
  id: number;
  player?: {
    fullName?: string;
    defaultPositionId?: number;
    stats?: PlayerStat[];
  };
};

const VALID_YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019];

const POSITIONS: Record<number, string> = {
  1: "QB",
  2: "RB",
  3: "WR",
  4: "TE",
  5: "K",
  16: "D/ST",
};

export async function GET(request: Request) {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const espnS2 = process.env.ESPN_S2;
  const swid = process.env.ESPN_SWID;

  if (!leagueId || !espnS2 || !swid) {
    return Response.json({ error: "ESPN configuration missing" }, { status: 500 });
  }

  const { searchParams } = new URL(request.url);
  const year = Number(searchParams.get("year") ?? 2025);

  if (!VALID_YEARS.includes(year)) {
    return Response.json({ error: "Season not available" }, { status: 400 });
  }

  const base = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${year}/segments/0/leagues/${leagueId}`;
  const cookie = `espn_s2=${espnS2}; SWID=${swid}`;

  try {
    // 1. Draft picks + teams.
    const draftRes = await fetch(`${base}?view=mDraftDetail&view=mTeam`, {
      headers: { Cookie: cookie, Accept: "application/json" },
      cache: "no-store",
    });

    if (!draftRes.ok) {
      return Response.json({ error: "Unable to retrieve draft" }, { status: 502 });
    }

    const draftData = await draftRes.json();
    const picks: DraftPick[] = (draftData.draftDetail?.picks ?? []).filter(
      (p: DraftPick) => typeof p.playerId === "number" && p.playerId > 0
    );
    const teams: Team[] = draftData.teams ?? [];
    const members: Member[] = draftData.members ?? [];

    const teamName = (id?: number) => {
      const t = teams.find((x) => x.id === id);
      return t?.name || [t?.location, t?.nickname].filter(Boolean).join(" ") || `Team ${id}`;
    };

    const managerName = (id?: number) => {
      const t = teams.find((x) => x.id === id);
      const ownerId = t?.primaryOwner ?? t?.owners?.[0];
      const m = members.find((x) => x.id === ownerId);
      return [m?.firstName, m?.lastName].filter(Boolean).join(" ") || m?.displayName || "";
    };

    // 2. Player names + season points for every drafted player.
    const playerIds = picks.map((p) => p.playerId!);

    const filter = {
      players: {
        filterIds: { value: playerIds },
        limit: playerIds.length + 10,
        filterStatsForSourceIds: { value: [0] },
        filterStatsForSplitTypeIds: { value: [0] },
      },
    };

    const playerRes = await fetch(`${base}?view=kona_player_info&scoringPeriodId=0`, {
      headers: {
        Cookie: cookie,
        Accept: "application/json",
        "X-Fantasy-Filter": JSON.stringify(filter),
      },
      cache: "no-store",
    });

    const playerData = playerRes.ok ? await playerRes.json() : { players: [] };
    const players: KonaPlayer[] = Array.isArray(playerData.players) ? playerData.players : [];

    const playerInfo = new Map(
      players.map((p) => {
        const seasonStat = p.player?.stats?.find(
          (s) => s.seasonId === year && s.statSourceId === 0 && s.statSplitTypeId === 0
        );
        return [
          p.id,
          {
            name: p.player?.fullName ?? `Player ${p.id}`,
            position: POSITIONS[p.player?.defaultPositionId ?? 0] ?? "?",
            points:
              typeof seasonStat?.appliedTotal === "number" ? seasonStat.appliedTotal : null,
          },
        ];
      })
    );

    // 3. Combine and rank.
    const board = picks
      .map((p) => {
        const info = playerInfo.get(p.playerId!);
        return {
          overall: p.overallPickNumber ?? 0,
          round: p.roundId ?? 0,
          pickInRound: p.roundPickNumber ?? 0,
          playerId: p.playerId!,
          player: info?.name ?? `Player ${p.playerId}`,
          position: info?.position ?? "?",
          points: info?.points ?? null,
          team: teamName(p.teamId),
          manager: managerName(p.teamId),
          teamId: p.teamId ?? 0,
        };
      })
      .sort((a, b) => a.overall - b.overall);

    // Finish rank = where each player ranked in points among all drafted players.
    const ranked = [...board]
      .filter((p) => p.points !== null)
      .sort((a, b) => (b.points ?? 0) - (a.points ?? 0));

    const finishRank = new Map(ranked.map((p, i) => [p.overall, i + 1]));

    const withValue = board.map((p) => {
      const finish = finishRank.get(p.overall) ?? null;
      return {
        ...p,
        finishRank: finish,
        value: finish !== null ? p.overall - finish : null,
      };
    });

    return Response.json(
      {
        year,
        totalPicks: withValue.length,
        playersWithPoints: ranked.length,
        board: withValue,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return Response.json({ error: "Unable to build draft history" }, { status: 502 });
  }
}