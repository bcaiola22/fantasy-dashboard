import { NextRequest } from "next/server";

const POS: Record<number, string> = { 1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST" };
const BENCH = 20;
const IR = 21;

type Pickup = {
  year: number;
  week: number;
  type: string;
  bid: number;
  playerId: number;
  player: string;
  position: string;
  teamId: number;
  team: string;
  manager: string;
  startedPoints: number;
  startedWeeks: number;
  rosteredWeeks: number;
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
    Promise.all(
      weeks.map((w) => getJson(`${base}?view=mRoster&view=mTeam&scoringPeriodId=${w}`))
    ),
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

  // Weekly rosters: who was on each team each week, started or not, and points
  const players = new Map<number, { name: string; position: string }>();
  const weekly = new Map<string, { points: number; started: boolean }>(); // key: week-team-player

  rosterWeeks.forEach((data, i) => {
    const week = i + 1;
    for (const t of data?.teams ?? []) {
      for (const e of t.roster?.entries ?? []) {
        const p = e.playerPoolEntry?.player;
        if (p) {
          players.set(e.playerId, {
            name: p.fullName,
            position: POS[p.defaultPositionId] ?? "?",
          });
        }
        const stat = (p?.stats ?? []).find(
          (s: any) => s.scoringPeriodId === week && s.statSourceId === 0
        );
        const points = stat?.appliedTotal ?? e.playerPoolEntry?.appliedStatTotal ?? 0;
        weekly.set(`${week}-${t.id}-${e.playerId}`, {
          points,
          started: e.lineupSlotId !== BENCH && e.lineupSlotId !== IR,
        });
      }
    }
  });

  // Executed waiver + free agent adds (first add per team/player only)
  const seen = new Set<string>();
  const pickups: Pickup[] = [];

  txWeeks.forEach((data, i) => {
    const week = i + 1;
    for (const t of data?.transactions ?? []) {
      if (t.status !== "EXECUTED") continue;
      if (t.type !== "WAIVER" && t.type !== "FREEAGENT") continue;

      for (const item of t.items ?? []) {
        if (item.type !== "ADD") continue;
        const teamId = item.toTeamId ?? t.teamId;
        const k = `${teamId}-${item.playerId}`;
        if (seen.has(k)) continue;
        seen.add(k);

        let startedPoints = 0;
        let startedWeeks = 0;
        let rosteredWeeks = 0;

        for (let w = week; w <= 18; w++) {
          const wk = weekly.get(`${w}-${teamId}-${item.playerId}`);
          if (!wk) continue;
          rosteredWeeks++;
          if (wk.started) {
            startedWeeks++;
            startedPoints += wk.points;
          }
        }

        const info = teamInfo.get(teamId);
        const pl = players.get(item.playerId);

        pickups.push({
          year,
          week,
          type: t.type === "WAIVER" ? "Waiver" : "Free Agent",
          bid: t.bidAmount ?? 0,
          playerId: item.playerId,
          player: pl?.name ?? `Player #${item.playerId}`,
          position: pl?.position ?? "?",
          teamId,
          team: info?.team ?? `Team ${teamId}`,
          manager: info?.manager ?? `Team ${teamId}`,
          startedPoints: Math.round(startedPoints * 10) / 10,
          startedWeeks,
          rosteredWeeks,
        });
      }
    }
  });

  pickups.sort((a, b) => b.startedPoints - a.startedPoints);

  return Response.json(
    {
      year,
      totalPickups: pickups.length,
      rosterWeeksLoaded: rosterWeeks.filter((d) => d?.teams?.length).length,
      pickups,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}