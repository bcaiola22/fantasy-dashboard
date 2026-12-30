import { Redis } from "@upstash/redis";
import { createHash, randomUUID } from "crypto";
import { buildMarket, decimalOdds, fmtLine, Market, PGame, normCdf, toOdds } from "../../lib/odds";
import { loadProps, Prop } from "../../lib/props";

type Leg = {
  gameId: number;
  type: "ml" | "sp" | "ou" | "tt" | "pp" | "fut";
  pick: string;
  line: number | null;
  odds: string;
  label: string;
  matchup: string;
  playerId?: number;
  period?: number;
  result?: "win" | "loss" | "push" | null;
    live?: { now: string; state: "ahead" | "behind" | "won" | "lost" } | null;
};
type Bet = {
  id: string; user: string; name: string; legs: Leg[];
  stake: number; payout: number;
  status: "pending" | "won" | "lost" | "push";
  placedAt: number; settledAt?: number;
};
type User = { name: string; pinHash: string; balance: number; created: number };
type Fut = { teamId: number; team: string; manager: string; prob: number; odds: string };
type FutState = { futures: Fut[]; championId: number | null; losers: Set<number> };

const START = 1000;
const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const slug = (s: string) =>
  clean(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const hashPin = (u: string, pin: string) =>
  createHash("sha256").update(`pjp:${u}:${pin}`).digest("hex");
const db = () =>
  new Redis({ url: process.env.KV_REST_API_URL!, token: process.env.KV_REST_API_TOKEN! });
function parse<T>(v: unknown): T {
  return (typeof v === "string" ? JSON.parse(v) : v) as T;
}
const err = (msg: string, status = 400) => Response.json({ ok: false, error: msg }, { status });

type TeamRaw = { id: number; record?: { overall?: { wins?: number; losses?: number; ties?: number; pointsFor?: number } } };

async function loadGames(origin: string) {
  const res = await fetch(`${origin}/api/playoffs`, { cache: "no-store" });
  const d = await res.json();
  if (d.error) throw new Error("playoffs");
  const rounds: { games: PGame[] }[] = d.rounds ?? [];
  const games: PGame[] = rounds.flatMap((r) => r.games);

  const url = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${d.year}/segments/0/leagues/${process.env.ESPN_LEAGUE_ID}?view=mTeam`;
  const r = await fetch(url, {
    headers: {
      Cookie: `espn_s2=${process.env.ESPN_S2}; SWID=${process.env.ESPN_SWID}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });
  const league = await r.json();
  const names: string[] = (league.members ?? [])
    .map((m: { firstName?: string; lastName?: string }) => clean(`${m.firstName ?? ""} ${m.lastName ?? ""}`))
    .filter(Boolean);
  const managers = [...new Set(names)].sort();

  // Season scoring average per team (used for title odds)
  const ppg = new Map<number, number>();
  for (const t of (league.teams ?? []) as TeamRaw[]) {
    const o = t.record?.overall;
    const gp = (o?.wins ?? 0) + (o?.losses ?? 0) + (o?.ties ?? 0);
    if (gp > 0) ppg.set(t.id, (o?.pointsFor ?? 0) / gp);
  }

  return { games, rounds, managers, ppg, year: Number(d.year), period: Number(d.currentPeriod) };
}

