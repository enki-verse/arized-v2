/* Signing in to the studio desk, and out again. Few tries a minute, so the password cannot be guessed at. */
import { cookie, letIn, ours, same } from "../shared/desk.ts";

export default async (req: Request) => {
  if (req.method !== "POST" || !ours(req)) return new Response(null, { status: 405 });
  const pass = process.env.OURANOS_NUMBERS_PASSWORD, b: any = await req.json().catch(() => null);
  if (b?.out === true) return new Response(null, { status: 204, headers: { "Set-Cookie": cookie("", 0) } });
  if (!pass) return Response.json({ error: "unset" }, { status: 503 });
  if (typeof b?.password !== "string" || b.password.length > 300 || !same(b.password, pass)) return Response.json({ error: "password" }, { status: 401 });
  return new Response(null, { status: 204, headers: { "Set-Cookie": letIn(pass), "Cache-Control": "no-store" } });
};
export const config = { path: "/api/desk/in", rateLimit: { windowSize: 60, windowLimit: 8, aggregateBy: ["ip", "domain"] } };
