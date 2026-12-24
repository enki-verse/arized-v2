/*
 * The second land, across the clouds to the north: its outline, its hills, its paths and the three bridges to it.
 * Only numbers here, in the island's own coordinates (x east, z south); far.ts builds what is seen.
 */
import * as THREE from "three";
import { BRIDGES, DECK, deckY, onBridge, type P2 } from "./bridges";
import { makeLand } from "./land";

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
/** The house on the hill, turned to face the stairs that climb to it. */
export const HOUSE = { x: -50, z: -200, y: 24, r: 22, turn: Math.atan2(15.5, 16.5) };
/** Vatel's library: an octagon with its door to the south. */
export const LIBRARY = { x: 80, z: -190, y: 12, in: 8.5, out: 9.4, floor: 0.45 };
/** Level clearings with a bench, where more will stand one day. x, z, height, radius of the paving. */
export const CLEARINGS = [{ x: -124, z: -130, y: 7, r: 4.6 }, { x: -172, z: -50, y: 3.5, r: 4.6 }, { x: 98, z: -146, y: 6, r: 4.2 }, { x: 20, z: -198, y: 7.5, r: 4.2 }];

/* ---------- under the paths ---------- */
/** How far the turf is let down beneath the stairs and the ends of the bridges, so that it never shows between the stones. */
export function sunk(x: number, z: number) {
  let d = 0;
  for (const b of BRIDGES) { const [s, o] = onBridge(b, x, z); if (s > -2 && s < b.len + 2) d = Math.max(d, 0.7 * S(-0.6, 0.6, Math.min(DECK + 0.4 - Math.abs(o), b.len - 0.6 - s))); }
  if (Math.hypot(x - HOUSE.x, z - HOUSE.z) < 66) for (let i = 0; i < PATHS[0].pts.length; i += 2) { const [a, b] = PATHS[0].pts[i], r = Math.hypot(a - x, b - z); if (r < 2.2) d = Math.max(d, 0.35 * (1 - S(1.5, 2.2, r))); }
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
  for (const b of BRIDGES) level(b.b[0], b.b[1], b.yb - 0.02, 1.8, 7.5);
  return h;
}

/** A round of paving before the library's door, where two walks meet. */
export const FORECOURT = { x: 80, z: -175.2, r: 2.7 };

/* ---------- paths ---------- */
/** The stairs from the long bridge up to the house, as in Ari's painting "Ouranous". */
const STAIRS: P2[] = [[-8, -150], [-10.5, -156], [-18.5, -164], [-22, -172], [-29.5, -178], [-35.2, -184.2]];
const WALKS: P2[][] = [
  [[-9, -153], [4, -168], [30, -181], [54, -181], [70, -177.5], [80, -176]], // east, to the library
  [[4, -168], [12, -180], [19, -193]], // the clearing south of the hills
  [[95.4, -126], [97, -134], [98, -142]], [[99, -150], [99, -160], [91, -171], [81, -176]], // from the east bridge
  [[69, -178], [60, -196], [42, -208], [18, -217], [-8, -214], [-28.6, -205]], // round the north side to the house
  [[-72, -196], [-86, -178], [-102, -152], [-114, -140], [-121, -134]], // down the west side of the hill
  [[-11, -155], [-34, -148], [-66, -143], [-92, -137], [-120, -131]], // along the south rim
  [[-127, -126], [-146, -106], [-158, -78], [-169, -54]], // south-west along the ridge
  [[-150, -24], [-157, -35], [-169, -47]], [[-176, -52], [-192, -43], [-187, -26], [-172, -20], [-155, -30]], // from the west bridge, and a round of the headland
  [[-63, -218.5], [-80, -236], [-102, -216], [-99, -192], [-90, -172]], // behind the house
];
export const curve = (w: P2[]) => { const c = new THREE.CatmullRomCurve3(w.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal"); return c.getSpacedPoints(Math.round(c.getLength() * 4)).map((p) => [p.x, p.z] as P2); };
export type Path = { pts: P2[]; half: number; stairs: boolean };
/** Every walk as points a quarter of a metre apart. */
export const PATHS: Path[] = [{ pts: curve(STAIRS), half: 1.5, stairs: true }, ...WALKS.map((w) => ({ pts: curve(w), half: 1.2, stairs: false }))];

const CELL = 0.75, REACH = 176, SIDE = Math.ceil((2 * REACH) / CELL) + 1, WIDE = 7;
/** How far each spot is from the edge of the nearest paving, up to WIDE metres. */
const beside = (() => {
  const f = new Float32Array(SIDE * SIDE).fill(WIDE), n = Math.ceil((WIDE + 5) / CELL);
  const stamp = (x: number, z: number, half: number) => {
    const u = (x - MID.x + REACH) / CELL, v = (z - MID.z + REACH) / CELL, ci = Math.round(u), cj = Math.round(v);
    for (let j = Math.max(0, cj - n); j <= Math.min(SIDE - 1, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(SIDE - 1, ci + n); i++) { const d = Math.hypot(i - u, j - v) * CELL - half, k = j * SIDE + i; if (d < f[k]) f[k] = d; }
  };
  for (const p of PATHS) for (let i = 0; i < p.pts.length; i += 2) stamp(p.pts[i][0], p.pts[i][1], p.half);
  for (const c of [...CLEARINGS, FORECOURT]) stamp(c.x, c.z, c.r);
  return f;
})();
export function offPath(x: number, z: number) {
  const u = Math.min(SIDE - 1.001, Math.max(0, (x - MID.x + REACH) / CELL)), v = Math.min(SIDE - 1.001, Math.max(0, (z - MID.z + REACH) / CELL));
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * SIDE + i;
  const d = (beside[k] * (1 - a) + beside[k + 1] * a) * (1 - b) + (beside[k + SIDE] * (1 - a) + beside[k + SIDE + 1] * a) * b;
  return Math.min(d, Math.hypot(x - HOUSE.x, z - HOUSE.z) - HOUSE.r - 0.3, octagon(x - LIBRARY.x, z - LIBRARY.z) - LIBRARY.out - 1.6, Math.max(Math.abs(x - LIBRARY.x) - 2.8, LIBRARY.z - z, z - LIBRARY.z - 13.4));
}
/** Distance from the middle of an octagon measured square to its sides, which face the compass points. */
export const octagon = (x: number, z: number) => { const a = Math.abs(x), b = Math.abs(z); return Math.max(a, b, (a + b) * Math.SQRT1_2); };

/* ---------- floors ---------- */
/** The house stands on five rings of steps. */
export const HOUSE_STEPS = { n: 5, up: 0.17, from: HOUSE.r, run: 0.42 };
/** How far a built floor stands above the ground: the house's steps, the library's. */
function raised(x: number, z: number) {
  const { n, up, from, run } = HOUSE_STEPS, r = Math.hypot(x - HOUSE.x, z - HOUSE.z);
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
  let h: number | null = farEdge(x, z) > 0 ? farGround(x, z) + raised(x, z) : null;
  for (const b of BRIDGES) { const [s, o] = onBridge(b, x, z); if (s >= 0 && s <= b.len && Math.abs(o) < DECK + 0.7) h = Math.max(h ?? -99, deckY(b, s)); }
  return h;
}
