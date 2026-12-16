import NavBar from "../Components/NavBar";

export const dynamic = "force-dynamic";

async function getTeams() {
  const res = await fetch(
    "http://localhost:3000/api/teams",
    { cache: "no-store" }
  );

  return res.json();
}

export default async function TeamsPage() {
  const teams = await getTeams();

  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        <h1>👥 Teams</h1>

        {teams.map((team: any) => (
          <div className="card" key={team.id}>
            <h3>{team.name}</h3>
            <p>Owner: {team.owner}</p>
          </div>
        ))}
      </main>
    </>
  );
}