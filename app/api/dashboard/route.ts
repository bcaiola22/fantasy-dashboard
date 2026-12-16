export async function GET() {
  return Response.json({
    leagueName: "Caio Fantasy League",

    leader: "The Crushers",

    highestScore: 184.3,

    playoffFavorite: "Mahomes Alone",

    teams: 10,
  });
}