import NavBar from "../../Components/NavBar";

export default async function TeamDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        <h1>🏈 Team {id}</h1>

        <p>This will eventually show roster data.</p>
      </main>
    </>
  );
}