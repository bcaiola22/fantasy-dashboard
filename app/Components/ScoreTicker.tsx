"use client";

import { useEffect, useState } from "react";

const BASE = [
  "Welcome to PJP BOYS Fantasy Football!",
  "🏆 The 2026 playoffs are here!  Good luck to Criag and Sean",
  "🎰 Gamblers Anonymous is open · place your bets!",
  "⚖️ Got a rule idea? Propose it on the Rules page",
  "Eric is unfortunately the league's loser this year... stay tuned to hear the punishment idea!",
];

type Side = { team: string; points: number } | null;
type Game = { home: Side; away: Side; bye: boolean; status: string };

export default function ScoreTicker() {
  const [live, setLive] = useState<string[]>([]);

  useEffect(() => {
    const load = async () => {
      const extra: string[] = [];
      try {
        const d = await (await fetch("/api/playoffs", { cache: "no-store" })).json();
        const games: Game[] = (d.rounds ?? []).flatMap((r: { games: Game[] }) => r.games);
        for (const g of games) {
          if (g.bye || !g.home || !g.away || g.status === "upcoming") continue;
          if (g.status === "live") {
            extra.push(`🔴 LIVE: ${g.home.team} ${g.home.points.toFixed(1)} – ${g.away.team} ${g.away.points.toFixed(1)}`);
          }
        }
      } catch {}
      try {
        const b = await (await fetch("/api/bets", { cache: "no-store" })).json();
        const top = b.leaderboard?.[0];
        if (top) extra.push(`💰 Sportsbook leader: ${top.name} · ${top.balance.toLocaleString()} PJP Bucks`);
      } catch {}
      setLive(extra);
    };
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, []);

  const items = [BASE[0], ...live, ...BASE.slice(1)];
  const chars = items.join("").length;

  return (
    <div className="pjp-ticker" aria-label="League ticker">
      <div className="pjp-ticker-track" style={{ animationDuration: `${Math.max(25, chars * 0.22)}s` }}>
        {[...items, ...items].map((t, i) => (
          <span key={i} className="pjp-ticker-item">
            {t}
            <span className="pjp-ticker-sep">★</span>
          </span>
        ))}
      </div>
    </div>
  );
}