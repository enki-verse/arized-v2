/* The exhibition hanging in Ouranos now, for the 3D gallery. With ?draft=<id>, one that is not open yet, for Ari only. */
import { getStore } from "@netlify/blobs";
import { isIn } from "../shared/desk.ts";
import { HANG_ID, hangings, showing } from "../shared/hang.ts";

export default async (req: Request) => {
  const store = getStore({ name: "site", consistency: "strong" }), draft = new URL(req.url).searchParams.get("draft");
  if (draft !== null) {
    if (!isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) return Response.json({ error: "in" }, { status: 401, headers: { "Cache-Control": "no-store" } });
    const h = HANG_ID.test(draft) ? await store.get(`hang/${draft}`, { type: "json" }) : null;
    return Response.json(h ? { ...h, id: draft } : { error: "gone" }, { status: h ? 200 : 404, headers: { "Cache-Control": "no-store" } });
  }
  return Response.json(showing(await hangings(store)), { headers: { "Cache-Control": "public, max-age=0, must-revalidate", "Netlify-CDN-Cache-Control": "public, s-maxage=30", "Netlify-Vary": "query=draft" } });
};
export const config = { path: "/api/hang", method: "GET" };
