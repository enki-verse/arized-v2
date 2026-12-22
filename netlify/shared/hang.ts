/*
 * Exhibitions in Ouranos, as Ari arranges them: which painting hangs in which place. Each is a paper of its own,
 * `hang/<id>`; the one with the latest opening time that has passed is what visitors see. None is a draft until it is given a time.
 */
import { PIERS, PLACES, WALL_MOST } from "../../src/lib/wall.ts";
export type HallIds = { end: string | null; ahead: (string | null)[]; behind: (string | null)[]; walls: { room: number; side: 1 | -1; group: boolean; set: string[] }[] };
export type PlanIds = { rotunda: (string | null)[]; chapel: string | null; halls: HallIds[] };
export type Hanging = { title: string; words: string; made: number; changed: number; opens: number | null; plan: PlanIds };
export type Kept = Hanging & { id: string };
export const HANG_ID = /^[a-z0-9]{8}$/;
const ID = /^[a-z0-9-]{1,240}$/;

/** A plan with every place accounted for, whatever was sent. A painting hangs in one place only: its first. */
export function tidyPlan(p: any): PlanIds {
  const used = new Set<string>(), one = (v: unknown) => { if (typeof v !== "string" || !ID.test(v) || used.has(v)) return null; used.add(v); return v; };
  const row = (v: any, n: number) => Array.from({ length: n }, (_, i) => one(Array.isArray(v) ? v[i] : null));
  return {
    rotunda: row(p?.rotunda, PLACES), chapel: one(p?.chapel),
    halls: [0, 1].map((k) => {
      const h = p?.halls?.[k];
      return {
        end: one(h?.end), ahead: row(h?.ahead, PIERS), behind: row(h?.behind, PIERS),
        walls: [0, 1, 2, 3].flatMap((room) => ([1, -1] as const).map((side) => {
          const w = Array.isArray(h?.walls) ? h.walls.find((x: any) => x?.room === room && x?.side === side) : null;
          return { room, side, group: w?.group === true, set: (Array.isArray(w?.set) ? w.set.slice(0, WALL_MOST).map(one).filter(Boolean) : []) as string[] };
        })),
      };
    }),
  };
}
export const all = (p: PlanIds) => [...p.rotunda, p.chapel, ...p.halls.flatMap((h) => [h.end, ...h.ahead, ...h.behind, ...h.walls.flatMap((w) => w.set)])].filter((x): x is string => !!x);
export const showing = <T extends { opens: number | null }>(list: T[], now = Date.now()) => list.filter((h) => h.opens !== null && h.opens <= now).sort((a, b) => b.opens! - a.opens!)[0] ?? null;
type Shelf = { list(o: { prefix: string }): Promise<{ blobs: { key: string }[] }>; get(k: string, o: { type: "json" }): Promise<any> };
export async function hangings(store: Shelf): Promise<Kept[]> {
  const keys = (await store.list({ prefix: "hang/" })).blobs.map((b) => b.key);
  return (await Promise.all(keys.map(async (k) => { const v = await store.get(k, { type: "json" }); return v && { ...v, id: k.slice(5) }; }))).filter(Boolean);
}
