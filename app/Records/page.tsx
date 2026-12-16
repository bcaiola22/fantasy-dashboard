import NavBar from "../Components/NavBar";

export default function RecordsPage() {
  return (
    <>
      <NavBar />

      <main style={{ padding: "2rem" }}>
        <h1>📚 League Records</h1>

        <p>Highest Weekly Score: 213.8</p>

        <p>Longest Win Streak: 12 Games</p>

        <p>Most Points For: 2,350</p>
      </main>
    </>
  );
}