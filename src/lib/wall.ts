/*
 * How paintings sit on a wall, in metres. Shared by Ouranos itself and by the desk, so what Ari arranges is what visitors see.
 */
export type Sized = { w: number; h: number; status?: string };
/** Room for paintings in each kind of place. */
export const ROOM = { rotunda: { w: 2.9, h: 2.7 }, chapel: { w: 2.1, h: 2.1 }, pier: { w: 2.7, h: 3.2 }, wall: { w: 6.42, h: 3.2 }, library: { w: 6, h: 2.2 }, house: { w: 3, h: 3.8 }, open: { w: 1.9, h: 1.85 } };
/** Places in the rotunda; rooms in each hall; places beside the arches as one walks in, and on the way out; the most on one wall. */
export const PLACES = 15, ROOMS = 3, AHEAD = 6, BEHIND = 4, WALL_MOST = 24;
/** The four walls of Vatel's library, as sides of its octagon counted from the door towards the east. */
export const LIBRARY_WALLS = [5, 3, 1, 7];
/** Places in the great room of the house on the hill, one large painting each, counted round from the door. */
export const HOUSE_PLACES = 6;
/**
 * Places out in the open: five shelters by the paths, then the four walls of the pavilion, then eight small ones side by side in the cloister,
 * then eight down in the caverns and nine among the plants of the glasshouse, and last a ninth in the caverns, which came later (OUTSIDE in scripts/ouranos/garden-map.ts).
 */
export const OPEN_PLACES = 35;
/** The first of the small ones, and how large a painting may be there; the first in the caverns, and in the glasshouse; the first of those that came later, kept at the end so that exhibitions already saved stay as they are. */
export const SMALL_FROM = 9, SMALL_ROOM = { w: 0.42, h: 0.62 }, CAVE_FROM = 17, GLASS_FROM = 25, LATER_FROM = 34;
/** How large a painting may be in one of the places in the open. */
export const openRoom = (i: number) => (i >= SMALL_FROM && i < CAVE_FROM ? SMALL_ROOM : ROOM.open);

type Wall<T> = { room: number; side: 1 | -1; group: boolean; set: T[] };
type Hall<T> = { ahead: (T | null)[]; behind: (T | null)[]; walls: Wall<T>[] };
/** A hall as it was when it had four rooms and a far wall. */
export type LongHall<T> = Hall<T> & { end: T | null };
/**
 * The halls once had four rooms each. The east hall's last room and the west hall's first became terraces at their far ends;
 * what hung in those two, and on the far walls, hangs in Vatel's library.
 */
export function openEnds<T>([east, west]: LongHall<T>[]) {
  const from = (h: Hall<T>, room: number) => ([1, -1] as const).map((side) => { const w = h.walls.find((x) => x.room === room && x.side === side); return { group: !!w?.group, set: [...(w?.set ?? [])] }; });
  const library = [...from(east, 3), ...from(west, 0)], pad = (v: (T | null)[], n: number) => Array.from({ length: n }, (_, i) => v[i] ?? null), a = pad(west.ahead, 6), b = pad(west.behind, 6);
  for (const x of [east.end, west.end, ...pad(east.behind, 6).slice(4), ...b.slice(0, 2)]) {
    if (x === null) continue;
    const row = library.filter((w) => !w.group).reverse().sort((p, q) => p.set.length - q.set.length)[0] ?? library[3]; // into the middle of the emptiest row
    row.set.splice(row.set.length >> 1, 0, x);
  }
  const halls: Hall<T>[] = [
    { ahead: pad(east.ahead, 6), behind: pad(east.behind, 6).slice(0, 4), walls: east.walls.filter((w) => w.room < 3) },
    { ahead: [...a.slice(2), ...a.slice(0, 2)], behind: b.slice(2), walls: west.walls.filter((w) => w.room > 0).map((w) => ({ ...w, room: w.room - 1 })) },
  ];
  return { halls, library };
}

/** The centre of a painting hung by itself or in a row, above the floor. */
export const mid = (h: number) => Math.max(1.55, h / 2 + 0.5);
export type Spot<T> = { w: T; x: number; y: number };