function buildFutures(rounds: { games: PGame[] }[], ppg: Map<number, number>): FutState {
  const losers = new Set<number>();
  for (const g of rounds.flatMap((r) => r.games)) {
    if (g.status === "final" && g.winnerId != null && g.home && g.away) {
      losers.add(g.home.teamId === g.winnerId ? g.away.teamId : g.home.teamId);
    }
  }
  const real = rounds.map((r) => r.games.filter((g) => !g.bye && g.home && g.away));
  const vig = (p: number) => toOdds(Math.min(0.97, p * 1.08));
  const homeP = (g: PGame) =>
    g.home!.winProbability ?? (g.away!.winProbability != null ? 1 - g.away!.winProbability : 0.5);

  const last = real[real.length - 1] ?? [];
  // Championship is set
  if (last.length === 1) {
    const c = last[0];
    if (c.status === "final") return { futures: [], championId: c.winnerId, losers };
    const hp = homeP(c);
    return {
      futures: [
        { teamId: c.home!.teamId, team: c.home!.team, manager: c.home!.manager, prob: hp, odds: vig(hp) },
        { teamId: c.away!.teamId, team: c.away!.team, manager: c.away!.manager, prob: 1 - hp, odds: vig(1 - hp) },
      ].sort((a, b) => b.prob - a.prob),
      championId: null,
      losers,
    };
  }

  // Semifinals stage: two games, winners meet in the final
  const semis = real.length >= 2 ? real[real.length - 2] : [];
  if (last.length === 0 && semis.length === 2) {
    const sides = semis.map((g) => {
      const hp = g.status === "final" ? (g.winnerId === g.home!.teamId ? 1 : 0) : homeP(g);
      return [
        { s: g.home!, reach: hp },
        { s: g.away!, reach: 1 - hp },
      ];
    });
    const beat = (a: number, b: number) =>
      normCdf(((ppg.get(a) ?? 100) - (ppg.get(b) ?? 100)) / 30);
    const futures: Fut[] = [];
    for (let k = 0; k < 2; k++) {
      for (const me of sides[k]) {
        const prob = me.reach * sides[1 - k].reduce((x, o) => x + o.reach * beat(me.s.teamId, o.s.teamId), 0);
        if (prob <= 0) continue;
        futures.push({ teamId: me.s.teamId, team: me.s.team, manager: me.s.manager, prob, odds: vig(prob) });
      }
    }
    return { futures: futures.sort((a, b) => b.prob - a.prob), championId: null, losers };
  }

  return { futures: [], championId: null, losers };
}

function gradeLeg(l: Leg, g: PGame): "win" | "loss" | "push" {
  const hp = g.home!.points;
  const ap = g.away!.points;
  if (l.type === "ml") {
    const homeWon = g.winnerId != null ? g.winnerId === g.home!.teamId : hp > ap;
    if (g.winnerId == null && hp === ap) return "push";
    return (l.pick === "home") === homeWon ? "win" : "loss";
  }
  if (l.type === "sp") {
    const m = (l.pick === "home" ? hp - ap : ap - hp) + (l.line ?? 0);
    return m > 0 ? "win" : m < 0 ? "loss" : "push";
  }
  if (l.type === "tt") {
    const [side, ou] = l.pick.split("-");
    const d = (side === "home" ? hp : ap) - (l.line ?? 0);
    if (d === 0) return "push";
    return (ou === "over") === d > 0 ? "win" : "loss";
  }
  const t = hp + ap - (l.line ?? 0);
  if (t === 0) return "push";
  return (l.pick === "over") === t > 0 ? "win" : "loss";
}
// Stats that can only go up, so an Over can be won early
const MONO = new Set(["passTd", "int", "td", "rec"]);

function propClinch(leg: Leg, pr: Prop | undefined): "win" | "loss" | null {
  if (!pr) return null;
  const ou = leg.pick.split(":")[2];
  const line = leg.line ?? 0;
  // Player's NFL game is over: grade it for real
  if (pr.done) {
    if (pr.actual === line) return null;
    return (pr.actual > line) === (ou === "over") ? "win" : "loss";
  }
  // Still playing: stats that only go up can be won early
  if (MONO.has(pr.market) && pr.actual > line) return ou === "over" ? "win" : "loss";
  return null;
}

