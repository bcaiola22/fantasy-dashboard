"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const LINKS = [
  { href: "/", label: "🏠 Home" },
  { href: "/Standings", label: "🏆 Standings" },
  { href: "/PowerRankings", label: "📈 Power Rankings" },
  { href: "/Teams", label: "👥 Teams" },
  { href: "/Compare", label: "⚔️ Compare" },
  { href: "/Records", label: "🏆 History" },
  { href: "/record-book", label: "📖 Record Book" },
  { href: "/draft-history", label: "📋 Draft Info" },
  { href: "/waivers", label: "🧲 Waivers" },
    { href: "/trades", label: "🔄 Trades" },
      { href: "/what-if", label: "🔮 What If" },
  { href: "/manager", label: "👤 Managers" },
    { href: "/gamblers", label: "🎰 Sportsbook" },
    { href: "/rules", label: "⚖️ Rules" },
];

export default function NavBar() {
  const [open, setOpen] = useState(false);
  const [path, setPath] = useState("");

  useEffect(() => {
    setPath(window.location.pathname);
  }, []);

  const isActive = (href: string) =>
    href === "/" ? path === "/" : path.toLowerCase().startsWith(href.toLowerCase());

  return (
    <nav className="pjp-nav">
      <div className="pjp-nav-top">
        <Link href="/" className="pjp-brand" onClick={() => setOpen(false)}>
          🏈 PJP BOYS
        </Link>
        <button className="pjp-menu-btn" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? "✕ Close" : "☰ Menu"}
        </button>
      </div>

      <div className={`pjp-links ${open ? "pjp-open" : ""}`}>
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            onClick={() => {
              setOpen(false);
              setPath(l.href);
            }}
            className={`pjp-link ${isActive(l.href) ? "pjp-active" : ""}`}
          >
            {l.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}