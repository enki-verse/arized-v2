/*
 * Full-size pictures, from the desk. The files go straight between the browser and the bucket; only passes and names come through here.
 *   POST {start: {work, name, bytes}}   -> {key, at}: where to send a file
 *   POST {keep: {key, name, w, h}}      it has arrived: put it on the painting's shelf   -> {list}
 *   POST {get: key}                     -> {at}: where to download it, for ten minutes
 *   POST {backed: [key]}                these pictures are in a backup Ari has put away      -> {backup}
 *   POST {remove: key}                  delete it for good                               -> {list}
 */
import { getStore } from "@netlify/blobs";
import { original } from "../shared/catalogue.ts";
import { isIn, ours } from "../shared/desk.ts";
import { edits } from "../shared/edits.ts";
import { backup, door, KEY, LARGEST, pass, place, restock, shelf, usable } from "../shared/originals.ts";

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
const whole = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 && (v as number) < 1e6 ? (v as number) : 0);
export default async (req: Request) => {
  if (!isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) return json({ error: "in" }, 401);
  if (req.method !== "POST" || !ours(req)) return json({ error: "no" }, 405);
  const store = getStore({ name: "originals", consistency: "strong" }), b: any = await req.json().catch(() => null);
  if (Array.isArray(b?.backed)) { // a backup also holds the website's own pictures, so it works without the bucket
    if (b.backed.length > 5000 || !b.backed.every((k: unknown) => typeof k === "string" && k.length <= 500)) return json({ error: "key" }, 400);
    const next = { at: Date.now(), keys: [...new Set([...(await backup(store)).keys, ...b.backed])].slice(-20000) }; await store.setJSON("backup", next); return json({ backup: next });
  }
  if (!door()) return json({ error: "off", say: "The place for full-size pictures isn't switched on yet." }, 503);
  if (b?.start) {
    const { work, name, bytes } = b.start;
    if (typeof work !== "string" || !(original.works.some((w) => w.id === work) || (await edits(getStore({ name: "site", consistency: "strong" }))).added.some((w) => w.id === work))) return json({ error: "work", say: "That painting is not in the catalogue." }, 400);
    if (typeof name !== "string" || !usable(name)) return json({ error: "kind", say: "That kind of file can't be kept here. JPEG, TIFF, PNG, HEIC, Photoshop and camera raw files can." }, 415);
    if (!(bytes > 0 && bytes <= LARGEST)) return json({ error: "size", say: "That file is too large. The most is 2 GB." }, 413);
    const key = place(work, name); return json({ key, at: await pass(store, "put", key, 180) });
  }
  const key = b?.keep?.key ?? b?.get ?? b?.remove, work = typeof key === "string" ? KEY.exec(key)?.[1] : null;
  if (!work) return json({ error: "key" }, 400);
  if (b.keep) {
    const r = await fetch(await pass(store, "get", key, 5), { method: "HEAD" }).catch(() => null), bytes = Number(r?.headers.get("x-bytes")); // only what has really arrived
    if (!r?.ok || !bytes) return json({ error: "gone", say: "That file did not arrive whole. Please try again." }, 409);
    const next = { key, name: String(b.keep.name ?? "").trim().slice(0, 240) || key.split("/")[1], bytes, w: whole(b.keep.w), h: whole(b.keep.h), at: Date.now() };
    return json({ list: await restock(store, work, (l) => [...l.filter((o) => o.key !== key), next]) });
  }
  const there = (await shelf(store))[work]?.find((o) => o.key === key); if (!there) return json({ error: "gone", say: "That file is no longer there." }, 404);
  if (b.get) return json({ at: await pass(store, "get", key, 10, there.name) });
  const r = await fetch(await pass(store, "del", key, 5), { method: "DELETE" }).catch(() => null);
  if (!r?.ok) return json({ error: "door", say: "That file could not be deleted. Please try again." }, 502);
  return json({ list: await restock(store, work, (l) => l.filter((o) => o.key !== key)) });
};
export const config = { path: "/api/desk/original", rateLimit: { windowSize: 60, windowLimit: 600, aggregateBy: ["ip", "domain"] } };
