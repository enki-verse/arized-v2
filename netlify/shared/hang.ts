/*
 * Exhibitions in Ouranos, as Ari arranges them: which painting hangs in which place. Each is a paper of its own,
 * `hang/<id>`; the one with the latest opening time that has passed is what visitors see. None is a draft until it is given a time.
 */
import { AHEAD, BEHIND, CAVE_FROM, GLASS_FROM, HOUSE_PLACES, LATER_FROM, LIBRARY_WALLS, OPEN_PLACES, openEnds, OUTDOORS, PLACES, ROOMS, WALL_MOST, toHouse, toOpen } from "../../src/lib/wall.ts";
export type HallIds = { ahead: (string | null)[]; behind: (string | null)[]; walls: { room: number; side: 1 | -1; group: boolean; set: string[] }[] };
export type PlanIds = { rotunda: (string | null)[]; chapel: string | null; halls: HallIds[]; library: { group: boolean; set: string[] }[]; /** Not there in a plan from before the great room was open; `complete` fills it. */ house?: (string | null)[]; /** The same for the places out in the open. */ open?: (string | null)[] };
export type Hanging = { title: string; words: string; made: number; changed: number; opens: number | null; plan: PlanIds };
export type Kept = Hanging & { id: string };
export const HANG_ID = /^[a-z0-9]{8}$/;
const ID = /^[a-z0-9-]{1,240}$/;

