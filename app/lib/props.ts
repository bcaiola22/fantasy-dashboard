import { normCdf, toOdds } from "./odds";

export type Prop = {
  gameId: number;
  side: "home" | "away";
  playerId: number;
  name: string;
  pos: string;
  proj: number;
  actual: number;
  line: number;
  over: string;
  under: string;
  locked: boolean;
};

const POS: Record<number, string> = { 1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST" };

type Stat = { scoringPeriodId: number; statSourceId: number; appliedTotal?: number };
type Entry = {
  lineupSlotId: number;
  playerPoolEntry?: {
    lineupLocked?: boolean;
    player?: { id: number; fullName: string; defaultPositionId: number; stats?: Stat[] };
  };
};
type SideRaw = { teamId: number; rosterForCurrentScoringPeriod?: { entries?: Entry[] } };
type MatchRaw = { id: number; matchupPeriodId: number; home?: SideRaw; away?: SideRaw };

function hookLine(x: number) {
  let l = Math.round(x * 2) / 2;
  if (Number.isInteger(l)) l += x >= l ? 0.5 : -0.5;
  return l;
}

const vig = (p: number) => toOdds(Math.min(0.97, p + 0.0238));

export async function loadProps(year: number, period: number, includeBench = false): Promise<Prop[]> {
  const url = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${year}/segments/0/leagues/${process.env.ESPN_LEAGUE_ID}?view=mMatchupScore&view=mScoreboard&scoringPeriodId=${period}`;
  const r = await fetch(url, {
    headers: {
      Cookie: `espn_s2=${process.env.ESPN_S2}; SWID=${process.env.ESPN_SWID}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });
  if (!r.ok) return [];
  const d = await r.json();
  const out: Prop[] = [];

  for (const m of (d.schedule ?? []) as MatchRaw[]) {
    if (m.matchupPeriodId !== period) continue;
    for (const side of ["home", "away"] as const) {
      for (const e of m[side]?.rosterForCurrentScoringPeriod?.entries ?? []) {
        const bench = e.lineupSlotId === 20 || e.lineupSlotId === 21;
        if (bench && !includeBench) continue;
        const p = e.playerPoolEntry?.player;
        if (!p) continue;
        const st = p.stats ?? [];
        const projS = st.find((s) => s.scoringPeriodId === period && s.statSourceId === 1);
        const actS = st.find((s) => s.scoringPeriodId === period && s.statSourceId === 0);
        const proj = projS?.appliedTotal ?? 0;
        if (proj < 1 && !includeBench) continue;

        const line = hookLine(proj);
        const sd = Math.max(3, proj * 0.5);
        const overP = 1 - normCdf((line - proj) / sd);

        out.push({
          gameId: m.id,
          side,
          playerId: p.id,
          name: p.fullName,
          pos: POS[p.defaultPositionId] ?? "",
          proj,
          actual: actS?.appliedTotal ?? 0,
          line,
          over: vig(overP),
          under: vig(1 - overP),
          locked: !!e.playerPoolEntry?.lineupLocked || actS !== undefined,
        });
      }
    }
  }
  return out;
}