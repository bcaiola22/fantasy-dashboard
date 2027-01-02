"use client";

import { useEffect, useMemo, useState } from "react";
import NavBar from "../Components/NavBar";

type Team = {
  teamId: number;
  seed: number | null;
  pScores: (number | null)[];
  pNoTrade: (number | null)[];
  best?: (number | null)[];
  bestNoTrade?: (number | null)[];
  pBest?: (number | null)[];
  pBestNoTrade?: (number | null)[];
  team: string;
  manager: string;
  scores: (number | null)[];
  noTrade: (number | null)[];
  opps: (number | null)[];
};
type Data = { year: number; weeks: number[]; rounds: number; playoffTeams: number; playoffAvail: boolean[]; tradesOk: boolean; tradeCount: number; teams: Team[]; error?: string };
type Rec = { w: number; l: number; t: number };
type Game = { a: Team | null; b: Team | null; sa: number | null; sb: number | null; seedA: number; seedB: number; winner: Team | null };

// Standard bracket order, e.g. 8 -> [1,8,4,5,2,7,3,6]. Seeds past the playoff count are byes.
function bracketOrder(size: number) {
  let order = [1];
  while (order.length < size) {
    const n = order.length * 2;
    order = order.flatMap((s) => [s, n + 1 - s]);
  }
  return order;
}

function runBracket(seeded: Team[], count: number, rounds: number, avail: boolean[], nt: boolean) {
  const size = 2 ** rounds;
  const seedOf = new Map(seeded.map((t, i) => [t.teamId, i + 1]));
  let slots: (Team | null)[] = bracketOrder(size).map((s) => (s <= count ? seeded[s - 1] ?? null : null));
  const games: Game[][] = [];
  let finished = true;
  for (let r = 0; r < rounds; r++) {
    const round: Game[] = [];
    const next: (Team | null)[] = [];
    for (let i = 0; i < slots.length; i += 2) {
      const a = slots[i];
      const b = slots[i + 1];
      const pick = (t: Team | null) => (t ? (nt ? t.pNoTrade[r] : t.pScores[r]) : null);
      const sa = pick(a);
      const sb = pick(b);
      let winner: Team | null = null;
      if (a && !b) winner = a; // bye
      else if (b && !a) winner = b;
      else if (a && b && avail[r]) {
        if (sa == null && sb == null) winner = null;
        else if (sb == null || (sa != null && sa >= sb)) winner = a;
        else winner = b;
      }
      if (a && b && !winner) finished = false;
      if (a && b) round.push({ a, b, sa, sb, seedA: seedOf.get(a.teamId) ?? 0, seedB: seedOf.get(b.teamId) ?? 0, winner });
      next.push(winner);
    }
    games.push(round);
    slots = next;
  }
  return { games, champion: finished ? slots[0] : null };
}

const YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019];
const initials = (s: string) => s.split(" ").map((x) => x[0]).join("").slice(0, 3).toUpperCase();
const fmt = (r: Rec) => `${r.w}-${r.l}${r.t ? `-${r.t}` : ""}`;
const pct = (r: Rec) => (r.w + r.l + r.t ? (r.w + r.t / 2) / (r.w + r.l + r.t) : 0);

function add(r: Rec, a: number, b: number) {
  if (a > b) r.w++;
  else if (a < b) r.l++;
  else r.t++;
}