/** A plan with every place accounted for, whatever was sent. One from before the halls had terraces is brought up to date. A painting hangs in one place only: its first. */
export function tidyPlan(p: any): PlanIds {
  const used = new Set<string>(), one = (v: unknown) => { if (typeof v !== "string" || !ID.test(v) || used.has(v)) return null; used.add(v); return v; };
  const row = (v: any, n: number) => Array.from({ length: n }, (_, i) => one(Array.isArray(v) ? v[i] : null));
  const wall = (w: any) => ({ group: w?.group === true, set: (Array.isArray(w?.set) ? w.set.slice(0, WALL_MOST).map(one).filter(Boolean) : []) as string[] });
  if (p && !Array.isArray(p.library)) {
    const list = (v: any) => (Array.isArray(v) ? v : []);
    p = { ...p, ...openEnds<any>([0, 1].map((k) => { const h = p.halls?.[k]; return { end: h?.end ?? null, ahead: list(h?.ahead), behind: list(h?.behind), walls: list(h?.walls).filter(Boolean).map((w: any) => ({ ...w, set: list(w.set) })) }; })) };
  }
  return {
    rotunda: row(p?.rotunda, PLACES), chapel: one(p?.chapel),
    halls: [0, 1].map((k) => {
      const h = p?.halls?.[k];
      return {
        ahead: row(h?.ahead, AHEAD), behind: row(h?.behind, BEHIND),
        walls: Array.from({ length: ROOMS }, (_, i) => i).flatMap((room) => ([1, -1] as const).map((side) => {
          const w = Array.isArray(h?.walls) ? h.walls.find((x: any) => x?.room === room && x?.side === side) : null;
          return { room, side, ...wall(w) };
        })),
      };
    }),
    library: LIBRARY_WALLS.map((_, i) => wall(p?.library?.[i])), ...(Array.isArray(p?.house) ? { house: row(p.house, HOUSE_PLACES) } : {}), ...(Array.isArray(p?.open) ? { open: row(p.open, p.open.length > LATER_FROM ? OPEN_PLACES : p.open.length > CAVE_FROM ? LATER_FROM : CAVE_FROM) } : {}),
  };
}
/** A plan with paintings in the great room and out in the open, also when it is older than those. `size` knows how large each painting is, in metres. */
export function complete(p: PlanIds, size: (id: string) => { w: number; h: number } | null | undefined): PlanIds & { house: (string | null)[]; open: (string | null)[] } {
  if (p.house && p.open) return p.open.length > CAVE_FROM ? { ...p, house: p.house, open: later(p, p.open, size) } : below({ ...p, house: p.house, open: p.open }, size); // a short row was saved before the caverns and the glasshouse were there; in a full one every painting stays where Ari put it
  const known = (id: string | null) => { const s = id ? size(id) : null; return s ? { id: id!, w: s.w, h: s.h } : null; }, now = structuredClone(p), ids = (row: ({ id: string } | null)[]) => row.map((x) => x?.id ?? null);
  const rotunda = p.rotunda.map(known), chapel = [known(p.chapel)], beside = now.halls.map((h) => ({ ahead: h.ahead.map(known), behind: h.behind.map(known) })), walls = [...now.halls.flatMap((h) => h.walls), ...now.library], sides = walls.map((w) => ({ group: w.group, set: w.set.map(known).filter((x) => !!x) }));
  const house = p.house?.map(known) ?? toHouse(rotunda, sides), moved = p.open ? null : toOpen([rotunda, chapel, house, ...beside.flatMap((b) => [b.ahead, b.behind])], sides), most = !!moved && moved.filter(Boolean).length > OPEN_PLACES / 2;
  const open = p.open?.map(known) ?? moved!.map((x, i) => x ?? (most ? known(OUTDOORS[i]) : null)); // where most of the family hung, one that hung nowhere comes too; a small exhibition stays as it was chosen
  walls.forEach((w, i) => { w.set = sides[i].set.map((x) => x.id); }); now.halls.forEach((h, k) => { h.ahead = ids(beside[k].ahead); h.behind = ids(beside[k].behind); });
  return { ...now, rotunda: ids(rotunda), chapel: chapel[0]?.id ?? null, house: ids(house), open: ids(open) };
}
/** An exhibition saved before the last places in the open were made: where the caverns are in use, their own paintings come too, unless they hang somewhere already. */
function later(p: PlanIds, open: (string | null)[], size: (id: string) => unknown) {
  if (open.length >= OPEN_PLACES) return open;
  const used = new Set(all(p)), lit = open.slice(CAVE_FROM, GLASS_FROM).some(Boolean);
  return Array.from({ length: OPEN_PLACES }, (_, i) => (i < open.length ? open[i] : lit && !used.has(OUTDOORS[i]) && size(OUTDOORS[i]) ? OUTDOORS[i] : null));
}
/** An exhibition saved before the caverns and the glasshouse: their two families move there from wherever they hang, as they did in the plan Ouranos makes itself. */
function below(p: PlanIds & { house: (string | null)[]; open: (string | null)[] }, size: (id: string) => { w: number; h: number } | null | undefined) {
  const known = (id: string | null) => { const s = id ? size(id) : null; return s ? { id: id!, w: s.w, h: s.h } : null; }, now = structuredClone(p), ids = (row: ({ id: string } | null)[]) => row.map((x) => x?.id ?? null);
  const rotunda = p.rotunda.map(known), chapel = [known(p.chapel)], house = p.house.map(known), beside = now.halls.map((h) => ({ ahead: h.ahead.map(known), behind: h.behind.map(known) })), walls = [...now.halls.flatMap((h) => h.walls), ...now.library], sides = walls.map((w) => ({ group: w.group, set: w.set.map(known).filter((x) => !!x) }));
  const moved = toOpen([rotunda, chapel, house, ...beside.flatMap((b) => [b.ahead, b.behind])], sides, 1, CAVE_FROM), found = moved.filter(Boolean).length;
  if (!found) return { ...now, house: now.house, open: Array.from({ length: OPEN_PLACES }, (_, i) => now.open[i] ?? null) };
  walls.forEach((w, i) => { w.set = sides[i].set.map((x) => x.id); }); now.halls.forEach((h, k) => { h.ahead = ids(beside[k].ahead); h.behind = ids(beside[k].behind); });
  const open = moved.map((x, i) => (i >= CAVE_FROM ? x?.id ?? null : now.open[i] ?? null)), next = { ...now, rotunda: ids(rotunda), chapel: chapel[0]?.id ?? null, house: ids(house), open };
  return open[LATER_FROM] ? next : { ...next, open: later(next, open.slice(0, LATER_FROM), size) };
}
export const all = (p: PlanIds) => [...p.rotunda, p.chapel, ...p.halls.flatMap((h) => [...h.ahead, ...h.behind, ...h.walls.flatMap((w) => w.set)]), ...p.library.flatMap((w) => w.set), ...(p.house ?? []), ...(p.open ?? [])].filter((x): x is string => !!x);
export const showing = <T extends { opens: number | null }>(list: T[], now = Date.now()) => list.filter((h) => h.opens !== null && h.opens <= now).sort((a, b) => b.opens! - a.opens!)[0] ?? null;
type Shelf = { list(o: { prefix: string }): Promise<{ blobs: { key: string }[] }>; get(k: string, o: { type: "json" }): Promise<any> };
export async function hangings(store: Shelf): Promise<Kept[]> {
  const keys = (await store.list({ prefix: "hang/" })).blobs.map((b) => b.key);
  return (await Promise.all(keys.map(async (k) => { const v = await store.get(k, { type: "json" }); return v && { ...v, plan: tidyPlan(v.plan), id: k.slice(5) }; }))).filter(Boolean);
}
