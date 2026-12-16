export async function GET() {
  return Response.json([
    {
      rank: 1,
      team: "The Crushers",
      record: "12-1",
      pointsFor: 1843,
    },
    {
      rank: 2,
      team: "Mahomes Alone",
      record: "10-3",
      pointsFor: 1760,
    },
  ]);
}