/*
 * The studio desk: enquiries, the letters list and the numbers, for whoever is signed in.
 *   GET: everything.   POST {key, state?, note?, draft?}: change an enquiry.   POST {key, remove: true}: delete a paper for good.
 */
import { getStore } from "@netlify/blobs";
import { change, isIn, KEY, ours } from "../shared/desk.ts";
import { numbers } from "../shared/numbers.ts";

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
export default async (req: Request) => {
  if (!isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) return json({ error: "in" }, 401);
  const store = getStore({ name: "desk", consistency: "strong" });
  if (req.method === "GET") {
    const read = async (prefix: string, most: number) => {
      const keys = (await store.list({ prefix })).blobs.map((b) => b.key).sort().reverse().slice(0, most);
      return (await Promise.all(keys.map(async (key) => { const v = await store.get(key, { type: "json" }); return v && { key, ...v }; }))).filter(Boolean).sort((a, b) => b.at - a.at);
    };
    const [enquiries, letters, counted] = await Promise.all([read("enquiry/", 300), read("letter/", 2000), numbers(getStore("ouranos-numbers"))]);
    return json({ enquiries, letters, ...counted });
  }
  if (req.method !== "POST" || !ours(req)) return json({ error: "no" }, 405);
  const b: any = await req.json().catch(() => null);
  if (typeof b?.key !== "string" || !KEY.test(b.key)) return json({ error: "key" }, 400);
  if (b.remove === true) { await store.delete(b.key); return json({}); }
  if (!b.key.startsWith("enquiry/")) return json({ error: "key" }, 400);
  const old = await store.get(b.key, { type: "json" });
  if (!old) return json({ error: "gone" }, 404);
  const next = change(old, b);
  await store.setJSON(b.key, next);
  return json({ key: b.key, ...next });
};
export const config = { path: "/api/desk", rateLimit: { windowSize: 60, windowLimit: 120, aggregateBy: ["ip", "domain"] } };
