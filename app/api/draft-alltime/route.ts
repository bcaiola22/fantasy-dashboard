import { NextRequest } from "next/server";

type Pick = {
  overall: number;
  round: number;
  player: string;
  position: string;
  points: number;
  team: string;
  manager: string;
  posDraftRank: number | null;
  posFinishRank: number | null;
  posValue: number | null;
};

type Moment = {
  year: number;
  player: string;
  position: string;
  round: number;
  overall: number;
  posDraftRank: number | null;
  posFinishRank: number | null;
  posValue: number;
  points: number;
};

type ManagerCard = {
  manager: string;
  drafts: {
    year: number;
    team: string;
    points: number;
    rank: number;
    of: number;
    grade: string;
  }[];
  avgPct: number;
  grade: string;
  best: { year: number; grade: string; rank: number; of: number } | null;
  worst: { year: number; grade: string; rank: number; of: number } | null;
  bestSteal: Moment | null;
  worstBust: Moment | null;
};

const YEARS = [2019, 2020, 2021, 2022, 2023, 2024, 2025];

const clean = (s: string) => (s ?? "").replace(/\s+/g, " ").trim();
const key = (s: string) => clean(s).toLowerCase();

function gradeFromPct(p: number) {
  if (p <= 0.1) return "A+";
  if (p <= 0.25) return "A";
  if (p <= 0.4) return "B";
  if (p <= 0.6) return "C";
  if (p <= 0.8) return "D";
  return "F";
}

export async function GET(req: NextRequest) {
  const origin = new URL(req.url).origin;

  const results = await Promise.all(
    YEARS.map(async (year) => {
      try {
        const r = await fetch(`${origin}/api/draft-history?year=${year}`, {
          cache: "no-store",
        });
        if (!r.ok) return null;
        const data = await r.json();
        return { year, board: (data.board ?? []) as Pick[] };
      } catch {
        return null;
      }
    })
  );

  const cards = new Map<string, ManagerCard>();
  const yearsLoaded: number[] = [];

  for (const result of results) {
    if (!result || result.board.length === 0) continue;
    const { year, board } = result;
    yearsLoaded.push(year);

    // Total points per manager for this draft
    const totals = new Map<string, { manager: string; team: string; points: number }>();
    for (const p of board) {
      const k = key(p.manager);
      const t = totals.get(k) ?? { manager: clean(p.manager), team: clean(p.team), points: 0 };
      t.points += p.points ?? 0;
      totals.set(k, t);
    }

    const ranked = [...totals.entries()].sort((a, b) => b[1].points - a[1].points);
    const of = ranked.length;

    ranked.forEach(([k, t], i) => {
      const rank = i + 1;
      const pct = of > 1 ? (rank - 1) / (of - 1) : 0;
      const card =
        cards.get(k) ??
        ({
          manager: t.manager,
          drafts: [],
          avgPct: 0,
          grade: "",
          best: null,
          worst: null,
          bestSteal: null,
          worstBust: null,
        } as ManagerCard);

      card.manager = t.manager;
      card.drafts.push({
        year,
        team: t.team,
        points: Math.round(t.points * 10) / 10,
        rank,
        of,
        grade: gradeFromPct(pct),
      });
      cards.set(k, card);
    });

    // Career steals and busts
    for (const p of board) {
      if (p.posValue === null || p.posValue === undefined) continue;
      const card = cards.get(key(p.manager));
      if (!card) continue;

      const moment: Moment = {
        year,
        player: p.player,
        position: p.position,
        round: p.round,
        overall: p.overall,
        posDraftRank: p.posDraftRank,
        posFinishRank: p.posFinishRank,
        posValue: p.posValue,
        points: p.points,
      };

      const skillPos = p.position !== "K" && p.position !== "D/ST";

      if (skillPos && (!card.bestSteal || p.posValue > card.bestSteal.posValue)) {
        card.bestSteal = moment;
      }
      if (p.round <= 5 && (!card.worstBust || p.posValue < card.worstBust.posValue)) {
        card.worstBust = moment;
      }
    }
  }

  const managers = [...cards.values()].map((card) => {
    const pcts = card.drafts.map((d) => (d.of > 1 ? (d.rank - 1) / (d.of - 1) : 0));
    card.avgPct = pcts.reduce((a, b) => a + b, 0) / pcts.length;
    card.grade = gradeFromPct(card.avgPct);

    const byPct = [...card.drafts].sort(
      (a, b) => (a.rank - 1) / (a.of - 1) - (b.rank - 1) / (b.of - 1)
    );
    const b = byPct[0];
    const w = byPct[byPct.length - 1];
    card.best = b ? { year: b.year, grade: b.grade, rank: b.rank, of: b.of } : null;
    card.worst = w ? { year: w.year, grade: w.grade, rank: w.rank, of: w.of } : null;

    card.drafts.sort((a, b) => b.year - a.year);
    return card;
  });

  managers.sort((a, b) => {
    // Managers with 3+ drafts first, then by average
    const aFull = a.drafts.length >= 3 ? 0 : 1;
    const bFull = b.drafts.length >= 3 ? 0 : 1;
    if (aFull !== bFull) return aFull - bFull;
    return a.avgPct - b.avgPct;
  });

  return Response.json(
    { years: yearsLoaded.sort((a, b) => a - b), managers },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}