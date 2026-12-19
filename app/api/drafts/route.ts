type DraftPick = {
  playerId?: number;
  teamId?: number;
  roundId?: number;
  roundPickNumber?: number;
  overallPickNumber?: number;
  keeper?: boolean;
  bidAmount?: number;
};

const YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019];

export async function GET() {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const espnS2 = process.env.ESPN_S2;
  const swid = process.env.ESPN_SWID;

  if (!leagueId || !espnS2 || !swid) {
    return Response.json({ error: "ESPN configuration missing" }, { status: 500 });
  }

  const drafts = await Promise.all(
    YEARS.map(async (year) => {
      try {
        const url = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${year}/segments/0/leagues/${leagueId}?view=mDraftDetail&view=mSettings`;

        const res = await fetch(url, {
          headers: {
            Cookie: `espn_s2=${espnS2}; SWID=${swid}`,
            Accept: "application/json",
          },
          cache: "no-store",
        });

        if (!res.ok) {
          return { year, available: false, reason: `ESPN returned ${res.status}` };
        }

        const data = await res.json();
        const picks: DraftPick[] = Array.isArray(data.draftDetail?.picks)
          ? data.draftDetail.picks
          : [];

        const validPicks = picks.filter(
          (p) => typeof p.playerId === "number" && p.playerId > 0
        );

        const firstPick = [...validPicks].sort(
          (a, b) => (a.overallPickNumber ?? 999) - (b.overallPickNumber ?? 999)
        )[0];

        return {
          year,
          available: validPicks.length > 0,
          drafted: data.draftDetail?.drafted ?? null,
          draftType: data.settings?.draftSettings?.type ?? null,
          totalPicks: validPicks.length,
          rounds: Math.max(0, ...validPicks.map((p) => p.roundId ?? 0)),
          keepers: validPicks.filter((p) => p.keeper).length,
          auctionDollarsSpent: validPicks.reduce((sum, p) => sum + (p.bidAmount ?? 0), 0),
          firstPick: firstPick
            ? {
                playerId: firstPick.playerId,
                teamId: firstPick.teamId,
                overall: firstPick.overallPickNumber,
              }
            : null,
        };
      } catch {
        return { year, available: false, reason: "Request failed" };
      }
    })
  );

  return Response.json(
    { drafts },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}