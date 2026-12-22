/*
 * Recordings, from the desk.
 *   POST ?work=<painting> with a WAV: keep a recording. It stays private until it is put beside the painting.
 *   POST {work, on?, words?}: show or hide it, or write it out.   POST {work, remove: true}: delete it for good.
 */
import { getStore } from "@netlify/blobs";
import { isIn, ours } from "../shared/desk.ts";
import { MOST, WORK, type Voice } from "../shared/voice.ts";

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
export default async (req: Request) => {
  if (!isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) return json({ error: "in" }, 401);
  if (req.method !== "POST" || !ours(req)) return json({ error: "no" }, 405);
  const store = getStore({ name: "voice", consistency: "strong" }), made = new URL(req.url).searchParams.get("work");
  if (made !== null) {
    const b = await req.arrayBuffer(), d = new DataView(b), tag = (at: number) => String.fromCharCode(...new Uint8Array(b, at, 4));
    if (!WORK.test(made)) return json({ error: "work" }, 400);
    if (b.byteLength < 1000 || b.byteLength > 4.4e6 || tag(0) !== "RIFF" || tag(8) !== "WAVE") return json({ error: "sound", say: "That recording could not be used." }, 415);
    const secs = (b.byteLength - 44) / d.getUint32(28, true);
    if (!(secs > 0 && secs < MOST + 2)) return json({ error: "long", say: `Recordings can be up to ${MOST} seconds.` }, 413);
    const old: Voice | null = await store.get(`about/${made}`, { type: "json" }), next: Voice = { secs: Math.round(secs), on: false, at: Date.now(), words: old?.words ?? "" };
    await store.setJSON(`about/${made}`, next); // hidden first, so a new take is never heard before Ari says so
    await store.set(`sound/${made}`, b);
    return json(next);
  }
  const b: any = await req.json().catch(() => null), old: Voice | null = WORK.test(b?.work ?? "") ? await store.get(`about/${b.work}`, { type: "json" }) : null;
  if (!old) return json({ error: "gone", say: "That recording is no longer there." }, 404);
  if (b.remove === true) { await store.delete(`about/${b.work}`); await store.delete(`sound/${b.work}`); return json({}); }
  const next = { ...old, ...(typeof b.on === "boolean" && { on: b.on }), ...(typeof b.words === "string" && { words: b.words.trim().slice(0, 4000) }) };
  await store.setJSON(`about/${b.work}`, next);
  return json(next);
};
export const config = { path: "/api/desk/voice", rateLimit: { windowSize: 60, windowLimit: 60, aggregateBy: ["ip", "domain"] } };
