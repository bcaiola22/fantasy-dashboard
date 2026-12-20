import { NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const espnS2 = process.env.ESPN_S2;
  const swid = process.env.ESPN_SWID;

  if (!leagueId || !espnS2 || !swid) {
    return Response.json({ error: "ESPN configuration missing" }, { status: 500 });
  }

  const year = Number(new URL(req.url).searchParams.get("year") ?? 2025);
  const weeks = Array.from({ length: 18 }, (_, i) => i + 1);

  const results = await Promise.all(
    weeks.map(async (week) => {
      try {
        const url =
          `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${year}` +
          `/segments/0/leagues/${leagueId}?view=mTransactions2&scoringPeriodId=${week}`;
        const r = await fetch(url, {
          headers: { Cookie: `espn_s2=${espnS2}; SWID=${swid}`, Accept: "application/json" },
          cache: "no-store",
        });
        if (!r.ok) return [];
        const data = await r.json();
        return (data.transactions ?? [])
          .filter((t: any) => String(t.type ?? "").startsWith("TRADE"))
          .map((t: any) => ({
            week,
            id: t.id,
            relatedTransactionId: t.relatedTransactionId ?? null,
            type: t.type,
            status: t.status ?? null,
            teamId: t.teamId,
            proposedDate: t.proposedDate,
            processDate: t.processDate ?? null,
            items: (t.items ?? []).map((i: any) => ({
              type: i.type,
              playerId: i.playerId,
              from: i.fromTeamId,
              to: i.toTeamId,
            })),
          }));
      } catch {
        return [];
      }
    })
  );

  const all = results.flat();

  const counts: Record<string, number> = {};
  for (const t of all) {
    const label = `${t.type}/${t.status}`;
    counts[label] = (counts[label] ?? 0) + 1;
  }

  // Show the first few non-proposal entries plus anything they point to
  const finished = all.filter(
    (t) => t.type === "TRADE_ACCEPT" || t.type === "TRADE_UPHOLD"
  );
  const sampleIds = new Set<string>();
  for (const t of finished.slice(0, 3)) {
    sampleIds.add(t.id);
    if (t.relatedTransactionId) sampleIds.add(t.relatedTransactionId);
  }
  const samples = all.filter(
    (t) => sampleIds.has(t.id) || (t.relatedTransactionId && sampleIds.has(t.relatedTransactionId))
  );

  return Response.json(
    { year, totalTradeEntries: all.length, counts, samples },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}