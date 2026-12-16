import NavBar from "../Components/NavBar";

async function getLeagueData() {
  const res = await fetch(
    "http://localhost:3000/api/league",
    { cache: "no-store" }
  );

  return res.json();
}

export default async function StandingsPage() {
  const teams = await getLeagueData();

  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        <h1>🏆 League Standings</h1>

        {teams.map((team: any) => (
          <div
            key={team.rank}
            style={{
              border: "1px solid #ccc",
              padding: "15px",
              marginBottom: "10px",
              borderRadius: "10px",
              maxWidth: "500px",
            }}
          >
            <h3>
              #{team.rank} - {team.team}
            </h3>

            <p>Record: {team.record}</p>
            <p>Points: {team.pointsFor}</p>
          </div>
        ))}
      </main>
    </>
  );
}