/*
 * Anonymous numbers. For Ouranos: how many visits a day, and which paintings are looked at closely and for how long.
 * For the whole site: visits, pages, the sites people come from, and their countries (worked out by Netlify).
 * Two small records a day, holding totals only. Nothing that identifies a visitor is kept: no address, cookie or id.
 *   POST: add one visit's totals, or one page view.   GET: the last 90 days, for whoever has the password (OURANOS_NUMBERS_PASSWORD, set in Netlify).
 */
import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual } from "node:crypto";

export type Day = { visits: number; phones: number; tours: number; enquiries: number; shares: number; looks: Record<string, [times: number, seconds: number]> };
export type Site = { views: number; visits: number; pages: Record<string, number>; from: Record<string, number>; lands: Record<string, number> };
type Store = { getWithMetadata(k: string, o: { type: "json"; consistency: "strong" }): Promise<{ data: any; etag?: string } | null>; setJSON(k: string, v: unknown, o: any): Promise<{ modified: boolean }> };
const empty = (): Day => ({ visits: 0, phones: 0, tours: 0, enquiries: 0, shares: 0, looks: {} });
const whole = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v)) || 0));
const ID = /^[a-z0-9-]{1,240}$/;

/** Add a visit's totals to a day. Anything out of the ordinary is left out or cut to a sensible size. */
export function add(day: Day, b: any) {
  day.visits += whole(b.visits, 1); day.phones += whole(b.phones, 1); day.tours += whole(b.tours, 5); day.enquiries += whole(b.enquiries, 5); day.shares += whole(b.shares, 10);
  for (const [id, v] of Object.entries(b.looks && typeof b.looks === "object" ? b.looks : {}).slice(0, 150)) {
    if (!ID.test(id) || !Array.isArray(v) || (!Object.hasOwn(day.looks, id) && Object.keys(day.looks).length >= 400)) continue;
    const [n, s] = Object.hasOwn(day.looks, id) ? day.looks[id] : [0, 0];
    day.looks[id] = [n + whole(v[0], 20), s + whole(v[1], 1800)];
  }
  return day;
}
const emptySite = (): Site => ({ views: 0, visits: 0, pages: {}, from: {}, lands: {} });
const PAGE = /^\/[a-z0-9/_-]{0,200}$/i, FROM = /^[a-z0-9][a-z0-9.-]{0,80}$/;
const more = (t: Record<string, number>, k: string, most: number) => { if (Object.hasOwn(t, k) || Object.keys(t).length < most) t[k] = (Object.hasOwn(t, k) ? t[k] : 0) + 1; };
/** Add a page view to a day. The first page of a visit also says where the visitor came from; `land` is a two-letter country. */
export function addPage(day: Site, b: any, land = "") {
  if (typeof b.page !== "string" || !PAGE.test(b.page)) return day;
  day.views++; more(day.pages, b.page.toLowerCase().replace(/\/+$/, "") || "/", 500);
  if (b.first !== true) return day;
  const from = String(b.from ?? "").toLowerCase().replace(/^(www|m|l|lm|out)\./, "");
  day.visits++; more(day.from, FROM.test(from) ? from : "", 300); more(day.lands, /^[A-Z]{2}$/.test(land) ? land : "", 260);
  return day;
}
/** Two visitors may leave at once, so write only if nobody else has written since it was read, and otherwise try again. */
export async function record(store: Store, key: string, change: (old: any) => unknown) {
  for (let i = 0; i < 8; i++) {
    const old = await store.getWithMetadata(key, { type: "json", consistency: "strong" });
    const { modified } = await store.setJSON(key, change(old?.data), old?.etag ? { onlyIfMatch: old.etag } : { onlyIfNew: true });
    if (modified) return true;
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 80 * (i + 1)));
  }
  return false;
}
const today = (back = 0) => new Date(Date.now() - back * 864e5 + 8 * 36e5).toISOString().slice(0, 10); // days as in Western Australia
const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

export default async (req: Request, context: { geo?: { country?: { code?: string } } }) => {
  const store = getStore("ouranos-numbers");
  if (req.method === "POST") {
    const text = await req.text();
    if (text.length > 40000) return new Response(null, { status: 413 });
    let b: unknown; try { b = JSON.parse(text); } catch { return new Response(null, { status: 400 }); }
    if (!b || typeof b !== "object") return new Response(null, { status: 400 });
    const done = "page" in b
      ? await record(store as unknown as Store, "site-" + today(), (old) => addPage(old ?? emptySite(), b, context.geo?.country?.code))
      : await record(store as unknown as Store, today(), (old) => add(old ?? empty(), b));
    return new Response(null, { status: done ? 204 : 503 });
  }
  if (req.method !== "GET") return new Response(null, { status: 405 });
  const pass = process.env.OURANOS_NUMBERS_PASSWORD;
  if (!pass) return Response.json({ error: "unset", counting: await store.get(today()).then(() => true, () => false) });
  if (!same(req.headers.get("x-password") ?? "", pass)) return Response.json({ error: "password" }, { status: 401 });
  const read = async (before: string) => (await Promise.all(Array.from({ length: 90 }, async (_, i) => ({ day: today(i), ...(await store.get(before + today(i), { type: "json" })) })))).filter((d) => "visits" in d);
  const [ouranos, site] = await Promise.all([read(""), read("site-")]);
  return Response.json({ ouranos, site }, { headers: { "Cache-Control": "no-store" } });
};
export const config = { path: "/api/ouranos-numbers", rateLimit: { windowSize: 60, windowLimit: 60, aggregateBy: ["ip", "domain"] } };
