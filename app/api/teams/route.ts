export async function GET() {
  return Response.json([
    {
      id: 1,
      name: "The Crushers",
      owner: "Caio",
    },
    {
      id: 2,
      name: "Mahomes Alone",
      owner: "John",
    },
  ]);
}