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

        // 2a. Names + positions from ESPN's full player list.
    const namesRes = await fetch(
      `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${year}/players?view=players_wl`,
      {
        headers: {
          Cookie: cookie,
          Accept: "application/json",
          "X-Fantasy-Filter": JSON.stringify({ filterActive: null }),
        },
        cache: "no-store",
      }
    );

    const namesList: { id: number; fullName?: string; defaultPositionId?: number }[] =
      namesRes.ok ? await namesRes.json() : [];

    const nameMap = new Map(
      (Array.isArray(namesList) ? namesList : []).map((p) => [p.id, p])
    );

    // 2b. Season points from ESPN player cards.
    const playerIds = picks.map((p) => p.playerId!);

    const cardFilter = {
      players: {
        filterIds: { value: playerIds },
        filterStatsForTopScoringPeriodIds: {
          value: 17,
          additionalValue: [`00${year}`, `10${year}`],
        },
      },
    };

    const cardRes = await fetch(`${base}?view=kona_playercard`, {
      headers: {
        Cookie: cookie,
        Accept: "application/json",
        "X-Fantasy-Filter": JSON.stringify(cardFilter),
      },
      cache: "no-store",
    });

    const cardData = cardRes.ok ? await cardRes.json() : { players: [] };
    const cards: {
      id: number;
      player?: { stats?: (PlayerStat & { id?: string })[] };
    }[] = Array.isArray(cardData.players) ? cardData.players : [];

    const pointsMap = new Map<number, number>();

    for (const c of cards) {
      const seasonStat = c.player?.stats?.find(
        (s) =>
          s.id === `00${year}` ||
          (s.seasonId === year && s.statSourceId === 0 && s.statSplitTypeId === 0)
      );
      if (typeof seasonStat?.appliedTotal === "number") {
        pointsMap.set(c.id, seasonStat.appliedTotal);
      }
    }

    const playerInfo = new Map(
      playerIds.map((id) => {
        const n = nameMap.get(id);
        return [
          id,
          {
            name: n?.fullName ?? `Player ${id}`,
            position: POSITIONS[n?.defaultPositionId ?? 0] ?? "?",
            points: pointsMap.get(id) ?? null,
          },
        ];
      })
    );

    const debug = {
      namesStatus: namesRes.status,
      namesFound: playerIds.filter((id) => nameMap.has(id)).length,
      cardsStatus: cardRes.status,
      cardsReturned: cards.length,
      pointsFound: pointsMap.size,
    };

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
    // Position ranks: drafted as RB12, finished as RB3, etc.
    const posDraftRank = new Map<number, number>();
    const posFinishRank = new Map<number, number>();

    for (const pos of new Set(board.map((p) => p.position))) {
      const group = board.filter((p) => p.position === pos);
      group.forEach((p, i) => posDraftRank.set(p.overall, i + 1));
      [...group]
        .filter((p) => p.points !== null)
        .sort((a, b) => (b.points ?? 0) - (a.points ?? 0))
        .forEach((p, i) => posFinishRank.set(p.overall, i + 1));
    }

    const withValue = board.map((p) => {
      const finish = finishRank.get(p.overall) ?? null;
      return {
        ...p,
        finishRank: finish,
        value: finish !== null ? p.overall - finish : null,
                posDraftRank: posDraftRank.get(p.overall) ?? null,
        posFinishRank: posFinishRank.get(p.overall) ?? null,
        posValue:
          posFinishRank.has(p.overall)
            ? posDraftRank.get(p.overall)! - posFinishRank.get(p.overall)!
            : null,
      };
    });

    return Response.json(
      {
        year,
        totalPicks: withValue.length,
        playersWithPoints: ranked.length,
        debug,
        board: withValue,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return Response.json({ error: "Unable to build draft history" }, { status: 502 });
  }
}