/*
 * The second land, across the clouds to the north: its outline, its hills, its paths and the three bridges to it.
 * Only numbers here, in the island's own coordinates (x east, z south); far.ts builds what is seen.
 */
import * as THREE from "three";
import { BRIDGES, deckY, LIBRARY, onBridge, type P2 } from "./bridges";
import { byStream, MAZE, NEW_WALKS, onSpan, PAVILION, SHELTERS, SPAN, spanTop, inShelter, TELESCOPE, terraced } from "./garden-map";
import { makeLand } from "./land";
import { placed, stands } from "./places-map";
import { caveFloor } from "./below-map";
import { GREAT, HOUSE, HOUSE_STEPS, inHouse, offWing } from "./house-map";
export { GREAT, HOUSE, HOUSE_STEPS, inHouse };

const S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A straight climb from 0 to 1 with its two ends eased, so that no part of it is much steeper than the rest. */
const climb = (t: number, k = 0.12) => { const soft = (v: number) => (v <= -k ? 0 : v >= k ? v : (v + k) ** 2 / (4 * k)); return soft(t) - soft(t - 1); };

/** The land is made in a square of its own around this point. */
export const MID = { x: -42, z: -130 };
/** Its outline: round lobes run together. x, z, radius. */
const LOBES = [[-48, -197, 60], [-122, -132, 40], [-168, -52, 36], [78, -180, 42], [16, -198, 26], [-150, -92, 26], [100, -146, 26]];
function shape(x: number, z: number) {
  let d = 1e9;
  for (const [cx, cz, r] of LOBES) {
    const lx = x - (cx - MID.x), lz = z - (cz - MID.z), a = Math.atan2(lx, lz), q = Math.hypot(lx, lz) - r * (1 + 0.05 * Math.sin(3 * a + cx) + 0.045 * Math.sin(5 * a + cz) + 0.02 * Math.sin(11 * a));
    const k = 16, m = Math.max(0, k - Math.abs(d - q)) / k;
    d = Math.min(d, q) - m * m * k * 0.25;
  }
  return d + 1.3 * Math.sin(x * 0.19 + z * 0.12) + 1.1 * Math.sin(z * 0.27 - x * 0.11);
}
export const land = makeLand(shape, 176, [-6, -10]);
export const farEdge = (x: number, z: number) => land.edge(x - MID.x, z - MID.z);

/* ---------- places ---------- */
/** Level clearings with a bench, where more will stand one day. x, z, height, radius of the paving. */
export const CLEARINGS = [{ x: -124, z: -130, y: 7, r: 4.6 }, { x: -172, z: -50, y: 3.5, r: 4.6 }, { x: 98, z: -146, y: 6, r: 4.2 }, { x: 20, z: -198, y: 7.5, r: 4.2 }];

/** A pond in the hollow between the hill and the library, large enough to row on. x, z, the height of its water, and how far it reaches east and west (rx), north and south (rz), before the shore wanders. */
export const POND = { x: 44, z: -194.5, y: 3.95, rx: 14.5, rz: 9 };
/** Metres from the pond's shore, negative in the water. Close to the shore it is exact enough to plant by. */
export const shore = (x: number, z: number) => {
  const u = (x - POND.x) / POND.rx, v = (z - POND.z) / POND.rz, q = Math.hypot(u, v) || 1e-6, a = Math.atan2(u, v);
  return (q - 1 - 0.08 * Math.sin(2 * a + 0.6) - 0.07 * Math.sin(3 * a + 2) - 0.025 * Math.sin(7 * a)) * q / Math.hypot(u / POND.rx, v / POND.rz);
};
/** A weeping willow on its north bank: the turn is where it leans, out over the water. */
export const WILLOW = { x: 51, z: -204.4, s: 1.22, turn: 2.2 };
/** A little landing stage on the side of the pond that looks across the water to the library: which way from the middle, how long, half its width, and its height. */
export const JETTY = { turn: -1.68, long: 6.2, half: 0.85, y: POND.y + 0.3, back: 15.6 };
/** Where a point stands on it: metres out from its foot, and to the side. */
export const jettyAt = (x: number, z: number) => { const u = Math.sin(JETTY.turn), v = Math.cos(JETTY.turn), a = x - POND.x, b = z - POND.z; return [JETTY.back - a * u - b * v, a * v - b * u]; };
export const onJetty = (x: number, z: number, pad = 0) => { const [s, o] = jettyAt(x, z); return s > -pad && s < JETTY.long + pad && Math.abs(o) < JETTY.half + pad; };
/** A clearing in the pine wood, off the path. */
export const GLADE = { x: -106, z: -205, r: 1.7 };

