/*
 * Changes to paintings, real-world exhibitions and the sale, from the desk.
 *   POST {op, ...}: one change (see shared/site.ts).   POST {publish: true}: put everything saved so far on the public site.
 * Publishing keeps a copy under a new key, `publish/<time>`, which the next build takes in, and asks Netlify for that build
 * when Ari has given it a build hook (DESK_BUILD_HOOK).
 */
import { getStore } from "@netlify/blobs";
import catalogue from "../../src/data/artworks.json" with { type: "json" };
import documentation from "../../src/data/documentation.json" with { type: "json" };
import { isIn, ours } from "../shared/desk.ts";
import { change, noEdits, type Edits } from "../shared/site.ts";

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
const works = new Set(catalogue.artworks.map((a) => a.id)), shows = new Set(documentation.exhibitions.map((e) => e.id));
const has = { work: (id: string) => works.has(id), show: (id: string) => shows.has(id) };
export default async (req: Request) => {
  if (!isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) return json({ error: "in" }, 401);
  if (req.method !== "POST" || !ours(req)) return json({ error: "no" }, 405);
  const store = getStore({ name: "site", consistency: "strong" }), b: any = await req.json().catch(() => null);
  if (b?.publish === true) {
    const at = Date.now();
    await store.setJSON(`publish/${at}`, (await store.get("edits", { type: "json" })) ?? noEdits());
    const hook = process.env.DESK_BUILD_HOOK;
    if (!hook) return json({ published: at, building: false });
    const ok = /^https:\/\/api\.netlify\.com\/build_hooks\/[a-z0-9]+$/i.test(hook.trim()) && (await fetch(`${hook.trim()}?trigger_title=From+the+studio+desk`, { method: "POST" }).then((r) => r.ok, () => false));
    return json({ published: at, building: ok, trouble: !ok });
  }
  for (let i = 0; i < 5; i++) { // two devices may save at once: take in the other's change and try again
    const old = await store.getWithMetadata("edits", { type: "json" }), before = (old?.data as Edits | undefined) ?? noEdits();
    let next; try { next = change(before, b, has); } catch (e) { if (typeof e === "string") return json({ error: "change", say: e }, 400); throw e; }
    const { modified } = await store.setJSON("edits", next.edits, old?.etag ? { onlyIfMatch: old.etag } : { onlyIfNew: true });
    if (!modified) continue;
    if (old) await store.setJSON(`before/${new Date().toISOString().slice(0, 10)}`, before, { onlyIfNew: true }); // how things stood at the start of each day
    return json(next);
  }
  return json({ error: "busy", say: "That was not saved. Please try again." }, 409);
};
export const config = { path: "/api/desk/site", rateLimit: { windowSize: 60, windowLimit: 120, aggregateBy: ["ip", "domain"] } };
