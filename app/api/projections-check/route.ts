export async function GET() {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const espnS2 = process.env.ESPN_S2;
  const swid = process.env.ESPN_SWID;

  if (!leagueId || !espnS2 || !swid) {
    return Response.json({ error: "ESPN configuration missing" }, { status: 500 });
  }

  const base =
    `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/2026` +
    `/segments/0/leagues/${leagueId}`;
  const headers = { Cookie: `espn_s2=${espnS2}; SWID=${swid}`, Accept: "application/json" };

  const status = await fetch(`${base}?view=mStatus`, { headers, cache: "no-store" }).then((r) => r.json());
  const week = status.scoringPeriodId;
  const period = status.status?.currentMatchupPeriod;

  const data = await fetch(
    `${base}?view=mMatchupScore&view=mScoreboard&view=mRoster&scoringPeriodId=${week}`,
    { headers, cache: "no-store" }
  ).then((r) => r.json());

  const game = (data.schedule ?? []).find(
    (m: any) => m.matchupPeriodId === period && m.playoffTierType === "WINNERS_BRACKET" && m.away
  );

  const side = game?.home ?? {};
  const roster = side.rosterForCurrentScoringPeriod?.entries ?? [];

  const sideCopy: any = { ...side };
  delete sideCopy.rosterForCurrentScoringPeriod;
  delete sideCopy.rosterForMatchupPeriod;
  delete sideCopy.pointsByScoringPeriod;

  return Response.json({
    week,
    period,
    sideKeys: Object.keys(side),
    side: sideCopy,
    rosterCount: roster.length,
    samplePlayers: roster.slice(0, 4).map((e: any) => ({
      name: e.playerPoolEntry?.player?.fullName,
      lineupSlotId: e.lineupSlotId,
      appliedStatTotal: e.playerPoolEntry?.appliedStatTotal,
      stats: (e.playerPoolEntry?.player?.stats ?? []).map((s: any) => ({
        scoringPeriodId: s.scoringPeriodId,
        statSourceId: s.statSourceId,
        statSplitTypeId: s.statSplitTypeId,
        appliedTotal: s.appliedTotal,
      })),
      proTeamId: e.playerPoolEntry?.player?.proTeamId,
    })),
  });
}