/* Recordings for visitors. /api/voice lists the ones Ari has put beside a painting; /api/voice/<painting> plays one. */
import { getStore } from "@netlify/blobs";
import { isIn } from "../shared/desk.ts";
import { voices, WORK } from "../shared/voice.ts";

export default async (req: Request) => {
  const store = getStore({ name: "voice", consistency: "strong" }), id = new URL(req.url).pathname.split("/")[3];
  if (!id) {
    const list = Object.entries(await voices(store)).filter(([, v]) => v.on).map(([k, v]) => [k, { secs: v.secs, at: v.at, words: v.words }]);
    return Response.json(Object.fromEntries(list), { headers: { "Cache-Control": "public, max-age=0, must-revalidate", "Netlify-CDN-Cache-Control": "public, s-maxage=60" } });
  }
  const about = WORK.test(id) ? await store.get(`about/${id}`, { type: "json" }) : null;
  const sound = about && (about.on || isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) ? await store.get(`sound/${id}`, { type: "arrayBuffer" }) : null;
  if (!sound) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  // Safari asks for sound a piece at a time and will not play it otherwise
  const size = sound.byteLength, head = { "Content-Type": "audio/wav", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" }, m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (!m || (!m[1] && !m[2])) return new Response(sound, { headers: head });
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), to = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (from > to || from >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  return new Response(sound.slice(from, to + 1), { status: 206, headers: { ...head, "Content-Range": `bytes ${from}-${to}/${size}` } });
};
export const config = { path: ["/api/voice", "/api/voice/:id"], method: "GET" };
