import { NextRequest } from "next/server";

const POS: Record<number, string> = { 1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST" };
const BENCH = 20;
const IR = 21;

type Piece = {
  playerId: number;
  player: string;
  position: string;
  startedPoints: number;
  startedWeeks: number;
};

type Side = {
  teamId: number;
  team: string;
  manager: string;
  received: Piece[];
  points: number;
};

export async function GET(req: NextRequest) {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const espnS2 = process.env.ESPN_S2;
  const swid = process.env.ESPN_SWID;

  if (!leagueId || !espnS2 || !swid) {
    return Response.json({ error: "ESPN configuration missing" }, { status: 500 });
  }

  const year = Number(new URL(req.url).searchParams.get("year") ?? 2025);
  if (year < 2019 || year > 2026) {
    return Response.json({ error: "Invalid year" }, { status: 400 });
  }

  const base =
    `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${year}` +
    `/segments/0/leagues/${leagueId}`;
  const headers = { Cookie: `espn_s2=${espnS2}; SWID=${swid}`, Accept: "application/json" };
  const weeks = Array.from({ length: 18 }, (_, i) => i + 1);

  const getJson = async (url: string) => {
    try {
      const r = await fetch(url, { headers, cache: "no-store" });
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  };

  const [txWeeks, rosterWeeks] = await Promise.all([
    Promise.all(weeks.map((w) => getJson(`${base}?view=mTransactions2&scoringPeriodId=${w}`))),
    Promise.all(weeks.map((w) => getJson(`${base}?view=mRoster&view=mTeam&scoringPeriodId=${w}`))),
  ]);

  // Team + manager names
  const teamInfo = new Map<number, { team: string; manager: string }>();
  const teamSource = rosterWeeks.find((d) => d?.teams?.length);
  if (teamSource) {
    const members = new Map<string, string>();
    for (const m of teamSource.members ?? []) {
      members.set(m.id, `${m.firstName ?? ""} ${m.lastName ?? ""}`.replace(/\s+/g, " ").trim());
    }
    for (const t of teamSource.teams) {
      const owner = t.primaryOwner ?? t.owners?.[0];
      const name = (t.name ?? `${t.location ?? ""} ${t.nickname ?? ""}`).trim();
      teamInfo.set(t.id, { team: name, manager: members.get(owner) ?? name });
    }
  }

  // Weekly rosters
  const players = new Map<number, { name: string; position: string }>();
  const owner = new Map<string, number>(); // `${week}-${playerId}` -> teamId
    const weekly = new Map<string, { points: number; started: boolean; played: boolean }>();
  const weekLoaded = new Set<number>();

  rosterWeeks.forEach((data, i) => {
    const week = i + 1;
    if (!data?.teams?.length) return;
    weekLoaded.add(week);
    for (const t of data.teams) {
      for (const e of t.roster?.entries ?? []) {
        const p = e.playerPoolEntry?.player;
        if (p) players.set(e.playerId, { name: p.fullName, position: POS[p.defaultPositionId] ?? "?" });
        owner.set(`${week}-${e.playerId}`, t.id);
        const stat = (p?.stats ?? []).find(
          (s: any) => s.scoringPeriodId === week && s.statSourceId === 0
        );
        weekly.set(`${week}-${t.id}-${e.playerId}`, {
          points: stat?.appliedTotal ?? e.playerPoolEntry?.appliedStatTotal ?? 0,
          started: e.lineupSlotId !== BENCH && e.lineupSlotId !== IR,
          played: stat?.appliedTotal !== undefined,
        });
      }
    }
  });

  // Waiver / free agent adds, so we don't mistake them for trades
  const adds = new Set<string>(); // `${week}-${teamId}-${playerId}`
  txWeeks.forEach((data, i) => {
    const week = i + 1;
    for (const t of data?.transactions ?? []) {
      if (t.type !== "WAIVER" && t.type !== "FREEAGENT") continue;
      if (t.status !== "EXECUTED") continue;
      for (const item of t.items ?? []) {
        if (item.type === "ADD") adds.add(`${week}-${item.toTeamId ?? t.teamId}-${item.playerId}`);
      }
    }
  });

  const wasAdded = (teamId: number, playerId: number, week: number) =>
    adds.has(`${week - 1}-${teamId}-${playerId}`) ||
    adds.has(`${week}-${teamId}-${playerId}`) ||
    adds.has(`${week + 1}-${teamId}-${playerId}`);

  // Find players who moved team-to-team between weeks without being picked up
  const trades = new Map<string, { week: number; sides: Map<number, Side> }>();

  for (let w = 1; w < 18; w++) {
    if (!weekLoaded.has(w) || !weekLoaded.has(w + 1)) continue;

    for (const [k, fromTeam] of owner) {
      if (!k.startsWith(`${w}-`)) continue;
      const playerId = Number(k.slice(String(w).length + 1));
      const toTeam = owner.get(`${w + 1}-${playerId}`);
      if (toTeam === undefined || toTeam === fromTeam) continue;
      if (wasAdded(toTeam, playerId, w + 1)) continue;

      const pair = [fromTeam, toTeam].sort((a, b) => a - b).join("-");
      const tKey = `${w + 1}-${pair}`;
      const trade = trades.get(tKey) ?? { week: w + 1, sides: new Map<number, Side>() };

      const side =
        trade.sides.get(toTeam) ??
        ({
          teamId: toTeam,
          team: teamInfo.get(toTeam)?.team ?? `Team ${toTeam}`,
          manager: teamInfo.get(toTeam)?.manager ?? `Team ${toTeam}`,
          received: [],
          points: 0,
        } as Side);

      let startedPoints = 0;
      let startedWeeks = 0;
      for (let x = w + 1; x <= 18; x++) {
        const wk = weekly.get(`${x}-${toTeam}-${playerId}`);
        if (!wk) continue;
                if (wk.started && wk.played) {
          startedPoints += wk.points;
          startedWeeks++;
        }
      }

      const pl = players.get(playerId);
      side.received.push({
        playerId,
        player: pl?.name ?? `Player #${playerId}`,
        position: pl?.position ?? "?",
        startedPoints: Math.round(startedPoints * 10) / 10,
        startedWeeks,
      });
      side.points += startedPoints;

      trade.sides.set(toTeam, side);
      trades.set(tKey, trade);
    }
  }

  // Make sure both teams appear even if one side only received nothing
  const list = [...trades.values()]
    .map((t) => {
      const sides = [...t.sides.values()].map((s) => ({
        ...s,
        points: Math.round(s.points * 10) / 10,
      }));
      sides.sort((a, b) => b.points - a.points);
      const margin = sides.length > 1 ? Math.round((sides[0].points - sides[1].points) * 10) / 10 : sides[0]?.points ?? 0;
      return { year, week: t.week, sides, winner: sides[0]?.manager ?? null, margin };
    })
    .sort((a, b) => a.week - b.week);

  return Response.json(
    { year, totalTrades: list.length, weeksLoaded: weekLoaded.size, trades: list },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}