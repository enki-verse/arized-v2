/*
 * Which exhibition hangs in Ouranos today. The page comes with the one that was up when the site was built;
 * if Ari has opened another since, or a date has passed, its paintings are fetched instead. `?draft=` shows Ari an unopened one.
 */
import type { HallPlan, LibraryWall } from "../../lib/hang";
import { complete, type Hanging, type PlanIds } from "../../../netlify/shared/hang";
export type Shown<W> = { rotunda: (W | null)[]; chapel: W | null; halls: HallPlan<W>[]; library: LibraryWall<W>[]; house: (W | null)[]; open: (W | null)[] };
type Page<W> = { mark: string; title: string; words: string; plan: PlanIds; works: Record<string, W> };

/** Turn painting names into paintings; one that has left the catalogue leaves its place empty. */
export function resolve<W extends { w: number; h: number }>(plan: PlanIds, works: Record<string, W>): Shown<W> {
  const p = complete(plan, (id) => (Object.hasOwn(works, id) ? works[id] : null));
  const one = (id: string | null) => (id && Object.hasOwn(works, id) ? works[id] : null), row = (v: (string | null)[]) => v.map(one), all = (v: string[]) => v.map(one).filter((x): x is Awaited<W> & W => !!x);
  return { rotunda: row(p.rotunda), chapel: one(p.chapel), halls: p.halls.map((h) => ({ ahead: row(h.ahead), behind: row(h.behind), walls: h.walls.map((w) => ({ ...w, set: all(w.set) })) })), library: p.library.map((w) => ({ ...w, set: all(w.set) })), house: row(p.house), open: row(p.open) };
}
const ask = async (url: string, ms: number) => { const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };

export async function chosen<W extends { w: number; h: number }>(): Promise<Shown<W>> {
  const page = JSON.parse(document.getElementById("works")!.textContent!) as Page<W>, params = new URLSearchParams(location.search), draft = params.get("draft");
  let { title, words } = page, out = resolve(page.plan, page.works);
  if (!params.has("shot") || params.has("hang")) {
    try {
      const now = (await ask(draft ? `/api/hang?draft=${encodeURIComponent(draft)}` : "/api/hang", draft ? 15000 : 4000)) as (Hanging & { id: string }) | null, mark = now ? `${now.id}.${now.changed}` : "";
      if (now && mark !== page.mark) { out = resolve(now.plan, (await ask("/ouranos-works.json", 15000)) as Record<string, W>); ({ title, words } = now); }
      if (draft) document.getElementById("draft")!.hidden = false;
    } catch (e) {
      if (draft) { const d = document.getElementById("draft")!; d.hidden = false; d.textContent = "This draft could not be opened. Please sign in to your desk on this device first."; }
      else console.info("Ouranos: showing the exhibition the page came with", e);
    }
  }
  if (title) { document.getElementById("showTitle")!.textContent = title; document.getElementById("showWords")!.textContent = words; document.getElementById("intro")!.classList.add("titled"); }
  return out;
}
