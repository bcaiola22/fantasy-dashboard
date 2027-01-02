type Side = { teamId: number; received: { playerId: number }[] };
type Trade = { week: number; sides: Side[] };
type WeekSide = { score: number; opp: number; started: Map<number, number> };

export const maxDuration = 60;

const clean = (s: string) =>
  (s ?? "").replace(/\s+/g, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase());

export async function GET(request: Request) {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const espnS2 = process.env.ESPN_S2;
  const swid = process.env.ESPN_SWID;
  if (!leagueId || !espnS2 || !swid) {
    return Response.json({ error: "ESPN configuration missing" }, { status: 500 });
  }

  const url = new URL(request.url);
  const year = Number(url.searchParams.get("year") ?? 2025);
  const base = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${year}/segments/0/leagues/${leagueId}`;
  const headers = { Cookie: `espn_s2=${espnS2}; SWID=${swid}`, Accept: "application/json" };
  const get = async (q: string) => {
    const r = await fetch(`${base}?${q}`, { headers, cache: "no-store" });
    if (!r.ok) throw new Error(`ESPN ${r.status}`);
    return r.json();
  };

  try {
    const info = await get("view=mSettings&view=mTeam");
    const regWeeks: number = info.settings?.scheduleSettings?.matchupPeriodCount ?? 14;
    const playoffTeams: number = info.settings?.scheduleSettings?.playoffTeamCount ?? 6;
    const rounds = Math.max(1, Math.ceil(Math.log2(playoffTeams)));

    // Manager names
    const members = new Map<string, string>();
    for (const m of info.members ?? []) {
      members.set(m.id, clean(`${m.firstName ?? ""} ${m.lastName ?? ""}`));
    }
    const teams = (info.teams ?? []).map((t: { id: number; name?: string; location?: string; nickname?: string; owners?: string[]; primaryOwner?: string; playoffSeed?: number }) => ({
      teamId: t.id,
      seed: t.playoffSeed ?? null,
      team: clean(t.name ?? `${t.location ?? ""} ${t.nickname ?? ""}`),
      manager: members.get(t.primaryOwner ?? t.owners?.[0] ?? "") ?? clean(t.name ?? ""),
    }));

    // Every regular-season + playoff week, with starting lineups
    const weekNums = Array.from({ length: regWeeks + rounds }, (_, i) => i + 1);
    const weekData = await Promise.all(
      weekNums.map((w) => get(`view=mMatchup&view=mMatchupScore&scoringPeriodId=${w}`).catch(() => null))
    );

    const weeks: { week: number; sides: Map<number, WeekSide> }[] = [];
    weekNums.forEach((w, i) => {
      const d = weekData[i];
      if (!d) return;
      const games = (d.schedule ?? []).filter((g: { matchupPeriodId: number }) => g.matchupPeriodId === w);
      if (games.length === 0) return;
           const isPlayoff = w > regWeeks;
      // Regular season: only count a week once every game is final
      if (!isPlayoff && games.some((g: { winner?: string }) => !g.winner || g.winner === "UNDECIDED")) return;
      const sides = new Map<number, WeekSide>();
      for (const g of games) {
                if (!g.home) continue;
        // Playoffs: skip only the games that aren't final (byes are fine)
        if (isPlayoff && g.away && (!g.winner || g.winner === "UNDECIDED")) continue;
        const pairs = g.away ? [[g.home, g.away], [g.away, g.home]] : [[g.home, { teamId: -1 }]]; // bye = no opponent
        for (const [me, them] of pairs) {
          const started = new Map<number, number>();
          for (const e of me.rosterForCurrentScoringPeriod?.entries ?? []) {
            if (e.lineupSlotId === 20 || e.lineupSlotId === 21) continue; // bench / IR
            started.set(e.playerId, e.playerPoolEntry?.appliedStatTotal ?? 0);
          }
          sides.set(me.teamId, { score: me.totalPoints ?? 0, opp: them.teamId, started });
        }
      }
            if (sides.size > 0) weeks.push({ week: w, sides });
    });

    // Trades (uses the existing Trades API)
    let trades: Trade[] = [];
    let tradesOk = true;
    try {
      const r = await fetch(`${url.origin}/api/trades?year=${year}`, {
        headers: { cookie: request.headers.get("cookie") ?? "" },
        cache: "no-store",
      });
      const d = await r.json();
      trades = (d.trades ?? []).filter((t: Trade) => t.sides?.length === 2);
    } catch {
      tradesOk = false;
    }

    // "No trades" score: remove points from players a team got in a trade,
    // and give back points its traded-away players scored as starters for the other team.
    const regular = weeks.filter((w) => w.week <= regWeeks);
    const playoffAvail = Array.from({ length: rounds }, (_, r) => weeks.some((w) => w.week === regWeeks + 1 + r));

    const adjusted = (teamId: number, wk: { week: number; sides: Map<number, WeekSide> }) => {
      const s = wk.sides.get(teamId);
      if (!s) return null;
      let adj = s.score;
      for (const tr of trades) {
        if (wk.week < tr.week) continue;
        const mine = tr.sides.find((x) => x.teamId === teamId);
        const other = tr.sides.find((x) => x.teamId !== teamId);
        if (!mine || !other) continue;
        for (const p of mine.received) adj -= s.started.get(p.playerId) ?? 0;
        const otherWeek = wk.sides.get(other.teamId);
        for (const p of other.received) adj += otherWeek?.started.get(p.playerId) ?? 0;
      }
      return { real: Math.round(s.score * 100) / 100, adj: Math.round(adj * 100) / 100, opp: s.opp };
    };

    const result = teams.map((t: { teamId: number; seed: number | null; team: string; manager: string }) => {
      const scores: (number | null)[] = [];
      const noTrade: (number | null)[] = [];
      const opps: (number | null)[] = [];
      for (const wk of regular) {
        const a = adjusted(t.teamId, wk);
        if (!a) {
          scores.push(null);
          noTrade.push(null);
          opps.push(null);
          continue;
        }
        scores.push(a.real);
        noTrade.push(a.adj);
        opps.push(a.opp);
      }
      const pScores: (number | null)[] = [];
      const pNoTrade: (number | null)[] = [];
      for (let rd = 0; rd < rounds; rd++) {
        const wk = weeks.find((w) => w.week === regWeeks + 1 + rd);
        const a = wk ? adjusted(t.teamId, wk) : null;
        pScores.push(a ? a.real : null);
        pNoTrade.push(a ? a.adj : null);
      }
      return { ...t, scores, noTrade, opps, pScores, pNoTrade };
    });

    return Response.json(
      { year, weeks: regular.map((w) => w.week), playoffTeams, rounds, playoffAvail, tradesOk, tradeCount: trades.length, teams: result },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
}