export default function WhatIfPage() {
  const [year, setYear] = useState(2025);
    const [raw, setData] = useState<Data | null>(null);
  const [perfect, setPerfect] = useState(false);
  // Perfect Lineups mode: swap every score for the best-possible-lineup score
  const data = useMemo(() => {
    if (!raw || raw.error || !raw.teams || !perfect) return raw;
    return {
      ...raw,
      teams: raw.teams.map((t) => ({
        ...t,
        scores: t.best ?? t.scores,
        noTrade: t.bestNoTrade ?? t.noTrade,
        pScores: t.pBest ?? t.pScores,
        pNoTrade: t.pBestNoTrade ?? t.pNoTrade,
      })),
    };
  }, [raw, perfect]);
  const [loading, setLoading] = useState(true);
  const [noTrades, setNoTrades] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  const [assign, setAssign] = useState<Record<number, number>>({});
  const [odds, setOdds] = useState<{ runs: number; rows: { t: Team; titles: number; finals: number; playoffs: number }[] } | null>(null);
  const [running, setRunning] = useState(false);
    useEffect(() => setOdds(null), [year, noTrades, perfect]);

  const iq = useMemo(() => {
    if (!raw || raw.error || !raw.teams) return [];
    const sum = (a?: (number | null)[]) => (a ?? []).reduce<number>((s, x) => s + (x ?? 0), 0);
    return raw.teams
      .map((t) => {
        const real = sum(noTrades ? t.noTrade : t.scores);
        const best = sum(noTrades ? t.bestNoTrade : t.best);
        return { t, real, best, left: best - real, eff: best ? real / best : 0 };
      })
      .sort((a, b) => b.eff - a.eff);
  }, [raw, noTrades]);
  useEffect(() => {
    setLoading(true);
      setFocus(null);
    setAssign({});
    fetch(`/api/whatif?year=${year}`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ error: "x" } as Data))
      .finally(() => setLoading(false));
  }, [year]);

  const calc = useMemo(() => {
    if (!data || data.error || !data.teams) return null;
    const teams = data.teams;
    const byId = new Map(teams.map((t) => [t.teamId, t]));
    const score = (t: Team, w: number, nt: boolean) => (nt ? t.noTrade[w] : t.scores[w]);
    const W = data.weeks.length;

    const recordFor = (me: Team, sched: Team, nt: boolean): Rec => {
      const r = { w: 0, l: 0, t: 0 };
      for (let w = 0; w < W; w++) {
        let oppId = sched.opps[w];
        if (oppId == null) continue;
        if (oppId === me.teamId) oppId = sched.teamId; // I'd be playing the schedule's owner that week
        const opp = byId.get(oppId);
        const a = score(me, w, nt);
        const b = opp ? score(opp, w, nt) : null;
        if (a == null || b == null) continue;
        add(r, a, b);
      }
      return r;
    };

    const rows = teams.map((t) => {
      const actual = recordFor(t, t, noTrades);
      const real = recordFor(t, t, false);
      const untraded = recordFor(t, t, true);
      const allPlay = { w: 0, l: 0, t: 0 };
      let pts = 0;
      for (let w = 0; w < W; w++) {
        const a = score(t, w, noTrades);
        if (a == null) continue;
        pts += a;
        for (const o of teams) {
          if (o.teamId === t.teamId) continue;
          const b = score(o, w, noTrades);
          if (b != null) add(allPlay, a, b);
        }
      }
      const games = actual.w + actual.l + actual.t;
      const luck = actual.w + actual.t / 2 - pct(allPlay) * games;
      const tradeEffect = real.w + real.t / 2 - (untraded.w + untraded.t / 2);
      const swaps = teams.map((s) => recordFor(t, s, noTrades));
      return { t, actual, allPlay, pts, luck, tradeEffect, swaps };
    });

    rows.sort((a, b) => pct(b.allPlay) - pct(a.allPlay) || b.pts - a.pts);
    // Put schedule columns in the same order as the rows, so the gold line is a true diagonal
    const order = rows.map((r) => teams.indexOf(r.t));
    for (const r of rows) r.swaps = order.map((i) => r.swaps[i]);
    const cols = rows.map((r) => r.t);

    // PLAYOFFS
    const count = Math.min(data.playoffTeams || 6, teams.length);
    const rounds = data.rounds || 3;
    const avail = data.playoffAvail ?? [];
    const standingSeeds =
      !noTrades && teams.every((t) => t.seed)
        ? [...teams].sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99))
        : [...rows].sort((a, b) => pct(b.actual) - pct(a.actual) || b.pts - a.pts).map((r) => r.t);
    const allPlaySeeds = rows.map((r) => r.t);
    const real = runBracket(standingSeeds, count, rounds, avail, noTrades);
    const truth = runBracket(allPlaySeeds, count, rounds, avail, noTrades);

    return { rows, teams: cols, count, rounds, real, truth };
  }, [data, noTrades]);

  const podium = calc?.rows.slice(0, 3) ?? [];
  const focusRow = calc?.rows.find((r) => r.t.teamId === focus) ?? null;

  // SCHEDULE SHUFFLER: team -> whose schedule it plays
  const pickSchedule = (teamId: number, slotId: number) => {
    setAssign((prev) => {
      const next: Record<number, number> = {};
      for (const t of data?.teams ?? []) next[t.teamId] = prev[t.teamId] ?? t.teamId;
      const holder = Object.keys(next).map(Number).find((id) => next[id] === slotId);
      const mine = next[teamId];
      next[teamId] = slotId;
      if (holder != null && holder !== teamId) next[holder] = mine; // swap, never share
      return next;
    });
  };

  const shuffle = () => {
    if (!data?.teams) return;
    const ids = data.teams.map((t) => t.teamId);
    const s = [...ids];
    for (let i = s.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [s[i], s[j]] = [s[j], s[i]];
    }
    setAssign(Object.fromEntries(ids.map((id, i) => [id, s[i]])) as Record<number, number>);
  };

  const sim = useMemo(() => {
    if (!data || data.error || !data.teams || !calc) return null;
    const teams = data.teams;
    const byId = new Map(teams.map((t) => [t.teamId, t]));
    const slotOf = (id: number) => assign[id] ?? id;
    const owner = new Map(teams.map((t) => [slotOf(t.teamId), t]));
    const sc = (t: Team, w: number) => (noTrades ? t.noTrade[w] : t.scores[w]);

    const rows = teams.map((t) => {
      const slot = byId.get(slotOf(t.teamId)) ?? t;
      const rec = { w: 0, l: 0, t: 0 };
      let pts = 0;
      for (let w = 0; w < data.weeks.length; w++) {
        const a = sc(t, w);
        if (a != null) pts += a;
        const oppSlot = slot.opps[w];
        const opp = oppSlot == null ? undefined : owner.get(oppSlot);
        const b = opp ? sc(opp, w) : null;
        if (a == null || b == null) continue;
        add(rec, a, b);
      }
      const realRow = calc.rows.find((x) => x.t.teamId === t.teamId);
      return { t, slot, rec, pts, real: realRow?.actual ?? rec };
    });

    rows.sort((a, b) => pct(b.rec) - pct(a.rec) || b.pts - a.pts);
    const bracket = runBracket(rows.map((r) => r.t), calc.count, calc.rounds, data.playoffAvail ?? [], noTrades);
    const changed = teams.filter((t) => slotOf(t.teamId) !== t.teamId).length;
    return { rows, bracket, changed, teams };
  }, [data, calc, assign, noTrades]);
  
  // CHAMPIONSHIP ODDS: replay the season with thousands of random schedule shuffles
  const runOdds = () => {
    if (!data || data.error || !data.teams || !calc) return;
    setRunning(true);
    setTimeout(() => {
      const teams = data.teams;
      const ids = teams.map((t) => t.teamId);
      const byId = new Map(teams.map((t) => [t.teamId, t]));
      const sc = (t: Team, w: number) => (noTrades ? t.noTrade[w] : t.scores[w]);
      const pts = new Map(teams.map((t) => [t.teamId, data.weeks.reduce((s, _, w) => s + (sc(t, w) ?? 0), 0)]));
      const tally = new Map(ids.map((id) => [id, { titles: 0, finals: 0, playoffs: 0 }]));
      const RUNS = 10000;

      for (let n = 0; n < RUNS; n++) {
        const s = [...ids];
        for (let i = s.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [s[i], s[j]] = [s[j], s[i]];
        }
        const slotOf = new Map(ids.map((id, i) => [id, s[i]]));
        const owner = new Map(ids.map((id, i) => [s[i], byId.get(id)!]));

        const recs = teams.map((t) => {
          const slot = byId.get(slotOf.get(t.teamId)!)!;
          const rec = { w: 0, l: 0, t: 0 };
          for (let w = 0; w < data.weeks.length; w++) {
            const o = slot.opps[w];
            const opp = o == null ? undefined : owner.get(o);
            const a = sc(t, w);
            const b = opp ? sc(opp, w) : null;
            if (a == null || b == null) continue;
            add(rec, a, b);
          }
          return { t, rec };
        });

        recs.sort((a, b) => pct(b.rec) - pct(a.rec) || pts.get(b.t.teamId)! - pts.get(a.t.teamId)!);
        recs.slice(0, calc.count).forEach((r) => tally.get(r.t.teamId)!.playoffs++);
        const br = runBracket(recs.map((r) => r.t), calc.count, calc.rounds, data.playoffAvail ?? [], noTrades);
        for (const g of br.games[br.games.length - 1] ?? []) {
          if (g.a) tally.get(g.a.teamId)!.finals++;
          if (g.b) tally.get(g.b.teamId)!.finals++;
        }
        if (br.champion) tally.get(br.champion.teamId)!.titles++;
      }

      setOdds({
        runs: RUNS,
        rows: teams
          .map((t) => ({ t, ...tally.get(t.teamId)! }))
          .sort((a, b) => b.titles - a.titles || b.finals - a.finals || b.playoffs - a.playoffs),
      });
      setRunning(false);
    }, 30);
  };
  return (
    <>
      <NavBar />
      <style>{`
        .wi { max-width: 1200px; margin: 0 auto; padding: 24px; }
        .wi-panel {
          background: radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0) 0 0 / 6px 6px,
            linear-gradient(180deg,#0b1220,#04070d);
          border: 1px solid rgba(250,204,21,0.3); border-radius: 14px;
          box-shadow: inset 0 0 30px rgba(0,0,0,0.6); padding: 22px; margin-top: 24px;
        }
        .wi-h2 { font-family: Oswald, sans-serif; font-size: 26px; text-transform: uppercase; letter-spacing: 1px; margin: 0; }
        .wi-sub { color: #94a3b8; margin: 4px 0 0; }
        .wi-year {
          background: #02050a; color: #94a3b8; border: 1px solid #334155; border-radius: 8px; padding: 6px 14px;
          font-family: "DotGothic16", monospace; font-size: 18px; cursor: pointer;
        }
        .wi-year.on { color: #facc15; border-color: #facc15; box-shadow: 0 0 12px rgba(250,204,21,0.4); text-shadow: 0 0 8px #facc15; }
        .wi-switch { display: inline-flex; border: 1px solid #334155; border-radius: 999px; overflow: hidden; }
        .wi-switch button {
          background: transparent; color: #94a3b8; border: none; padding: 8px 16px; cursor: pointer;
          font-family: Oswald, sans-serif; letter-spacing: 1px; text-transform: uppercase;
        }
        .wi-switch button.on { background: #facc15; color: #0b1220; font-weight: 700; }
        .wi-podium { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-top: 16px; }
        .wi-pod { background: #02050a; border: 1px solid #334155; border-radius: 12px; padding: 16px; text-align: center; }
        .wi-pod.first { border-color: #facc15; box-shadow: 0 0 20px rgba(250,204,21,0.3); }
        .wi-led { font-family: "DotGothic16", monospace; font-size: 30px; color: #facc15; text-shadow: 0 0 10px #facc15; }
        .wi-name { font-family: Oswald, sans-serif; font-size: 20px; text-transform: uppercase; }
        .wi-lbl { font-family: Oswald, sans-serif; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #64748b; }
        .wi-table { width: 100%; border-collapse: separate; border-spacing: 0; margin-top: 14px; }
        .wi-table th {
          color: #facc15 !important; font-family: Oswald, sans-serif; font-size: 13px; letter-spacing: 2px;
          text-transform: uppercase; text-align: left; padding: 10px; border-bottom: 1px solid rgba(250,204,21,0.4);
          background: rgba(250,204,21,0.05);
        }
        .wi-table td { padding: 10px; border-bottom: 1px solid #1e293b; }
        .wi-table tbody tr:nth-child(even) td { background: rgba(255,255,255,0.02); }
        .wi-table tbody tr:hover td { background: rgba(250,204,21,0.06); }
        .wi-scroll { overflow-x: auto; }
        .wi-grid th, .wi-grid td { text-align: center !important; padding: 8px 6px; font-family: "DotGothic16", monospace; }
        .wi-grid td:first-child, .wi-grid th:first-child { text-align: left !important; font-family: Rajdhani, sans-serif; white-space: nowrap; }
        .wi-cell { border-radius: 6px; padding: 4px 2px; }
        .wi-row-on td { background: rgba(250,204,21,0.1) !important; }
        .wi-brackets { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 16px; margin-top: 16px; }
        .wi-bracket { background: #02050a; border: 1px solid #334155; border-radius: 12px; padding: 16px; }
        .wi-champ { border: 1px solid #facc15; border-radius: 10px; padding: 12px; text-align: center; box-shadow: 0 0 18px rgba(250,204,21,0.25); }
        .wi-champ.tbd { border-color: #475569; box-shadow: none; }
        .wi-game { border: 1px solid #1e293b; border-radius: 8px; margin-top: 6px; overflow: hidden; }
        .wi-side { display: flex; justify-content: space-between; padding: 6px 10px; }
        .wi-side + .wi-side { border-top: 1px solid #1e293b; }
        .wi-side.won { background: rgba(34,197,94,0.12); font-weight: 700; }
        .wi-side.won .wi-score { color: #22c55e; }
        .wi-side.lost { color: #64748b; }
        .wi-seed { display: inline-block; min-width: 22px; color: #facc15; font-family: "DotGothic16", monospace; }
        .wi-score { font-family: "DotGothic16", monospace; }
                .wi-assign { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 10px; margin-top: 14px; }
        .wi-assign-row {
          display: flex; justify-content: space-between; align-items: center; gap: 8px;
          background: #02050a; border: 1px solid #1e293b; border-radius: 10px; padding: 8px 10px;
        }
        .wi-assign-row.moved { border-color: #facc15; box-shadow: 0 0 10px rgba(250,204,21,0.2); }
        .wi-assign-row .wi-pick { max-width: 190px; font-size: 13px; }
        .wi-vs { display: grid; grid-template-columns: 1fr auto 1fr; gap: 14px; margin-top: 18px; align-items: stretch; }
        @media (max-width: 700px) { .wi-vs { grid-template-columns: 1fr; } }
                .wi-bar { height: 10px; background: #1e293b; border-radius: 5px; overflow: hidden; min-width: 120px; }
        .wi-bar div { height: 100%; background: linear-gradient(90deg,#ca8a04,#facc15); box-shadow: 0 0 8px #facc15; }
        .wi-run {
          background: linear-gradient(180deg,#facc15,#ca8a04); color: #0b1220; border: none; border-radius: 8px;
          padding: 10px 20px; cursor: pointer; font-family: Oswald, sans-serif; font-weight: 700;
          letter-spacing: 1px; text-transform: uppercase; box-shadow: 0 0 14px rgba(250,204,21,0.35);
        }
        .wi-run:disabled { opacity: 0.5; cursor: wait; }
        .wi-pick {
          background: #02050a; color: white; border: 1px solid #475569; border-radius: 8px; padding: 8px 12px; font-size: 15px;
        }
      `}</style>

      <main className="wi">
        <h1 style={{ fontSize: 36, fontWeight: 700, margin: 0 }}>🔮 What If?</h1>
        <p className="wi-sub">
          Take luck out of the equation. Who really had the best team, and how would everyone have done with someone
          else&apos;s schedule?
        </p>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
          {YEARS.map((y) => (
            <button key={y} className={`wi-year${year === y ? " on" : ""}`} onClick={() => setYear(y)}>
              {y}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 16 }}>
          <div className="wi-switch">
            <button className={!noTrades ? "on" : ""} onClick={() => setNoTrades(false)}>With Trades</button>
                        <button className={noTrades ? "on" : ""} onClick={() => setNoTrades(true)}>Without Trades</button>
          </div>
          <div className="wi-switch">
            <button className={!perfect ? "on" : ""} onClick={() => setPerfect(false)}>Real Lineups</button>
            <button className={perfect ? "on" : ""} onClick={() => setPerfect(true)}>🧠 Perfect Lineups</button>
          </div>
          {data && !data.error && (
            <span style={{ color: "#94a3b8", fontSize: 14 }}>
              {data.weeks.length} regular-season weeks · {data.tradeCount} trade{data.tradeCount === 1 ? "" : "s"}
              {!data.tradesOk && " (couldn't load trades)"}
            </span>
          )}
        </div>
        {year === 2026 && <p style={{ color: "#eab308" }}>⚠️ Only finished weeks are counted.</p>}

        {loading ? (
          <div className="wi-panel">Running the simulations for {year}... (this can take 15–30 seconds)</div>
        ) : !calc ? (
          <div className="wi-panel">Couldn&apos;t load {year}.</div>
        ) : (
          <>
            {/* TRUE CHAMPION */}
            <div className="wi-panel">
              <h2 className="wi-h2">👑 The True Regular Season</h2>
              <p className="wi-sub">
                Every team plays every other team, every week. No lucky matchups, no bad breaks.
              </p>
              <div className="wi-podium">
                {podium.map((r, i) => (
                  <div key={r.t.teamId} className={`wi-pod${i === 0 ? " first" : ""}`}>
                    <div style={{ fontSize: 32 }}>{["🥇", "🥈", "🥉"][i]}</div>
                    <div className="wi-name">{r.t.manager}</div>
                    <div style={{ color: "#94a3b8", fontSize: 13 }}>{r.t.team}</div>
                    <div className="wi-led" style={{ marginTop: 8 }}>{fmt(r.allPlay)}</div>
                    <div className="wi-lbl">All-Play · {(pct(r.allPlay) * 100).toFixed(1)}%</div>
                  </div>
                ))}
              </div>

              <div className="wi-scroll">
                <table className="wi-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Manager</th>
                      <th>Record</th>
                      <th>All-Play</th>
                      <th>Win %</th>
                      <th>Points</th>
                      <th>Luck</th>
                      <th>Trade Effect</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.rows.map((r, i) => (
                      <tr key={r.t.teamId}>
                        <td>{i + 1}</td>
                        <td style={{ fontWeight: 700 }}>
                          {r.t.manager}
                          <div style={{ color: "#64748b", fontSize: 12, fontWeight: 400 }}>{r.t.team}</div>
                        </td>
                        <td>{fmt(r.actual)}</td>
                        <td style={{ color: "#facc15", fontWeight: 700 }}>{fmt(r.allPlay)}</td>
                        <td>{(pct(r.allPlay) * 100).toFixed(1)}%</td>
                        <td>{r.pts.toFixed(1)}</td>
                        <td style={{ color: r.luck >= 0 ? "#22c55e" : "#ef4444", fontWeight: 700 }}>
                          {r.luck >= 0 ? "+" : ""}{r.luck.toFixed(1)} {r.luck >= 1.5 ? "🍀" : r.luck <= -1.5 ? "😭" : ""}
                        </td>
                        <td style={{ color: r.tradeEffect > 0 ? "#22c55e" : r.tradeEffect < 0 ? "#ef4444" : "#64748b" }}>
                          {r.tradeEffect > 0 ? "+" : ""}{r.tradeEffect} W
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ color: "#64748b", fontSize: 13, marginTop: 10 }}>
                <b>Luck</b> = actual wins minus the wins a team &quot;should&quot; have had based on its all-play win %.
                <b> Trade Effect</b> = how many more (or fewer) wins a team got because of its trades.
              </p>
            </div>
            {/* LINEUP IQ */}
            <div className="wi-panel">
              <h2 className="wi-h2">🧠 Lineup IQ</h2>
              <p className="wi-sub">
                How close each manager came to starting their best possible lineup every week (regular season
                {noTrades ? ", no-trade rosters" : ""}).
                {perfect && <b style={{ color: "#facc15" }}> Perfect Lineups is ON: everything on this page uses the best lineups.</b>}
              </p>
              <div className="wi-scroll">
                <table className="wi-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Manager</th>
                      <th>Scored</th>
                      <th>Perfect</th>
                      <th>Left on Bench</th>
                      <th>Efficiency</th>
                    </tr>
                  </thead>
                  <tbody>
                    {iq.map((r, i) => (
                      <tr key={r.t.teamId}>
                        <td>{i + 1}</td>
                        <td style={{ fontWeight: 700 }}>
                          {r.t.manager} {i === 0 ? "🧠" : i === iq.length - 1 ? "🤡" : ""}
                        </td>
                        <td>{r.real.toFixed(1)}</td>
                        <td style={{ color: "#facc15" }}>{r.best.toFixed(1)}</td>
                        <td style={{ color: "#ef4444", fontWeight: 700 }}>-{r.left.toFixed(1)}</td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <div className="wi-bar" style={{ flex: 1 }}>
                              <div style={{ width: `${r.eff * 100}%` }} />
                            </div>
                            <b style={{ minWidth: 52, textAlign: "right" }}>{(r.eff * 100).toFixed(1)}%</b>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            {/* PLAYOFFS */}
            <div className="wi-panel">
              <h2 className="wi-h2">🏆 The Playoffs, Replayed</h2>
              <p className="wi-sub">
                Top {calc.count} make it. Each bracket uses the real playoff-week scores, so only the seeding changes.
              </p>
              <div className="wi-brackets">
                {[
                  { title: "📋 Real Standings Bracket", note: noTrades ? "Seeded by the no-trade records" : "Seeded like it really happened", b: calc.real },
                  { title: "👑 True Champion Bracket", note: "Seeded by all-play record", b: calc.truth },
                ].map((x) => (
                  <div key={x.title} className="wi-bracket">
                    <div className="wi-name" style={{ fontSize: 18 }}>{x.title}</div>
                    <div className="wi-lbl" style={{ marginBottom: 10 }}>{x.note}</div>
                    <div className={`wi-champ${x.b.champion ? "" : " tbd"}`}>
                      <div className="wi-lbl">Champion</div>
                      <div className="wi-led" style={{ fontSize: 24 }}>
                        {x.b.champion ? `🏆 ${x.b.champion.manager}` : "TO BE DECIDED"}
                      </div>
                    </div>
                    {x.b.games.map((round, r) => (
                      <div key={r} style={{ marginTop: 12 }}>
                        <div className="wi-lbl" style={{ color: "#facc15" }}>
                          {r === calc.rounds - 1 ? "Championship" : r === calc.rounds - 2 ? "Semifinals" : `Round ${r + 1}`}
                        </div>
                        {round.map((g, i) => (
                          <div key={i} className="wi-game">
                            {[
                              { t: g.a, s: g.sa, seed: g.seedA },
                              { t: g.b, s: g.sb, seed: g.seedB },
                            ].map((side, k) => {
                              const won = g.winner && side.t && g.winner.teamId === side.t.teamId;
                              return (
                                <div key={k} className={`wi-side${won ? " won" : g.winner ? " lost" : ""}`}>
                                  <span><b className="wi-seed">{side.seed}</b> {side.t?.manager}</span>
                                  <span className="wi-score">{side.s == null ? "–" : side.s.toFixed(1)}</span>
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              <p style={{ color: "#64748b", fontSize: 13, marginTop: 10 }}>
                Teams that really missed the playoffs use their consolation-game score that week. &quot;–&quot; means ESPN has
                no score for that team that week, so they lose. Top seeds get byes when the bracket isn&apos;t full.
              </p>
            </div>

            {/* SCHEDULE SWAP */}
            <div className="wi-panel">
              <h2 className="wi-h2">🔄 Schedule Swap</h2>
              <p className="wi-sub">
                Each row is a team. Each column is whose schedule they play. The gold diagonal is what really happened.
              </p>

              <div style={{ marginTop: 12 }}>
                <select
                  className="wi-pick"
                  value={focus ?? ""}
                  onChange={(e) => setFocus(e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">🔍 Spotlight a team...</option>
                  {calc.rows.map((r) => (
                    <option key={r.t.teamId} value={r.t.teamId}>{r.t.manager}</option>
                  ))}
                </select>
              </div>

              {focusRow && (() => {
                const opts = focusRow.swaps
                  .map((s, j) => ({ s, who: calc.teams[j] }))
                  .filter((x) => x.who.teamId !== focusRow.t.teamId);
                const best = [...opts].sort((a, b) => pct(b.s) - pct(a.s))[0];
                const worst = [...opts].sort((a, b) => pct(a.s) - pct(b.s))[0];
                return (
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
                    <div className="wi-pod" style={{ flex: 1, borderColor: "#22c55e" }}>
                      <div className="wi-lbl">Best schedule to have</div>
                      <div className="wi-led" style={{ color: "#22c55e", textShadow: "0 0 10px #22c55e" }}>{fmt(best.s)}</div>
                      <div>with {best.who.manager}&apos;s schedule</div>
                    </div>
                    <div className="wi-pod" style={{ flex: 1 }}>
                      <div className="wi-lbl">What really happened</div>
                      <div className="wi-led">{fmt(focusRow.actual)}</div>
                      <div>their own schedule</div>
                    </div>
                    <div className="wi-pod" style={{ flex: 1, borderColor: "#ef4444" }}>
                      <div className="wi-lbl">Worst schedule to have</div>
                      <div className="wi-led" style={{ color: "#ef4444", textShadow: "0 0 10px #ef4444" }}>{fmt(worst.s)}</div>
                      <div>with {worst.who.manager}&apos;s schedule</div>
                    </div>
                  </div>
                );
              })()}

              <div className="wi-scroll">
                <table className="wi-table wi-grid">
                  <thead>
                    <tr>
                      <th>Team ↓ / Schedule →</th>
                      {calc.teams.map((s) => (
                        <th key={s.teamId} title={s.manager}>{initials(s.manager)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {calc.rows.map((r) => (
                      <tr key={r.t.teamId} className={focus === r.t.teamId ? "wi-row-on" : ""}>
                        <td style={{ fontWeight: 700 }}>{r.t.manager}</td>
                        {r.swaps.map((s, j) => {
                          const own = calc.teams[j].teamId === r.t.teamId;
                          const diff = s.w - r.actual.w;
                          const bg = own
                            ? "rgba(250,204,21,0.25)"
                            : diff > 0
                            ? `rgba(34,197,94,${Math.min(0.15 + diff * 0.12, 0.6)})`
                            : diff < 0
                            ? `rgba(239,68,68,${Math.min(0.15 - diff * 0.12, 0.6)})`
                            : "transparent";
                          return (
                            <td key={j}>
                              <div className="wi-cell" style={{ background: bg, color: own ? "#facc15" : "white" }}>
                                {fmt(s)}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ color: "#64748b", fontSize: 13, marginTop: 10 }}>
                Green = more wins than they really got, red = fewer. If a team would face itself, it plays that
                schedule&apos;s owner instead. Hover a column header to see the name.
              </p>
            </div>
            {/* SCHEDULE SHUFFLER */}
            {sim && (
              <div className="wi-panel">
                <h2 className="wi-h2">🎛️ Schedule Shuffler</h2>
                <p className="wi-sub">
                  Give any team any schedule. Picking a schedule someone already has swaps the two teams. The whole
                  season and playoffs replay instantly.
                </p>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
                  <button className="wi-year" onClick={shuffle}>🎲 Shuffle All</button>
                  <button className="wi-year" onClick={() => setAssign({})}>↺ Reset</button>
                  <span style={{ color: "#94a3b8" }}>
                    {sim.changed} team{sim.changed === 1 ? "" : "s"} on a new schedule
                  </span>
                </div>

                <div className="wi-assign">
                  {calc.rows.map(({ t }) => {
                    const mine = assign[t.teamId] ?? t.teamId;
                    return (
                      <label key={t.teamId} className={`wi-assign-row${mine !== t.teamId ? " moved" : ""}`}>
                        <span style={{ fontWeight: 700 }}>{t.manager}</span>
                        <select className="wi-pick" value={mine} onChange={(e) => pickSchedule(t.teamId, Number(e.target.value))}>
                          {calc.teams.map((s) => {
                            const holder = sim.teams.find((x) => (assign[x.teamId] ?? x.teamId) === s.teamId);
                            return (
                              <option key={s.teamId} value={s.teamId}>
                                {s.teamId === t.teamId ? "Own schedule" : `${s.manager}'s schedule`}
                                {holder && holder.teamId !== t.teamId ? ` (swap w/ ${holder.manager})` : ""}
                              </option>
                            );
                          })}
                        </select>
                      </label>
                    );
                  })}
                </div>

                <div className="wi-vs">
                  <div className="wi-pod">
                    <div className="wi-lbl">📋 Real Standings Champion</div>
                    <div className="wi-led" style={{ fontSize: 24, marginTop: 6 }}>
                      {calc.real.champion ? `🏆 ${calc.real.champion.manager}` : "TO BE DECIDED"}
                    </div>
                  </div>
                  <div className="wi-led" style={{ alignSelf: "center", textAlign: "center", fontSize: 28 }}>VS</div>
                  <div className="wi-pod first">
                    <div className="wi-lbl">🎛️ Shuffled Champion</div>
                    <div className="wi-led" style={{ fontSize: 24, marginTop: 6 }}>
                      {sim.bracket.champion ? `🏆 ${sim.bracket.champion.manager}` : "TO BE DECIDED"}
                    </div>
                    {sim.bracket.champion && calc.real.champion && (
                      <div className="wi-lbl" style={{ marginTop: 6, color: sim.bracket.champion.teamId === calc.real.champion.teamId ? "#94a3b8" : "#22c55e" }}>
                        {sim.bracket.champion.teamId === calc.real.champion.teamId ? "Same champ" : "🚨 New champ!"}
                      </div>
                    )}
                  </div>
                </div>

                <div className="wi-scroll">
                  <table className="wi-table">
                    <thead>
                      <tr>
                        <th>Seed</th>
                        <th>Manager</th>
                        <th>Schedule</th>
                        <th>New Record</th>
                        <th>Real Record</th>
                        <th>Change</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sim.rows.map((r, i) => {
                        const diff = r.rec.w - r.real.w;
                        const inPlayoffs = i < calc.count;
                        return (
                          <tr key={r.t.teamId}>
                            <td style={{ color: inPlayoffs ? "#facc15" : "#64748b", fontWeight: 700 }}>
                              {i + 1}{inPlayoffs ? " 🎟️" : ""}
                            </td>
                            <td style={{ fontWeight: 700 }}>{r.t.manager}</td>
                            <td style={{ color: r.slot.teamId === r.t.teamId ? "#64748b" : "#facc15" }}>
                              {r.slot.teamId === r.t.teamId ? "Own" : `${r.slot.manager}'s`}
                            </td>
                            <td style={{ fontWeight: 700 }}>{fmt(r.rec)}</td>
                            <td style={{ color: "#94a3b8" }}>{fmt(r.real)}</td>
                            <td style={{ color: diff > 0 ? "#22c55e" : diff < 0 ? "#ef4444" : "#64748b", fontWeight: 700 }}>
                              {diff > 0 ? "+" : ""}{diff} W
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="wi-bracket" style={{ marginTop: 16 }}>
                  <div className="wi-name" style={{ fontSize: 18 }}>🏆 Shuffled Playoff Bracket</div>
                  {sim.bracket.games.map((round, r) => (
                    <div key={r} style={{ marginTop: 12 }}>
                      <div className="wi-lbl" style={{ color: "#facc15" }}>
                        {r === calc.rounds - 1 ? "Championship" : r === calc.rounds - 2 ? "Semifinals" : `Round ${r + 1}`}
                      </div>
                      {round.map((g, i) => (
                        <div key={i} className="wi-game">
                          {[
                            { t: g.a, s: g.sa, seed: g.seedA },
                            { t: g.b, s: g.sb, seed: g.seedB },
                          ].map((side, k) => {
                            const won = g.winner && side.t && g.winner.teamId === side.t.teamId;
                            return (
                              <div key={k} className={`wi-side${won ? " won" : g.winner ? " lost" : ""}`}>
                                <span><b className="wi-seed">{side.seed}</b> {side.t?.manager}</span>
                                <span className="wi-score">{side.s == null ? "–" : side.s.toFixed(1)}</span>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <p style={{ color: "#64748b", fontSize: 13, marginTop: 10 }}>
                  Seeds are by record, then total points. Your weekly scores never change, only who you face.
                </p>
              </div>
            )}
                        {/* CHAMPIONSHIP ODDS */}
            <div className="wi-panel">
              <h2 className="wi-h2">🎰 Championship Odds</h2>
              <p className="wi-sub">
                Replay the season 10,000 times, each with a random shuffle of schedules. Same weekly scores, different
                opponents. How often does each team win it all?
              </p>
              <button className="wi-run" style={{ marginTop: 12 }} onClick={runOdds} disabled={running}>
                {running ? "Simulating..." : odds ? "🔁 Run Again" : "▶ Run 10,000 Seasons"}
              </button>

              {odds && (
                <div className="wi-scroll">
                  <table className="wi-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Manager</th>
                        <th>🏆 Titles</th>
                        <th>Title Odds</th>
                        <th>Made Final</th>
                        <th>Made Playoffs</th>
                      </tr>
                    </thead>
                    <tbody>
                      {odds.rows.map((r, i) => {
                        const p = (x: number) => (x / odds.runs) * 100;
                        const realChamp = calc.real.champion?.teamId === r.t.teamId;
                        return (
                          <tr key={r.t.teamId}>
                            <td>{i + 1}</td>
                            <td style={{ fontWeight: 700 }}>
                              {r.t.manager} {realChamp && <span title="Real champion">👑</span>}
                            </td>
                            <td className="wi-score" style={{ color: "#facc15" }}>{r.titles.toLocaleString()}</td>
                            <td>
                              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <div className="wi-bar" style={{ flex: 1 }}>
                                  <div style={{ width: `${p(r.titles)}%` }} />
                                </div>
                                <b style={{ minWidth: 52, textAlign: "right" }}>{p(r.titles).toFixed(1)}%</b>
                              </div>
                            </td>
                            <td>{p(r.finals).toFixed(1)}%</td>
                            <td>{p(r.playoffs).toFixed(1)}%</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p style={{ color: "#64748b", fontSize: 13, marginTop: 10 }}>
                    👑 = the real champion. A low title % for the real champ means they got a lucky schedule. A high % for
                    someone who didn&apos;t win means they got robbed. Results shift slightly each run.
                  </p>
                </div>
              )}
            </div>
            <p style={{ color: "#64748b", fontSize: 13, marginTop: 16 }}>
              <b>Without Trades</b> removes the points each team got from players it traded for, and gives back the points
              its traded-away players scored as starters for their new team. It assumes those players would have been
              started the same weeks.
            </p>
          </>
        )}
      </main>
    </>
  );
}