import NavBar from "../Components/NavBar";

export default function PowerRankingsPage() {
  const rankings = [
    { rank: 1, team: "Team Alpha", score: 98 },
    { rank: 2, team: "Team Bravo", score: 93 },
    { rank: 3, team: "Team Charlie", score: 89 },
  ];

  return (<> <NavBar />  <main style={{ padding: "2rem" }}>
      <h1>📈 Power Rankings</h1>

      {rankings.map((team) => (
        <div
          key={team.rank}
          style={{
            border: "1px solid #ccc",
            padding: "15px",
            marginBottom: "10px",
            borderRadius: "8px",
          }}
        >
        <div className="card" key={team.rank}></div>
          <h3>
            #{team.rank} {team.team}
          </h3>

          <p>Power Score: {team.score}</p>
        </div>
      ))}
    </main>
    ,/</>
  );
}