/* ---------- under the paths ---------- */
/** How far the turf is let down beneath the stairs and the ends of the bridges, so that it never shows between the stones. */
export function sunk(x: number, z: number) {
  let d = 0;
  for (const b of BRIDGES) { const [s, o] = onBridge(b, x, z); if (s > -2 && s < b.len + 2) d = Math.max(d, 0.7 * S(-0.6, 0.6, Math.min(b.half + 0.4 - Math.abs(o), b.len - 0.6 - s))); }
  if (Math.hypot(x - HOUSE.x, z - HOUSE.z) < 66) for (const { pts, half, stairs } of PATHS) if (stairs) for (let i = 0; i < pts.length; i += 2) { const [a, b] = pts[i], r = Math.hypot(a - x, b - z); if (r < half + 0.7) d = Math.max(d, 0.35 * (1 - S(half, half + 0.7, r))); }
  return d;
}

/* ---------- hills ---------- */
export function farGround(x: number, z: number) {
  let h = 5 + 1.1 * Math.sin(x * 0.07 + 2) * Math.cos(z * 0.06) + 0.35 * Math.sin(x * 0.19) * Math.sin(z * 0.17 + 1);
  const dh = Math.hypot(x - HOUSE.x, z - HOUSE.z);
  h += (HOUSE.y - h) * climb((63 - dh) / (63 - HOUSE.r - 1));
  const level = (px: number, pz: number, y: number, r0: number, r1: number) => { const d = Math.hypot(x - px, z - pz); if (d < r1) h += (y - h) * (1 - S(r0, r1, d)); };
  level(LIBRARY.x, LIBRARY.z, LIBRARY.y, 14.5, 38);
  for (const c of CLEARINGS) level(c.x, c.z, c.y, c.r + 2.5, 22);
  for (const b of BRIDGES) {
    level(b.b[0], b.b[1], b.yb - 0.02, 1.8, 7.5);
    // the turf stays under the last planks
    if (Math.hypot(x - b.b[0], z - b.b[1]) < 6) { const s = (x - b.a[0]) * b.dx + (z - b.a[1]) * b.dz, o = Math.abs((x - b.a[0]) * b.dz - (z - b.a[1]) * b.dx); if (s < b.len) h += (Math.min(h, deckY(b, s) - 0.05) - h) * (1 - S(b.half + 0.1, b.half + 1, o)); }
  }
  h = terraced(x, z, h);
  level(MAZE.x, MAZE.z, MAZE.y, MAZE.r + 1.6, MAZE.r + 5.5); level(PAVILION.x, PAVILION.z, PAVILION.y, PAVILION.r + 0.8, PAVILION.r + 5);
  h = placed(x, z, h);
  for (const s of SHELTERS) if (Math.abs(x - s.x) < 6 && Math.abs(z - s.z) < 6) level(s.x, s.z, s.y, 2, 4.6);
  if (Math.abs(x - POND.x) < 34 && Math.abs(z - POND.z) < 28) { const w = shore(x, z); h += (POND.y + 0.2 - h) * (1 - S(1, 14, w)); h -= 0.2 * (1 - S(0, 1.4, w)) + 0.5 * (1 - S(-3.4, 0.3, w)) + 0.2 * (1 - S(-7, -3, w)); }
  { const [o, y] = byStream(x, z); if (o < 7) { const dry = S(0.4, 3, shore(x, z)); h += (y + 0.26 - h) * (1 - S(1.6, 7, o)) * dry; h -= (0.2 * (1 - S(0.9, 1.7, o)) + 0.42 * (1 - S(0.15, 1.15, o))) * S(-2.5, 0.5, shore(x, z)); } }
  return h;
}

