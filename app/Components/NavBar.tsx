import Link from "next/link";

export default function NavBar() {
  return (
    <nav
      style={{
        display: "flex",
        gap: "15px",
        padding: "15px",
        borderBottom: "1px solid #ccc",
        marginBottom: "20px",
        flexWrap: "wrap",
      }}
    >
      <Link href="/">🏠 Dashboard</Link>

      <Link href="/Standings">🏆 Standings</Link>

      <Link href="/PowerRankings">📈 Power Rankings</Link>

      <Link href="/Teams">👥 Teams</Link>

      <Link href="/Compare">⚔️ Player Comparison</Link>

      <Link href="/Records">🏆 League Records</Link>

      <Link href="/record-book">📖 Record Book</Link>

      <Link href="/draft-history">📋 Draft History</Link>

      <Link href="/waivers">🧲 Waiver Wire Heroes</Link>

      <Link href="/managers">👤 Manager Profiles</Link>

    </nav>
  );
}