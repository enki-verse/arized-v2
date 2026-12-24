/* Keeping changes to the site, and publishing them. For the desk's own pages and for Claude. */
import type { Store } from "@netlify/blobs";
import { original } from "./catalogue.ts";
import { change, noEdits, type Edits } from "./site.ts";

const works = new Set(original.works.map((a) => a.id)), shows = new Set(original.shows.map((e) => e.id));
const has = { work: (id: string) => works.has(id), show: (id: string) => shows.has(id) };
export const edits = async (store: Store): Promise<Edits> => (await store.get("edits", { type: "json" })) ?? noEdits();
/** One change. Throws a sentence for Ari when it can't be made. */
export async function alter(store: Store, b: unknown): Promise<{ edits: Edits; ids: string[] }> {
  for (let i = 0; i < 5; i++) { // two devices may save at once: take in the other's change and try again
    const old = await store.getWithMetadata("edits", { type: "json" }), before = (old?.data as Edits | undefined) ?? noEdits(), next = change(before, b, has);
    const { modified } = await store.setJSON("edits", next.edits, old?.etag ? { onlyIfMatch: old.etag } : { onlyIfNew: true });
    if (!modified) continue;
    if (old) await store.setJSON(`before/${new Date().toISOString().slice(0, 10)}`, before, { onlyIfNew: true }); // how things stood at the start of each day
    return next;
  }
  throw "That was not saved. Please try again.";
}
/** Put everything saved so far on the public site: a copy under a new key, which the next build takes in, and a request for that build. */
export async function publish(store: Store): Promise<{ published: number; building: boolean; trouble?: boolean }> {
  const at = Date.now(); await store.setJSON(`publish/${at}`, await edits(store));
  const hook = process.env.DESK_BUILD_HOOK?.trim(); if (!hook) return { published: at, building: false };
  const ok = /^https:\/\/api\.netlify\.com\/build_hooks\/[a-z0-9]+$/i.test(hook) && (await fetch(`${hook}?trigger_title=From+the+studio+desk`, { method: "POST" }).then((r) => r.ok, () => false));
  return { published: at, building: ok, trouble: !ok };
}
/** What was last published. */
export async function lastSent(store: Store): Promise<{ at: number; edits: Edits }> {
  const at = Math.max(0, ...(await store.list({ prefix: "publish/" })).blobs.map((b) => Number(b.key.slice(8))));
  return { at, edits: (at ? await store.get(`publish/${at}`, { type: "json" }) : null) ?? noEdits() };
}
