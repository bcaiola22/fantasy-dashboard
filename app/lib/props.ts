import { normCdf, toOdds } from "./odds";

export type Prop = {
  gameId: number;
  side: "home" | "away";
  playerId: number;
  name: string;
  pos: string;
  market: string;
  label: string;
  proj: number;
  actual: number;
  line: number;
  over: string;
  under: string | null; // null = "Yes only" bet (Anytime TD)
  locked: boolean;
    done: boolean; // player's NFL game is over
};

const POS: Record<number, string> = { 1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST" };

type Stat = {
  scoringPeriodId: number;
  statSourceId: number;
  appliedTotal?: number;
  stats?: Record<string, number>;
};
type Entry = {
  lineupSlotId: number;
  playerPoolEntry?: {
    lineupLocked?: boolean;
    player?: { id: number; fullName: string; defaultPositionId: number; proTeamId?: number; stats?: Stat[] };
  };
};
type SideRaw = { teamId: number; rosterForCurrentScoringPeriod?: { entries?: Entry[] } };
type MatchRaw = { id: number; matchupPeriodId: number; home?: SideRaw; away?: SideRaw };

type MarketDef = {
  key: string;
  label: string;
  ids: number[] | null; // ESPN stat ids (null = fantasy points)
  kind: "normal" | "poisson" | "yes";
  min: number; // minimum projection to offer the bet
  sd?: (p: number) => number;
};

// ESPN stat ids: 3 pass yds, 4 pass TD, 20 INT, 24 rush yds, 25 rush TD, 42 rec yds, 43 rec TD, 53 receptions
const MARKETS: MarketDef[] = [
  { key: "fpts", label: "Fantasy Pts", ids: null, kind: "normal", min: 1, sd: (p) => Math.max(3, p * 0.5) },
  { key: "passYds", label: "Pass Yds", ids: [3], kind: "normal", min: 100, sd: (p) => Math.max(30, p * 0.25) },
  { key: "passTd", label: "Pass TDs", ids: [4], kind: "poisson", min: 0.5 },
  { key: "int", label: "INTs", ids: [20], kind: "poisson", min: 0.3 },
  { key: "rushYds", label: "Rush Yds", ids: [24], kind: "normal", min: 10, sd: (p) => Math.max(12, p * 0.4) },
  { key: "recYds", label: "Rec Yds", ids: [42], kind: "normal", min: 10, sd: (p) => Math.max(12, p * 0.45) },
  { key: "rec", label: "Receptions", ids: [53], kind: "normal", min: 1.5, sd: (p) => Math.max(1, p * 0.45) },
  { key: "td", label: "Anytime TD", ids: [25, 43], kind: "yes", min: 0.1 },
];

function hookLine(x: number) {
  let l = Math.round(x * 2) / 2;
  if (Number.isInteger(l)) l += x >= l ? 0.5 : -0.5;
  return l;
}

// Chance of k or fewer when the average is lam (for TDs / INTs)
function poisCdf(k: number, lam: number) {
  let term = Math.exp(-lam);
  let sum = term;
  for (let i = 1; i <= k; i++) {
    term *= lam / i;
    sum += term;
  }
  return sum;
}

const vig = (p: number) => toOdds(Math.min(0.97, p + 0.0238));

function valueOf(s: Stat | undefined, mk: MarketDef) {
  if (!s) return 0;
  if (!mk.ids) return s.appliedTotal ?? 0;
  return mk.ids.reduce((x, id) => x + (s.stats?.[id] ?? 0), 0);
}
// NFL teams whose game that week is over (from ESPN's public NFL scoreboard)
async function finishedTeams(year: number, week: number): Promise<Set<number>> {
  try {
    const r = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${year}&seasontype=2&week=${week}`,
      { cache: "no-store" }
    );
    if (!r.ok) return new Set();
    const d = await r.json();
    const done = new Set<number>();
    for (const ev of d.events ?? []) {
      const comp = ev.competitions?.[0];
      if (comp?.status?.type?.state !== "post") continue;
      for (const c of comp.competitors ?? []) done.add(Number(c.team?.id));
    }
    return done;
  } catch {
    return new Set();
  }
}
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
  const finished = await finishedTeams(year, period);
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
        const locked = !!e.playerPoolEntry?.lineupLocked || actS !== undefined;

        for (const mk of MARKETS) {
          const proj = valueOf(projS, mk);
          if (!includeBench && proj < mk.min) continue;

          let line: number;
          let over: string;
          let under: string | null;
          if (mk.kind === "normal") {
            line = hookLine(proj);
            const sd = mk.sd!(proj);
            const op = 1 - normCdf((line - proj) / sd);
            over = vig(op);
            under = vig(1 - op);
          } else if (mk.kind === "poisson") {
            line = Math.max(0.5, Math.round(proj - 0.5) + 0.5);
            const op = 1 - poisCdf(Math.floor(line), proj);
            over = vig(op);
            under = vig(1 - op);
          } else {
            line = 0.5;
            over = toOdds(Math.min(0.97, 1 - Math.exp(-proj) + 0.03));
            under = null;
          }

          out.push({
            gameId: m.id,
            side,
            playerId: p.id,
            name: p.fullName,
            pos: POS[p.defaultPositionId] ?? "",
            market: mk.key,
            label: mk.label,
            proj,
            actual: valueOf(actS, mk),
            line,
            over,
            under,
                        locked,
            done: finished.has(p.proTeamId ?? -1),
          });
        }
      }
    }
  }
  return out;
}