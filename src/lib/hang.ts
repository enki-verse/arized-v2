/*
 * Who hangs where in Ouranos, decided when the site is built.
 * Everything from the last few years is hung, plus every work for sale, plus the great older canvases.
 * Works for sale take the best places: a third of the rotunda, the walls beside the arches that face whoever walks in,
 * and the middle of each group. Small works share a wall, hung close together.
 */
import { centred, LATER_FROM, type LongHall, openEnds, OUTDOORS, toHouse, toOpen } from "./wall";

export type Hung = { id: string; w: number; h: number; year: number; status: string }; // size in cm
export type HallPlan<T> = {
  /** Beside the arches, facing the visitor walking in; then the same walls seen on the way out. */
  ahead: (T | null)[]; behind: (T | null)[];
  /** Two side walls in each of three rooms, in the order they hang. `group` walls are a close hang of small works. */
  walls: { room: number; side: 1 | -1; group: boolean; set: T[] }[];
};
/** One of the four walls in Vatel's library. */
export type LibraryWall<T> = { group: boolean; set: T[] };
const RECENT = 2020, WALL = 670, SMALL = 52;
const area = (x: Hung) => x.w * x.h, sale = (x: Hung) => x.status === "available";

export function planHang<T extends Hung>(all: T[]) {
  const own = OUTDOORS.slice(LATER_FROM), bySize = all.filter((x) => !own.includes(x.id)).sort((a, b) => area(b) - area(a));
  const small = (x: T) => Math.max(x.w, x.h) <= SMALL;
  const left = new Set(bySize.filter((x) => sale(x) || x.year >= RECENT));
  const older = bySize.filter((x) => !left.has(x));
  const take = (list: T[], n: number) => list.slice(0, n).map((x) => { left.delete(x); return x; });
  const of = (ok: (x: T) => boolean) => [...left].filter(ok);

  // (those with a place of their own that came later are left out above and hung at the end, so nothing else moves for them)
  // Rotunda: fifteen places, every third one for sale, the largest of those facing the door.
  const saleBig = take(of(sale), 5), greats = take(bySize.filter((x) => !sale(x)), 10);
  const rotunda = Array.from({ length: 15 }, (_, i) => (i % 3 === 1 ? saleBig[[2, 1, 0, 3, 4][(i - 1) / 3]] : greats[i - Math.floor((i + 1) / 3)]));
  const spare = older.filter((x) => !greats.includes(x));
  const chapel = take(of((x) => !sale(x) && !small(x) && x.w <= 200 && x.h <= 200), 1)[0] ?? spare.shift()!;

  // planned as four rooms and a far wall in each hall; two of the rooms are then carried over to the library
  const halls: LongHall<T>[] = [0, 1].map(() => ({ end: null, ahead: [], behind: [], walls: [] }));
  for (const h of halls) h.end = spare.shift()!;
  // beside the arches: for sale first, then the finest of the rest
  const front = take(of((x) => sale(x) && !small(x)), 12);
  front.push(...take(of((x) => !small(x) && x.w <= 125), 12 - front.length));
  front.forEach((x, i) => halls[i % 2].ahead.push(x));

  // close groups: the small works in families, each round one or two that are for sale
  const kin = (x: T) => (/dreamer/.test(x.id) ? 0 : 1);
  const little = of((x) => small(x) && !sale(x)).sort((a, b) => kin(a) - kin(b) || b.year - a.year || area(b) - area(a) || a.id.localeCompare(b.id));
  const hearts = of((x) => small(x) && sale(x)), groups = 4, per = Math.ceil(little.length / groups);
  for (let i = 0; i < groups; i++) {
    const set = [...hearts.filter((_, j) => j % groups === i), ...little.slice(i * per, (i + 1) * per), ...take(of((x) => !small(x) && !sale(x) && x.w <= 80 && x.h <= 80), 2)];
    set.forEach((x) => left.delete(x));
    halls[i % 2].walls.push({ room: i < 2 ? 1 : 3, side: i < 2 ? 1 : -1, group: true, set });
  }
  // the other walls: what is left of the recent works, then older ones for as long as there is room
  const rows = [0, 1, 2, 3].flatMap((room) => halls.flatMap((h) => ([1, -1] as const).filter((side) => !h.walls.some((w) => w.group && w.room === room && w.side === side)).map((side) => {
    const wall = { room, side, group: false, set: [] as T[] }; h.walls.push(wall); return wall;
  })));
  const width = (s: T[]) => s.reduce((t, x) => t + x.w + 55, 0);
  const place = (x: T) => {
    const best = rows.filter((r) => width(r.set) + x.w <= WALL && r.set.length < 5).sort((a, b) => width(a.set) - width(b.set))[0];
    if (!best) return false;
    best.set.push(x); return true;
  };
  const missed = of(() => true).filter((x) => !place(x));
  for (const h of halls) h.behind.push(...[0, 0, 0, 0, 0, 0].flatMap(() => { const i = missed.length ? missed.findIndex((x) => x.w <= 230) : -1; return i >= 0 ? missed.splice(i, 1) : []; }));
  for (const x of spare) if (rows.some((r) => width(r.set) < 420)) place(x); else break;
  for (const r of rows) r.set = centred(r.set);
  const opened = openEnds(halls), sides = [...opened.halls.flatMap((h) => h.walls), ...opened.library];
  const house = toHouse<T>(rotunda, sides), alone: (T | null)[] = [chapel], open = toOpen<T>([rotunda, alone, house, ...opened.halls.flatMap((h) => [h.ahead, h.behind])], sides, 100).map((x, i) => x ?? all.find((y) => y.id === OUTDOORS[i]) ?? null);
  return { rotunda, chapel: alone[0], ...opened, house, open, missed };
}
