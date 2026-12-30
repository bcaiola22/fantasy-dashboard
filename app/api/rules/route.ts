import { Redis } from "@upstash/redis";
import { createHash, randomUUID } from "crypto";

type Vote = { name: string; vote: "yes" | "no"; at: number };
type Proposal = {
  id: string;
  title: string;
  details: string;
  author: string;
  authorSlug: string;
  createdAt: number;
  closesAt: number;
  votes: Record<string, Vote>;
  status: "open" | "passed" | "failed";
  closedAt?: number;
};
type User = { name: string; pinHash: string; balance: number; created: number };

const VOTE_DAYS = 7;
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

async function loadManagers(origin: string) {
  const d = await (await fetch(`${origin}/api/playoffs`, { cache: "no-store" })).json();
  const year = d.year ?? new Date().getFullYear();
  const url = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${year}/segments/0/leagues/${process.env.ESPN_LEAGUE_ID}?view=mTeam`;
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
  return [...new Set(names)].sort();
}

const tally = (p: Proposal) => {
  const v = Object.values(p.votes);
  return { yes: v.filter((x) => x.vote === "yes").length, no: v.filter((x) => x.vote === "no").length };
};

// Close the vote once a majority is reached or time runs out
function finalize(p: Proposal, needed: number) {
  if (p.status !== "open") return false;
  const { yes, no } = tally(p);
  if (yes >= needed) p.status = "passed";
  else if (no >= needed) p.status = "failed";
  else if (Date.now() >= p.closesAt) p.status = yes > no ? "passed" : "failed";
  else return false;
  p.closedAt = Date.now();
  return true;
}

export async function GET(req: Request) {
  try {
    const r = db();
    const managers = await loadManagers(new URL(req.url).origin);
    const needed = Math.floor(managers.length / 2) + 1;
    const raw = (await r.hgetall<Record<string, unknown>>("rules")) ?? {};
    const proposals: Proposal[] = [];
    for (const v of Object.values(raw)) {
      const p = parse<Proposal>(v);
      if (finalize(p, needed)) await r.hset("rules", { [p.id]: p });
      proposals.push(p);
    }
    proposals.sort((a, b) => {
      if ((a.status === "open") !== (b.status === "open")) return a.status === "open" ? -1 : 1;
      return b.createdAt - a.createdAt;
    });
    return Response.json(
      { managers, needed, voteDays: VOTE_DAYS, proposals },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return Response.json({ error: "Rules unavailable" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) return err("Bad request");
    const r = db();

    // Commissioner delete
    if (body.action === "delete") {
      if (!process.env.ADMIN_KEY || body.admin !== process.env.ADMIN_KEY) return err("Not allowed", 401);
      await r.hdel("rules", String(body.id));
      return Response.json({ ok: true });
    }

    const name = clean(String(body.name ?? ""));
    const pin = String(body.pin ?? "");
    if (!name || !/^\d{4}$/.test(pin)) return err("Pick your name and a 4-digit PIN");
    const s = slug(name);
    const managers = await loadManagers(new URL(req.url).origin);
    if (!managers.some((m) => slug(m) === s)) return err("That's not a PJP BOYS manager");
    const needed = Math.floor(managers.length / 2) + 1;

    // Same accounts as the sportsbook
    const existing = await r.get(`user:${s}`);
    let user: User;
    if (!existing) {
      user = { name, pinHash: hashPin(s, pin), balance: 1000, created: Date.now() };
      await r.set(`user:${s}`, user);
      await r.sadd("users", s);
    } else {
      user = parse<User>(existing);
      if (user.pinHash !== hashPin(s, pin)) return err("Wrong PIN", 401);
    }

    if (body.action === "login") {
      return Response.json({ ok: true, slug: s, name: user.name });
    }

    if (body.action === "propose") {
      const title = clean(String(body.title ?? ""));
      const details = String(body.details ?? "").trim();
      if (title.length < 3 || title.length > 120) return err("Title must be 3 to 120 characters");
      if (details.length > 1500) return err("Description is too long (1,500 characters max)");
      const raw = (await r.hgetall<Record<string, unknown>>("rules")) ?? {};
      const mineOpen = Object.values(raw)
        .map((v) => parse<Proposal>(v))
        .filter((p) => p.authorSlug === s && p.status === "open").length;
      if (mineOpen >= 3) return err("You already have 3 open proposals. Wait for one to close.");
      const now = Date.now();
      const p: Proposal = {
        id: randomUUID(),
        title,
        details,
        author: user.name,
        authorSlug: s,
        createdAt: now,
        closesAt: now + VOTE_DAYS * 24 * 60 * 60 * 1000,
        votes: { [s]: { name: user.name, vote: "yes", at: now } },
        status: "open",
      };
      await r.hset("rules", { [p.id]: p });
      return Response.json({ ok: true, proposal: p });
    }

    if (body.action === "vote") {
      const v = body.vote === "yes" ? "yes" : body.vote === "no" ? "no" : null;
      if (!v) return err("Vote yes or no");
      const raw = await r.hget("rules", String(body.id));
      if (!raw) return err("That proposal doesn't exist");
      const p = parse<Proposal>(raw);
      finalize(p, needed);
      if (p.status !== "open") {
        await r.hset("rules", { [p.id]: p });
        return err("Voting on this proposal is closed");
      }
      p.votes[s] = { name: user.name, vote: v, at: Date.now() };
      finalize(p, needed);
      await r.hset("rules", { [p.id]: p });
      return Response.json({ ok: true, proposal: p });
    }

    return err("Unknown action");
  } catch {
    return err("Rules unavailable", 500);
  }
}