function liveOf(leg: Leg, g: PGame | undefined, pr: Prop | undefined, fx: FutState): Leg["live"] {
  if (leg.type === "fut") {
    const tid = Number(leg.pick);
    return fx.losers.has(tid) ? { now: "Eliminated", state: "lost" } : { now: "Still alive", state: "ahead" };
  }
  if (leg.type === "pp") {
    if (!pr) return null;
    const line = leg.line ?? 0;
    const now = `${pr.actual.toFixed(pr.market === "fpts" ? 1 : 0)} / ${line.toFixed(1)}`;
    const c = propClinch(leg, pr);
    if (c) return { now, state: c === "win" ? "won" : "lost" };
    const over = leg.pick.split(":")[2] === "over";
    return { now, state: (over ? pr.actual > line : pr.actual < line) ? "ahead" : "behind" };
  }
  if (!g || !g.home || !g.away || g.status === "upcoming") return null;
  const hp = g.home.points;
  const ap = g.away.points;
  const line = leg.line ?? 0;
  if (leg.type === "ml" || leg.type === "sp") {
    const margin = (leg.pick === "home" ? hp - ap : ap - hp) + (leg.type === "sp" ? line : 0);
    return { now: `${margin >= 0 ? "+" : ""}${margin.toFixed(1)}`, state: margin > 0 ? "ahead" : "behind" };
  }
  if (leg.type === "tt") {
    const [side, ou] = leg.pick.split("-");
    const pts = side === "home" ? hp : ap;
    return { now: `${pts.toFixed(1)} / ${line.toFixed(1)}`, state: (ou === "over" ? pts > line : pts < line) ? "ahead" : "behind" };
  }
  const t = hp + ap;
  return { now: `${t.toFixed(1)} / ${line.toFixed(1)}`, state: (leg.pick === "over" ? t > line : t < line) ? "ahead" : "behind" };
}
async function settle(r: Redis, games: PGame[], year: number, fx: FutState) {
  const all = (await r.hgetall<Record<string, unknown>>("bets")) ?? {};
  const byId = new Map(games.map((g) => [g.id, g]));
  const propCache = new Map<number, Prop[]>();
  const propsFor = async (p: number) => {
    if (!propCache.has(p)) propCache.set(p, await loadProps(year, p, true).catch(() => []));
    return propCache.get(p)!;
  };

  for (const v of Object.values(all)) {
    const b = parse<Bet>(v);
    if (b.status !== "pending") continue;
    let done = true;
    let lost = false;
    let mult = 1;
    let anyWin = false;
    for (const leg of b.legs) {
      let res: "win" | "loss" | "push" | null = null;

      if (leg.type === "fut") {
        const tid = Number(leg.pick);
        if (fx.losers.has(tid)) res = "loss";
        else if (fx.championId != null) res = tid === fx.championId ? "win" : "loss";
        if (!res) { done = false; continue; }
      } else {
                const g = byId.get(leg.gameId);
        if (leg.type === "pp" && g && g.status !== "final") {
          const [pid, mk] = leg.pick.split(":");
          const pr = (await propsFor(leg.period ?? 0)).find(
            (x) => x.playerId === Number(pid) && x.market === (mk ?? "fpts")
          );
          const c = propClinch(leg, pr);
          if (c) {
            leg.result = c;
            if (c === "loss") lost = true;
            else { mult *= decimalOdds(leg.odds); anyWin = true; }
            continue;
          }
        }
        if (!g || g.status !== "final" || !g.home || !g.away) { done = false; continue; }
        if (leg.type === "pp") {
          const [pid, mk, ou] = leg.pick.split(":");
          const pr = (await propsFor(leg.period ?? 0)).find(
            (x) => x.playerId === Number(pid) && x.market === (mk ?? "fpts")
          );
          if (!pr) res = "push";
          else {
            const d = pr.actual - (leg.line ?? 0);
            res = d === 0 ? "push" : (ou === "over") === d > 0 ? "win" : "loss";
          }
        } else {
          res = gradeLeg(leg, g);
        }
      }

      leg.result = res;
      if (res === "loss") lost = true;
      else if (res === "win") { mult *= decimalOdds(leg.odds); anyWin = true; }
    }
    if (!lost && !done) continue;

    if (lost) { b.status = "lost"; b.payout = 0; }
    else if (!anyWin) { b.status = "push"; b.payout = b.stake; }
    else { b.status = "won"; b.payout = Math.round(b.stake * mult); }
    b.settledAt = Date.now();

    if (b.payout > 0) {
      const u = parse<User>(await r.get(`user:${b.user}`));
      if (u) { u.balance += b.payout; await r.set(`user:${b.user}`, u); }
    }
    await r.hset("bets", { [b.id]: b });
  }
}