/** One wall: where each painting's centre is, measured from the middle of the wall and up from the floor. */
export function hangWall<T extends Sized>(set: T[], group: boolean, most = ROOM.wall.w): { spots: Spot<T>[]; wide: number; tall: number } {
  const spots: Spot<T>[] = [];
  if (!set.length) return { spots, wide: 0, tall: 0 };
  const done = (wide: number) => ({ spots, wide, tall: Math.max(...spots.map((s) => s.y + s.w.h / 2)) });
  if (group) {
    // a close hang: columns of small works round the ones for sale, which sit in the middle at eye height
    const GAP = 0.17, tall = (c: T[]) => c.reduce((t, w) => t + w.h + GAP, -GAP), widest = (c: T[]) => Math.max(...c.map((w) => w.w));
    const small = (w: T) => Math.max(w.w, w.h) <= 0.52, sale = set.filter((w) => w.status === "available" && small(w)), ends = set.filter((w) => !small(w));
    const heart: T[] = []; for (const w of sale) if (!heart.length || tall(heart) + GAP + w.h <= 1.6) heart.push(w); // never a column taller than people can look at
    const rest = set.filter((w) => small(w) && !heart.includes(w)), deep = Math.max(1.2, tall(heart)), columns: T[][] = [];
    for (const w of rest) { const c = columns.at(-1); if (c && tall(c) + GAP + w.h <= deep + 0.06) c.push(w); else columns.push([w]); }
    if (heart.length) columns.splice(Math.floor(columns.length / 2), 0, heart);
    ends.forEach((w, i) => (i % 2 ? columns.push([w]) : columns.unshift([w]))); // larger works close the group at each end
    const wide = columns.reduce((t, c) => t + widest(c) + GAP, -GAP);
    let x = -wide / 2;
    for (const c of columns) {
      const cw = widest(c); let y = Math.max(1.6, tall(c) / 2 + 0.5) + tall(c) / 2;
      for (const w of c) { spots.push({ w, x: x + cw / 2, y: y - w.h / 2 }); y -= w.h + GAP; }
      x += cw + GAP;
    }
    return done(wide);
  }
  const sum = set.reduce((t, w) => t + w.w, 0), gap = Math.max(0.12, Math.min(0.42, (most - sum) / Math.max(1, set.length - 1))), wide = sum + gap * (set.length - 1);
  let x = -wide / 2;
  for (const w of set) { spots.push({ w, x: x + w.w / 2, y: mid(w.h) }); x += w.w + gap; }
  return done(wide);
}
export const fits = (s: { wide: number; tall: number }, room = ROOM.wall) => s.wide <= room.w + 0.005 && s.tall <= room.h + 0.6;
/** The widest in the middle, the others to either side of it. */
export function centred<T extends { w: number; h: number }>(set: T[]) {
  const row: T[] = [];
  [...set].sort((a, b) => b.w * b.h - a.w * a.h).forEach((w, i) => (i % 2 ? row.push(w) : row.unshift(w)));
  return row;
}

/**
 * Paintings for the great room of the house on the hill, taken from where they hung before it was open: two of the greatest canvases from
 * beside the rotunda's door, facing whoever comes in, and the four largest from the side walls. The next two fill the rotunda's gaps.
 */
export function toHouse<T extends { id: string; w: number; h: number }>(rotunda: (T | null)[], sides: { group: boolean; set: T[] }[]): (T | null)[] {
  const single = sides.filter((s) => !s.group), taken = single.flatMap((s) => s.set).sort((a, b) => b.w * b.h - a.w * a.h || a.id.localeCompare(b.id)).slice(0, HOUSE_PLACES);
  for (const s of single) s.set = s.set.filter((x) => !taken.includes(x));
  const [a, b, c, d, e, f] = taken, house = [a, b, rotunda[0], rotunda[2], c, d].map((x) => x ?? null);
  rotunda[0] = e ?? null; rotunda[2] = f ?? null;
  return house;
}

/**
 * The families that went out of doors, in the order of their places: the wanderers in the shelters, the works from Nyseion in the pavilion,
 * the dreamers in the cloister, the caverns (Xanadu and the iron egg mountains) down in the caverns, and Life World in the glasshouse; then "Initiate", in the caverns.
 */
export const OUTDOORS = ["wanderer-in-the-ouranous-gardens", "wanderer", "red-wanderer", "wanderer-in-the-mist", "wanderer-in-arcadia", "nyseion-1", "nyseion-2", "nyseion-3", "improv-dance-on-nyseion-76-x-61cm", ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `dreamer-${n}`),
  "through-caverns-measureless-to-man-down-to-a-sunless-sea", "iron-egg-mountains-near-the-entrance-to-yrya-s-cave-", "caverns-measureless-to-man", "where-alph-the-sacred-river-ran", "milk-of-paradise", "xanadu", "hunting-for-yrya-in-the-iron-egg-mountains", "elstir-on-a-sojourn-through-the-dark-rocky-caverns",
  "life-world", "life-world-wet-ware-mushroom-computer", "cloud-sinus-biosphere-layer-on-life-world", "keep-on-floating-on-outermost-layer-consisting-of-cloud-spaceships-on-life-world", "we-all-eat-each-other-continually-cloud-spaceship-production-beneath-outermost-layer-on-life-world", "homunculus-crossing-the-alps-on-life-world",
  "adapa-lived-here-on-life-world", "cloud-spaceships-on-life-world", "the-dangers-of-finally-finding-yourself-on-a-plane-of-unknowing-a-melting-jelly-the-giants-that-helped-construct-utopia-and-roam-on-life-world-are-born-from-eggs-that-are-scattered-through-the-galaxy",
  "initiate"];
/**
 * Paintings for the places in the open, taken from where they hung before those were there. A place for one painting that is left empty
 * gets the largest that fits it from the fullest side wall. `metre`: what a metre is in the sizes given.
 */
export function toOpen<T extends { id: string; w: number; h: number }>(singles: (T | null)[][], sides: { group: boolean; set: T[] }[], metre = 1, from = 0): (T | null)[] {
  const out: (T | null)[] = Array(OPEN_PLACES).fill(null), take = (x: T | null) => { const i = x ? OUTDOORS.indexOf(x.id) : -1; if (i >= from) out[i] = x; return i >= from; };
  for (const s of sides) s.set = s.set.filter((x) => !take(x));
  for (const row of singles) row.forEach((x, i) => {
    if (!take(x)) return;
    const from = sides.filter((s) => !s.group && s.set.length > 1).sort((a, b) => b.set.length - a.set.length)[0], best = from && [...from.set].filter((y) => y.w <= 1.3 * metre && y.h <= 1.9 * metre).sort((a, b) => b.w * b.h - a.w * a.h || a.id.localeCompare(b.id))[0];
    row[i] = best ?? null; if (best) from.set = from.set.filter((y) => y !== best);
  });
  return out;
}
