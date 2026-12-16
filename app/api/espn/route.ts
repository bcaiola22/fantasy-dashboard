export async function GET() {
  const response = await fetch(
    "https://fantasy.espn.com/apis/v3/games/ffl/seasons/2026/segments/0/leagues/19628342",
    {
      redirect: "manual",
    }
  );

  return Response.json({
    url: response.url,
    status: response.status,
    redirected: response.redirected,
    headers: Object.fromEntries(response.headers.entries()),
  });
}