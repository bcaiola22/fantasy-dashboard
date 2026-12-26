// Shared odds math used by the sportsbook

export function toOdds(p: number) {
  const x = Math.min(0.99, Math.max(0.01, p));
  if (x >= 0.5) return `-${Math.round((100 * x) / (1 - x))}`;
  return `+${Math.round((100 * (1 - x)) / x)}`;
}

export function normCdf(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

export function invCdf(p: number) {
  let lo = -5, hi = 5;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (normCdf(mid) < p) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// "+150" → 2.5, "-120" → 1.833
export function decimalOdds(american: string) {
  const o = Number(american);
  return o < 0 ? 1 + 100 / Math.abs(o) : 1 + o / 100;
}

export function fmtLine(l: number) {
  return l === 0 ? "PK" : l > 0 ? `+${l.toFixed(1)}` : l.toFixed(1);
}

export type Side = {
  teamId: number;
  team: string;
  manager: string;
  seed: number | null;
  points: number;
  projected: number | null;
  winProbability: number | null;
};

export type PGame = {
  id: number;
  home: Side | null;
  away: Side | null;
  bye: boolean;
  status: "final" | "live" | "upcoming";
  winnerId: number | null;
};

export type MarketSide = {
  team: string;
  manager: string;
  points: number;
  ml: string | null;
  spread: number | null;
  spreadOdds: string | null;
};

export type Market = {
  gameId: number;
  status: string;
  home: MarketSide;
  away: MarketSide;
  total: { line: number; over: string; under: string } | null;
};

export function buildMarket(g: PGame): Market | null {
  if (g.bye || !g.home || !g.away) return null;
  const h = g.home;
  const a = g.away;
  const homeP =
    h.winProbability ?? (a.winProbability != null ? 1 - a.winProbability : null);
  const vig = (p: number) => toOdds(Math.min(0.97, p + 0.0238));

  let hs: number | null = null;
  let hso: string | null = null;
  let aso: string | null = null;
  let total: Market["total"] = null;

  if (h.projected != null && a.projected != null) {
    const edge = h.projected - a.projected;
    let sigma = 25;
    if (homeP != null && Math.abs(edge) > 0.5 && homeP > 0.01 && homeP < 0.99) {
      const z = invCdf(homeP);
      if (Math.abs(z) > 0.02 && Math.sign(z) === Math.sign(edge)) {
        sigma = Math.min(60, Math.max(10, edge / z));
      }
    }
    let line = Math.round(-edge * 2) / 2;
    if (Number.isInteger(line) && line !== 0) line += line > 0 ? 0.5 : -0.5;
    hs = line;
    const cover = normCdf((edge + line) / sigma);
    hso = vig(cover);
    aso = vig(1 - cover);

    const t = h.projected + a.projected;
    let tl = Math.round(t * 2) / 2;
    if (Number.isInteger(tl)) tl += t >= tl ? 0.5 : -0.5;
    const overP = 1 - normCdf((tl - t) / sigma);
    total = { line: tl, over: vig(overP), under: vig(1 - overP) };
  }

  return {
    gameId: g.id,
    status: g.status,
    home: {
      team: h.team, manager: h.manager, points: h.points,
      ml: homeP != null ? toOdds(homeP) : null,
      spread: hs, spreadOdds: hso,
    },
    away: {
      team: a.team, manager: a.manager, points: a.points,
      ml: homeP != null ? toOdds(1 - homeP) : null,
      spread: hs === null ? null : -hs, spreadOdds: aso,
    },
    total,
  };
}