import { createHash } from "crypto";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const pw = process.env.SITE_PASSWORD;
  if (!pw || body.password !== pw) {
    return Response.json({ ok: false }, { status: 401 });
  }
  const token = createHash("sha256").update(`pjp-site:${pw}`).digest("hex");
  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": `pjp-auth=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000`,
    },
  });
}