function makeLeg(m: Market, type: string, pick: string): Leg | null {
  const matchup = `${m.home.team} vs ${m.away.team}`;
  if (type === "ml" && (pick === "home" || pick === "away")) {
    const s = m[pick];
    if (!s.ml) return null;
    return { gameId: m.gameId, type, pick, line: null, odds: s.ml, label: `${s.team} to win`, matchup };
  }
  if (type === "sp" && (pick === "home" || pick === "away")) {
    const s = m[pick];
    if (s.spread === null || !s.spreadOdds) return null;
    return { gameId: m.gameId, type, pick, line: s.spread, odds: s.spreadOdds, label: `${s.team} ${fmtLine(s.spread)}`, matchup };
  }
  if (type === "ou" && (pick === "over" || pick === "under") && m.total) {
    return {
      gameId: m.gameId, type, pick, line: m.total.line, odds: m.total[pick],
      label: `Game Total ${pick === "over" ? "Over" : "Under"} ${m.total.line.toFixed(1)}`, matchup,
    };
  }
  if (type === "tt") {
    const [side, ou] = pick.split("-");
    if ((side === "home" || side === "away") && (ou === "over" || ou === "under")) {
      const t = m[side].tt;
      if (!t) return null;
      return {
        gameId: m.gameId, type: "tt", pick, line: t.line, odds: t[ou],
        label: `${m[side].team} ${ou === "over" ? "Over" : "Under"} ${t.line.toFixed(1)}`, matchup,
      };
    }
  }
  return null;
}

