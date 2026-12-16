import NavBar from "./Components/NavBar";

async function getDashboardData() {
  const res = await fetch(
    "http://localhost:3000/api/dashboard",
    { cache: "no-store" }
  );

  return res.json();
}

export default async function Home() {
  const dashboard = await getDashboardData();

  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        <h1>🏈 {dashboard.leagueName}</h1>

        <div className="card">
          <h3>🏆 League Leader</h3>
          <p>{dashboard.leader}</p>
        </div>

        <div className="card">
          <h3>🔥 Highest Score</h3>
          <p>{dashboard.highestScore}</p>
        </div>

        <div className="card">
          <h3>📈 Playoff Favorite</h3>
          <p>{dashboard.playoffFavorite}</p>
        </div>

        <div className="card">
          <h3>👥 Teams</h3>
          <p>{dashboard.teams}</p>
        </div>
      </main>
    </>
  );
}