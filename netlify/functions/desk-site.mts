/*
 * Changes to paintings, real-world exhibitions and the sale, from the desk.
 *   POST {op, ...}: one change (see shared/site.ts).   POST {publish: true}: put everything saved so far on the public site.
 * Publishing keeps a copy under a new key, `publish/<time>`, which the next build takes in, and asks Netlify for that build
 * when Ari has given it a build hook (DESK_BUILD_HOOK).
 */
import { getStore } from "@netlify/blobs";
import { isIn, ours } from "../shared/desk.ts";
import { alter, publish } from "../shared/edits.ts";

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
export default async (req: Request) => {
  if (!isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) return json({ error: "in" }, 401);
  if (req.method !== "POST" || !ours(req)) return json({ error: "no" }, 405);
  const store = getStore({ name: "site", consistency: "strong" }), b: any = await req.json().catch(() => null);
  if (b?.publish === true) return json(await publish(store));
  try { return json(await alter(store, b)); } catch (e) { if (typeof e === "string") return json({ error: "change", say: e }, 400); throw e; }
};
export const config = { path: "/api/desk/site", rateLimit: { windowSize: 60, windowLimit: 120, aggregateBy: ["ip", "domain"] } };
