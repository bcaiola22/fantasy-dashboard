import { NextRequest } from "next/server";

type Slot = {
  teamId: number;
  team: string;
  manager: string;
  seed: number | null;
  points: number;
  projected: number | null;
  winProbability: number | null;
} | null;

export async function GET(req: NextRequest) {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const espnS2 = process.env.ESPN_S2;
  const swid = process.env.ESPN_SWID;

  if (!leagueId || !espnS2 || !swid) {
    return Response.json({ error: "ESPN configuration missing" }, { status: 500 });
  }

  const year = Number(new URL(req.url).searchParams.get("year") ?? 2026);
  const base =
    `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${year}` +
    `/segments/0/leagues/${leagueId}`;
  const headers = { Cookie: `espn_s2=${espnS2}; SWID=${swid}`, Accept: "application/json" };

  const getJson = async (url: string) => {
    try {
      const r = await fetch(url, { headers, cache: "no-store" });
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  };

  // 1) League info: teams, settings, current week
  const info = await getJson(`${base}?view=mTeam&view=mSettings&view=mStatus`);
  if (!info) {
    return Response.json({ error: "Could not load league" }, { status: 502 });
  }

  const currentPeriod: number = info.status?.currentMatchupPeriod ?? 0;
  const currentScoring: number = info.scoringPeriodId ?? currentPeriod;
  const playoffTeamCount: number = info.settings?.scheduleSettings?.playoffTeamCount ?? 6;
  const regularSeasonWeeks: number = info.settings?.scheduleSettings?.matchupPeriodCount ?? 14;

  // 2) Schedule with live scores for the current week
  const sched = await getJson(
    `${base}?view=mMatchupScore&view=mScoreboard&scoringPeriodId=${currentScoring}`
  );

  const members = new Map<string, string>();
  for (const m of info.members ?? []) {
    members.set(m.id, `${m.firstName ?? ""} ${m.lastName ?? ""}`.replace(/\s+/g, " ").trim());
  }
  const teams = new Map<number, { team: string; manager: string; seed: number | null; record: string }>();
  for (const t of info.teams ?? []) {
    const owner = t.primaryOwner ?? t.owners?.[0];
    const name = (t.name ?? `${t.location ?? ""} ${t.nickname ?? ""}`).replace(/\s+/g, " ").trim();
    const r = t.record?.overall;
    teams.set(t.id, {
      team: name,
      manager: members.get(owner) ?? name,
      seed: t.playoffSeed ?? null,
      record: r ? `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ""}` : "",
    });
  }

  const slot = (side: any): Slot => {
    if (!side?.teamId) return null;
    const t = teams.get(side.teamId);
    const points = side.totalPointsLive ?? side.totalPoints ?? 0;
    return {
      teamId: side.teamId,
      team: t?.team ?? `Team ${side.teamId}`,
      manager: t?.manager ?? `Team ${side.teamId}`,
      seed: t?.seed ?? null,
            points: Math.round(points * 100) / 100,
      projected:
        side.totalProjectedPointsLive ?? side.totalProjectedPoints ?? null,
      winProbability: typeof side.winProbability === "number" ? side.winProbability : null,
    };
  };

  const schedule: any[] = sched?.schedule ?? [];
  const playoffGames = schedule.filter((m) => m.playoffTierType === "WINNERS_BRACKET");

  // Rounds
  const totalRounds = Math.max(1, Math.ceil(Math.log2(playoffTeamCount)));
  const firstPeriod = regularSeasonWeeks + 1;
  const labelFor = (i: number) => {
    const fromEnd = totalRounds - 1 - i;
    if (fromEnd === 0) return "🏆 Championship";
    if (fromEnd === 1) return "Semifinals";
    if (fromEnd === 2) return "Quarterfinals";
    return `Round ${i + 1}`;
  };

  const rounds = Array.from({ length: totalRounds }, (_, i) => {
    const period = firstPeriod + i;
    const games = playoffGames
      .filter((m) => m.matchupPeriodId === period)
      .map((m) => {
        const home = slot(m.home);
        const away = slot(m.away);
        const done = m.winner === "HOME" || m.winner === "AWAY";
        const status = done ? "final" : period === currentPeriod ? "live" : period < currentPeriod ? "final" : "upcoming";
        const winnerId = m.winner === "HOME" ? home?.teamId : m.winner === "AWAY" ? away?.teamId : null;
        return {
          id: m.id,
          home,
          away,
          bye: !!home && !away,
          status,
          winnerId: winnerId ?? null,
          // Placeholders for later: projections + win odds
          projections: null as null | { home: number; away: number },
          odds: null as null | { home: number; away: number },
        };
      })
      .sort((a, b) => (a.home?.seed ?? 99) - (b.home?.seed ?? 99));

    return { period, label: labelFor(i), games };
  });

  // Teams with a first-round bye = playoff seeds not playing in round 1
  const round1Teams = new Set<number>();
  for (const g of rounds[0]?.games ?? []) {
    if (g.home && !g.bye) round1Teams.add(g.home.teamId);
    if (g.away) round1Teams.add(g.away.teamId);
  }
  const byes = [...teams.entries()]
    .filter(([id, t]) => t.seed !== null && t.seed <= playoffTeamCount && !round1Teams.has(id))
    .map(([id, t]) => ({ teamId: id, ...t }))
    .sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99));

  const seeds = [...teams.entries()]
    .filter(([, t]) => t.seed !== null && t.seed <= playoffTeamCount)
    .map(([id, t]) => ({ teamId: id, ...t }))
    .sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99));

  return Response.json(
    { year, currentPeriod, playoffTeamCount, regularSeasonWeeks, seeds, byes, rounds },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}