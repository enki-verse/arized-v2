/*
 * The studio desk: enquiries, the letters list and the numbers, for whoever is signed in.
 *   GET: everything.   POST {key, state?, note?, draft?}: change an enquiry.   POST {key, remove: true}: delete a paper for good.
 */
import { getStore } from "@netlify/blobs";
import { change, isIn, KEY, ours } from "../shared/desk.ts";
import { hangings } from "../shared/hang.ts";
import { backup, door, shelf } from "../shared/originals.ts";
import { ready } from "../shared/claude.ts";
import { numbers } from "../shared/numbers.ts";
import { noEdits } from "../shared/site.ts";
import { voices } from "../shared/voice.ts";
import { canMail, settings } from "../shared/list.ts";

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
export default async (req: Request) => {
  if (!isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) return json({ error: "in" }, 401);
  const store = getStore({ name: "desk", consistency: "strong" });
  if (req.method === "GET") {
    const read = async (prefix: string, most: number) => {
      const keys = (await store.list({ prefix })).blobs.map((b) => b.key).sort().reverse().slice(0, most);
      return (await Promise.all(keys.map(async (key) => { const v = await store.get(key, { type: "json" }); return v && { key, ...v }; }))).filter(Boolean).sort((a, b) => b.at - a.at);
    };
    const site = getStore({ name: "site", consistency: "strong" });
    const [enquiries, letters, notes, posts, mail, counted, edits, sent, hangs, spoken, originals, saved] = await Promise.all([read("enquiry/", 300), read("letter/", 2000), read("note/", 12), read("post/", 200), settings(store), numbers(getStore("ouranos-numbers")),
      site.get("edits", { type: "json" }), site.list({ prefix: "publish/" }), hangings(site), voices(getStore({ name: "voice", consistency: "strong" })), shelf(getStore({ name: "originals", consistency: "strong" })), backup(getStore({ name: "originals", consistency: "strong" }))]);
    const published = Math.max(0, ...sent.blobs.map((b) => Number(b.key.slice(8)))), sentRev = published ? (await site.get(`publish/${published}`, { type: "json" }))?.rev ?? 0 : 0;
    return json({ enquiries, letters: letters.map(({ token, ...l }) => l), notes, posts, mail, ...counted, edits: edits ?? noEdits(), published, sentRev, hangs, voices: spoken, originals, backup: saved, can: { originals: Boolean(door()), claude: ready(), build: Boolean(process.env.DESK_BUILD_HOOK), mail: canMail() } });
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