export async function GET(req: Request) {
  try {
    const u = new URL(req.url);
    const me = u.searchParams.get("user");
    const isAdmin = !!process.env.ADMIN_KEY && u.searchParams.get("admin") === process.env.ADMIN_KEY;
    const r = db();
    const { games, rounds, managers, ppg, year, period } = await loadGames(u.origin);
    const fx = buildFutures(rounds, ppg);
    await settle(r, games, year, fx);

    const markets = games.map(buildMarket).filter((m): m is Market => m !== null);
    const openIds = new Set(games.filter((g) => !g.bye && g.status !== "final").map((g) => g.id));
    const props = (await loadProps(year, period).catch(() => [] as Prop[])).filter((p) => openIds.has(p.gameId));

    const all = Object.values((await r.hgetall<Record<string, unknown>>("bets")) ?? {}).map((v) => parse<Bet>(v));
    const slugs = ((await r.smembers("users")) ?? []) as string[];

    const leaderboard = (
      await Promise.all(
        slugs.map(async (s) => {
          const usr = parse<User>(await r.get(`user:${s}`));
          if (!usr) return null;
          const mine = all.filter((b) => b.user === s);
          return {
            slug: s,
            name: usr.name,
            balance: usr.balance,
            won: mine.filter((b) => b.status === "won").length,
            lost: mine.filter((b) => b.status === "lost").length,
            atRisk: mine.filter((b) => b.status === "pending").reduce((x, b) => x + b.stake, 0),
            biggestHit: Math.max(0, ...mine.filter((b) => b.status === "won").map((b) => b.payout)),
          };
        })
      )
    )
      .filter((x) => x !== null)
      .sort((a, b) => b!.balance + b!.atRisk - (a!.balance + a!.atRisk));

    const sorted = [...all].sort((a, b) => b.placedAt - a.placedAt);
            const byId = new Map(games.map((g) => [g.id, g]));
    const liveProps = new Map<number, Prop[]>();
    for (const b of sorted) {
      if (!b.legs.some((l) => !l.result)) continue; // every leg already graded
      for (const l of b.legs) {
        if (l.result) continue;
        const g = byId.get(l.gameId);
        let pr: Prop | undefined;
        if (l.type === "pp") {
          const per = l.period ?? period;
          if (!liveProps.has(per)) liveProps.set(per, await loadProps(year, per, true).catch(() => [] as Prop[]));
          const [pid, mk] = l.pick.split(":");
          pr = liveProps.get(per)!.find((x) => x.playerId === Number(pid) && x.market === (mk ?? "fpts"));
          const c = propClinch(l, pr);
          if (pr?.done && c) { l.result = c; continue; } // player's game is over
        } else if (l.type !== "fut" && g && g.status === "final" && g.home && g.away) {
          l.result = gradeLeg(l, g); // fantasy matchup is over
          continue;
        }
        l.live = liveOf(l, g, pr, fx);
      }
    }
    return Response.json(
      {
        year,
        markets,
        props,
        futures: fx.futures,
        managers,
        leaderboard,
        myBets: me ? sorted.filter((b) => b.user === me) : [],
        recent: sorted.slice(0, 15),
        allBets: isAdmin ? sorted : null,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return Response.json({ error: "Sportsbook unavailable" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) return err("Bad request");
    const name = clean(String(body.name ?? ""));
    const pin = String(body.pin ?? "");
    if (!name || !/^\d{4}$/.test(pin)) return err("Pick your name and a 4-digit PIN");

    const s = slug(name);
    const r = db();
    const { games, rounds, managers, ppg, year, period } = await loadGames(new URL(req.url).origin);
    if (!managers.some((m) => slug(m) === s)) return err("That's not a PJP BOYS manager");

    const existing = await r.get(`user:${s}`);
    let user: User;
    if (!existing) {
      user = { name, pinHash: hashPin(s, pin), balance: START, created: Date.now() };
      await r.set(`user:${s}`, user);
      await r.sadd("users", s);
    } else {
      user = parse<User>(existing);
      if (user.pinHash !== hashPin(s, pin)) return err("Wrong PIN", 401);
    }

    if (body.action === "login") {
      return Response.json({ ok: true, slug: s, name: user.name, balance: user.balance });
    }

    if (body.action === "bet") {
      const stake = Math.floor(Number(body.stake));
      if (!(stake >= 1)) return err("Bet at least 1 PJP Buck");
      if (stake > user.balance) return err("Not enough PJP Bucks");
      const picks: { gameId: number; type: string; pick: string }[] = Array.isArray(body.legs) ? body.legs : [];
      if (picks.length < 1 || picks.length > 8) return err("1 to 8 picks per bet");

      const used = new Set<string>();
      const legs: Leg[] = [];
      let props: Prop[] | null = null;
      let fx: FutState | null = null;

      for (const p of picks) {
        const pick = String(p.pick);

        if (p.type === "fut") {
          if (used.has("fut")) return err("Only one futures pick per bet");
          used.add("fut");
          if (!fx) fx = buildFutures(rounds, ppg);
          const f = fx.futures.find((x) => String(x.teamId) === pick);
          if (!f) return err("That futures bet isn't available");
          legs.push({
            gameId: 0, type: "fut", pick, line: null, odds: f.odds,
            label: `${f.team} to win the ${year} title`, matchup: "🏆 Futures",
          });
          continue;
        }

        const g = games.find((x) => x.id === Number(p.gameId));
        if (!g || g.status === "final") return err("That matchup is closed");
        const key =
          p.type === "pp" ? `${g.id}-pp-${pick.split(":").slice(0, 2).join(":")}`
          : p.type === "tt" ? `${g.id}-tt-${pick.split("-")[0]}`
          : p.type === "ml" || p.type === "sp" ? `${g.id}-side`
          : `${g.id}-${p.type}`;
        if (used.has(key)) return err("Those two picks can't go together (same bet, or Win + Spread in the same game)");
        used.add(key);

        let leg: Leg | null = null;
        if (p.type === "pp") {
          if (!props) props = await loadProps(year, period).catch(() => [] as Prop[]);
          const [pid, mk, ou] = pick.split(":");
          const pr = props.find((x) => x.playerId === Number(pid) && x.market === mk && x.gameId === g.id);
          if (pr && pr.locked) return err(`${pr.name} is locked (his game has started)`);
          const odds = pr ? (ou === "over" ? pr.over : pr.under) : null;
          if (pr && odds && (ou === "over" || ou === "under")) {
            leg = {
              gameId: g.id, type: "pp", pick, line: pr.line, odds,
              label:
                pr.market === "td"
                  ? `${pr.name} Anytime TD`
                  : `${pr.name} ${ou === "over" ? "Over" : "Under"} ${pr.line.toFixed(1)} ${pr.label}`,
              matchup: `${g.home?.team} vs ${g.away?.team}`,
              playerId: pr.playerId, period,
            };
          }
        } else {
          const m = buildMarket(g);
          leg = m ? makeLeg(m, p.type, pick) : null;
        }
        if (!leg) return err("Those odds aren't available right now");
        legs.push(leg);
      }

      const dec = legs.reduce((x, l) => x * decimalOdds(l.odds), 1);
      const bet: Bet = {
        id: randomUUID(), user: s, name: user.name, legs, stake,
        payout: Math.round(stake * dec), status: "pending", placedAt: Date.now(),
      };
      user.balance -= stake;
      await r.set(`user:${s}`, user);
      await r.hset("bets", { [bet.id]: bet });
      return Response.json({ ok: true, bet, balance: user.balance });
    }

    return err("Unknown action");
  } catch {
    return err("Sportsbook unavailable", 500);
  }
}