/*
 * Arranging exhibitions in Ouranos, from the desk.
 *   POST {save: {id?, title, words, plan}}   keep an arrangement (a new one starts as a draft)
 *   POST {open: id, at}                      when it opens: a time, or null to make it a draft again
 *   POST {remove: id}                        delete one that is not showing
 */
import { randomBytes } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { isIn, ours } from "../shared/desk.ts";
import { HANG_ID, hangings, showing, tidyPlan, type Hanging } from "../shared/hang.ts";

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
export default async (req: Request) => {
  if (!isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) return json({ error: "in" }, 401);
  if (req.method !== "POST" || !ours(req)) return json({ error: "no" }, 405);
  const store = getStore({ name: "site", consistency: "strong" }), b: any = await req.json().catch(() => null), now = Date.now();
  const find = async (id: unknown) => (typeof id === "string" && HANG_ID.test(id) ? ((await store.get(`hang/${id}`, { type: "json" })) as Hanging | null) : null);
  if (b?.save) {
    const s = b.save, old = s.id ? await find(s.id) : null;
    if (s.id && !old) return json({ error: "gone", say: "That exhibition is no longer there." }, 404);
    const id: string = s.id ?? randomBytes(4).toString("hex");
    const next: Hanging = { title: String(s.title ?? "").trim().slice(0, 120), words: String(s.words ?? "").trim().slice(0, 600), plan: tidyPlan(s.plan), made: old?.made ?? now, opens: old?.opens ?? null, changed: now };
    await store.setJSON(`hang/${id}`, next);
    return json({ ...next, id });
  }
  if (b?.open) {
    const old = await find(b.open), at = b.at === null ? null : Number(b.at);
    if (!old) return json({ error: "gone", say: "That exhibition is no longer there." }, 404);
    if (at !== null && !(at > 0 && at < now + 3 * 366 * 864e5)) return json({ error: "date", say: "Please choose a date within the next three years." }, 400);
    const next = { ...old, opens: at === null ? null : Math.max(at, now - 1000), changed: now }; // never in the past, so that opening one always puts it on top
    await store.setJSON(`hang/${b.open}`, next);
    return json({ ...next, id: b.open });
  }
  if (b?.remove) {
    if (!(await find(b.remove))) return json({ error: "gone", say: "That exhibition is no longer there." }, 404);
    if (showing(await hangings(store))?.id === b.remove) return json({ error: "showing", say: "This one is showing now. Open another first, or make it a draft." }, 409);
    await store.delete(`hang/${b.remove}`);
    return json({});
  }
  return json({ error: "what" }, 400);
};
export const config = { path: "/api/desk/hang", rateLimit: { windowSize: 60, windowLimit: 120, aggregateBy: ["ip", "domain"] } };
