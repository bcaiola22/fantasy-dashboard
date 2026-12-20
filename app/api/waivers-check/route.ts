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
          headers: {
            Cookie: `espn_s2=${espnS2}; SWID=${swid}`,
            Accept: "application/json",
          },
          cache: "no-store",
        });

        if (!r.ok) return { week, status: r.status, total: 0, adds: 0, types: {}, sample: null };

        const data = await r.json();
        const tx: any[] = Array.isArray(data.transactions) ? data.transactions : [];

        const types: Record<string, number> = {};
        let adds = 0;

        for (const t of tx) {
          const label = `${t.type}/${t.status}`;
          types[label] = (types[label] ?? 0) + 1;
          if (
            (t.type === "WAIVER" || t.type === "FREEAGENT") &&
            t.status === "EXECUTED"
          ) {
            adds += (t.items ?? []).filter((i: any) => i.type === "ADD").length;
          }
        }

        const sample =
          tx.find((t) => t.type === "WAIVER" || t.type === "FREEAGENT") ?? tx[0] ?? null;

        return { week, status: r.status, total: tx.length, adds, types, sample };
      } catch {
        return { week, status: "error", total: 0, adds: 0, types: {}, sample: null };
      }
    })
  );

  const totalAdds = results.reduce((s, w) => s + w.adds, 0);

  return Response.json(
    {
      year,
      totalAdds,
      weeks: results.map(({ sample, ...rest }) => rest),
      sample: results.find((w) => w.sample)?.sample ?? null,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}