/** A round of paving before the library's door, where two walks meet. */
export const FORECOURT = { x: 80, z: -175.2, r: 2.7 };

/* ---------- paths ---------- */
/** The stairs from the long bridge up to the house, as in Ari's painting "Ouranous". */
const STAIRS: P2[] = [[-7.8, -150], [-10.5, -156], [-18.5, -164], [-22, -172], [-29.5, -178], [-35.2, -184.2]];
const WALKS: P2[][] = [
  [[-9, -153], [4, -168], [30, -181], [54, -181], [70, -177.5], [80, -176]], // east, to the library
  [[4, -168], [12, -180], [19, -193]], // the clearing south of the hills
  [[95.1, -123.9], [96.8, -133], [98, -142]], [[99, -150], [99, -160], [91, -171], [81, -176]], // from the east bridge
  [[69, -178], [66.5, -196], [57, -207], [42, -209.6], [18, -217], [-8, -214], [-28.6, -205]], // round the north side to the house
  [[-72, -196], [-86, -178], [-102, -152], [-114, -140], [-121, -134]], // down the west side of the hill
  [[-11, -155], [-34, -148], [-66, -143], [-92, -137], [-120, -131]], // along the south rim
  [[-127, -126], [-146, -106], [-158, -78], [-169, -54]], // south-west along the ridge
  [[-147.2, -19.8], [-150.4, -25], [-157, -35], [-169, -47]], [[-176, -52], [-192, -43], [-187, -26], [-172, -20], [-155, -30]], // from the west bridge, and a round of the headland
  [[-63, -218.5], [-80, -236], [-102, -216], [-99, -192], [-90, -172]], // behind the house
  [[23.4, -197.6], [25.6, -197], [29.6, -196.2]], // from the clearing to the pond
];
export const curve = (w: P2[]) => { const c = new THREE.CatmullRomCurve3(w.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal"); return c.getSpacedPoints(Math.round(c.getLength() * 4)).map((p) => [p.x, p.z] as P2); };
/** `later`: it came with the garden, when the trees had already been planted. */
export type Path = { pts: P2[]; half: number; stairs: boolean; dirt: boolean; later?: boolean };
/** Every walk as points a quarter of a metre apart. Stone leads from the chapel's bridge and the eastern one to the library; the rest is worn into the turf by feet. */
export const PATHS: Path[] = [{ pts: curve(STAIRS), half: 1.5, stairs: true, dirt: false }, ...WALKS.map((w, i) => ({ pts: curve(w), half: i < 4 && i !== 1 ? 1.2 : 0.85, stairs: false, dirt: i > 3 || i === 1 })), ...NEW_WALKS.map((w) => ({ pts: curve(w.pts), half: w.half, stairs: !!w.stairs, dirt: !w.stairs, later: true }))];

const CELL = 0.75, REACH = 176, SIDE = Math.ceil((2 * REACH) / CELL) + 1, WIDE = 7;
/** How far each spot is from the edge of the nearest of these paths and rounds, up to WIDE metres. */
function beside(paths: Path[], rounds: { x: number; z: number; r: number }[]) {
  const f = new Float32Array(SIDE * SIDE).fill(WIDE), n = Math.ceil((WIDE + 5) / CELL);
  const stamp = (x: number, z: number, half: number) => {
    const u = (x - MID.x + REACH) / CELL, v = (z - MID.z + REACH) / CELL, ci = Math.round(u), cj = Math.round(v);
    for (let j = Math.max(0, cj - n); j <= Math.min(SIDE - 1, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(SIDE - 1, ci + n); i++) { const d = Math.hypot(i - u, j - v) * CELL - half, k = j * SIDE + i; if (d < f[k]) f[k] = d; }
  };
  for (const p of paths) for (let i = 0; i < p.pts.length; i += 2) stamp(p.pts[i][0], p.pts[i][1], p.half);
  for (const c of rounds) stamp(c.x, c.z, c.r);
  return (x: number, z: number) => {
    const u = Math.min(SIDE - 1.001, Math.max(0, (x - MID.x + REACH) / CELL)), v = Math.min(SIDE - 1.001, Math.max(0, (z - MID.z + REACH) / CELL));
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * SIDE + i;
    return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + SIDE] * (1 - a) + f[k + SIDE + 1] * a) * b;
  };
}
const paving = beside(PATHS.filter((p) => !p.dirt), [...CLEARINGS, FORECOURT, TELESCOPE]);
/** Metres from the nearest worn path, negative on it. */
export const offDirt = beside(PATHS.filter((p) => p.dirt), []);
/** Metres from the nearest paving or floor, negative on it. */
export const offStone = (x: number, z: number) => Math.min(paving(x, z), built(x, z));
const built = (x: number, z: number) => Math.min(Math.hypot(x - HOUSE.x, z - HOUSE.z) - HOUSE.r - 0.3, octagon(x - LIBRARY.x, z - LIBRARY.z) - LIBRARY.out - 1.6, Math.max(Math.abs(x - LIBRARY.x) - 2.8, LIBRARY.z - z, z - LIBRARY.z - 13.4));
export const offPath = (x: number, z: number) => Math.min(offStone(x, z), offDirt(x, z));
/** The same as it was before the garden came: the trees were planted by it, and stand where they stood. */
export function offOldPath() {
  const old = PATHS.filter((p) => !p.later), stone = beside(old.filter((p) => !p.dirt), [...CLEARINGS, FORECOURT]), dirt = beside(old.filter((p) => p.dirt), []);
  return (x: number, z: number) => Math.min(stone(x, z), dirt(x, z), built(x, z));
}
/** Distance from the middle of an octagon measured square to its sides, which face the compass points. */
export const octagon = (x: number, z: number) => { const a = Math.abs(x), b = Math.abs(z); return Math.max(a, b, (a + b) * Math.SQRT1_2); };

/* ---------- country ---------- */
/**
 * The land is not the same all over: each kind of country lies in a few rounds that run into each other and into the open meadow.
 * x, z, radius. What grows in each is in far.ts and wild.ts.
 */
const COUNTRY = {
  /** Umbrella pines over fern and fallen needles, behind the house. */
  wood: [[-94, -208, 36], [-76, -240, 24], [-28, -232, 20]],
  /** Reeds, irises and long grass around the pond. */
  wet: [[44, -194.5, 25], [54, -207, 14]],
  /** The dry ridge: pale stones, lavender and thyme. */
  scrub: [[-148, -96, 33], [-130, -120, 24]],
  /** The western headland, open to the wind: short turf, no trees, and flowers. */
  heath: [[-172, -44, 38], [-150, -24, 18]],
  /** Violet trees in blossom, around and behind the library. */
  blossom: [[101, -152, 27], [84, -211, 17], [104, -184, 16]],
  /** Old olives and poppies along the southern rim. */
  grove: [[-74, -146, 34], [-32, -146, 16]],
} satisfies Record<string, [number, number, number][]>;
export type Country = keyof typeof COUNTRY;
export const COUNTRIES = Object.keys(COUNTRY) as Country[];
/** How much a place belongs to a kind of country, from 0 to 1. The borders wander. */
export function country(kind: Country, x: number, z: number) {
  const u = x + 4.5 * Math.sin(z * 0.09 + 1) + 2 * Math.sin(z * 0.27 + x * 0.05), v = z + 4.5 * Math.sin(x * 0.08 + 2) + 2 * Math.sin(x * 0.24 - z * 0.06);
  let w = 0; for (const [cx, cz, r] of COUNTRY[kind]) { const d = Math.hypot(u - cx, v - cz); if (d < r) w = Math.max(w, 1 - S(0.72, 1, d / r)); }
  return w;
}

/* ---------- floors ---------- */
function houseFloor(x: number, z: number) {
  const [lx, lz] = inHouse(x, z), r = Math.hypot(lx, lz), G = GREAT;
  if (r < G.wall + 0.3 || (Math.abs(lx) < G.door + 0.1 && lz > 0) || r > 15) return G.floor;
  const a = (Math.atan2(lx, lz) + 2 * Math.PI) % (2 * Math.PI);
  if (a > G.head && a < G.end + 0.1) return G.balcony;
  return a > G.from - 0.05 && a <= G.head ? G.floor + (G.balcony - G.floor) * Math.max(0, (a - G.foot) / (G.head - G.foot)) : G.floor;
}
/** How far a built floor stands above the ground: the house's steps, the library's, the landing stage. */
function raised(x: number, z: number) {
  if (onJetty(x, z)) return Math.max(0, JETTY.y - farGround(x, z)) * Math.min(1, Math.max(0, jettyAt(x, z)[0] / 0.5));
  if (Math.abs(x - SPAN.x) < 4 && Math.abs(z - SPAN.z) < 4) { const [v, u] = onSpan(x, z); if (Math.abs(v) < SPAN.long && Math.abs(u) < SPAN.half) return Math.max(0, spanTop(v) - farGround(x, z)); }
  if (Math.abs(x - PAVILION.x) < 6 && Math.abs(z - PAVILION.z) < 6) { const u = x - PAVILION.x, v = z - PAVILION.z, c = Math.cos(PAVILION.turn), s = Math.sin(PAVILION.turn), o = octagon(u * c - v * s, u * s + v * c); return PAVILION.up * Math.min(1, Math.max(0, (PAVILION.r + 0.75 - o) / 0.5)); }
  for (let i = 0; i < SHELTERS.length; i++) { const q = SHELTERS[i]; if (Math.abs(x - q.x) > 3 || Math.abs(z - q.z) > 3) continue; const [u, v] = inShelter(i, x, z); return q.up * Math.min(1, Math.max(0, (Math.min(q.w / 2 + 0.2 - Math.abs(u), q.d / 2 + 0.2 - Math.abs(v))) / 0.25)); }
  const place = stands(x, z); if (place) return place;
  const { n, up, from, run } = HOUSE_STEPS, r = Math.hypot(x - HOUSE.x, z - HOUSE.z);
  if (r < 17) return houseFloor(x, z);
  if (r < 34 && offWing(x, z) < 0) return HOUSE.y + GREAT.floor - farGround(x, z);
  if (r < from) return n * up * Math.min(1, (from - r) / (n * run));
  const lx = x - LIBRARY.x, lz = z - LIBRARY.z;
  if (Math.abs(lx) < 12 && Math.abs(lz) < 15) {
    if (octagon(lx, lz) < LIBRARY.out) return LIBRARY.floor;
    if (lz > 0 && Math.abs(lx) < 2.2) return LIBRARY.floor * Math.min(1, Math.max(0, (LIBRARY.out + 2.9 - lz) / 1.2)); // the porch and its steps
  }
  return 0;
}
/** Where someone stands on this land or on a bridge, or null in the air. */
export function farFloor(x: number, z: number) {
  const cave = caveFloor(x, z); if (cave !== null) return cave; // down through the rock: in the air beside the cliff, where nobody else walks
  let h: number | null = farEdge(x, z) > 0 ? farGround(x, z) + raised(x, z) : null;
  for (const b of BRIDGES) { const [s, o] = onBridge(b, x, z); if (Math.abs(o) >= b.half + 0.85) continue; if (s >= 0 && s <= b.len) h = Math.max(h ?? -99, deckY(b, s)); else if (h === null && s > -2.1 && s < b.len + 2.1) h = s < 0 ? b.ya : b.yb; } // the last step onto the cliff holds as well, also where the rim curves away beside it
  return h;
}

/** The corn-gold slope either side of the stairs, from Ari's painting "Ouranous". */
const front = (x: number, z: number) => Math.cos(Math.atan2(x - HOUSE.x, z - HOUSE.z) - HOUSE.turn); // 1 straight before the house, down the stairs
export const gold = (x: number, z: number) => S(0.55, 0.86, front(x, z)) * (1 - S(44, 56, Math.hypot(x - HOUSE.x, z - HOUSE.z))) * S(23, 27, Math.hypot(x - HOUSE.x, z - HOUSE.z));
