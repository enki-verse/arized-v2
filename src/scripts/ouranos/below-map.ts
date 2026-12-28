/*
 * Round four, in numbers only: the caverns that go down through the rock to a balcony beneath the second land, the glasshouse among the
 * violet trees, and the quiet courtyard with its one old tree. places-map.ts asks these for the shape of the ground; caverns.ts,
 * glasshouse.ts and courtyard.ts build them.
 */
type P2 = [number, number];
const S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const within = (p: { x: number; z: number; turn: number }, x: number, z: number): P2 => { const u = x - p.x, v = z - p.z, c = Math.cos(p.turn), n = Math.sin(p.turn); return [u * c - v * n, u * n + v * c]; };
const outOf = (p: { x: number; z: number; turn: number }, u: number, v: number): P2 => { const c = Math.cos(p.turn), n = Math.sin(p.turn); return [p.x + u * c + v * n, p.z - u * n + v * c]; };

/* ---------- the caverns ---------- */
/**
 * They lie wholly under the second land, at the edge of the dry country: an open stair cut down into the ground between walls of dressed
 * stone, a doorway at its foot, a landing, a long stair down through the rock, a hall under the turf, and a balcony where the hall comes
 * out through the cliff. Over them the cliff top is left to a thicket of scrub, so nobody walks over them. Their own measure: `u` along the
 * rim towards the north-east, `v` out towards the clouds; heights are the world's. `top` is the grass at the head of the open stair, `mid`
 * the landing, `low` the hall.
 */
export const CAVE = { x: -95.85, z: -116.37, t: [0.541, -0.841] as P2, n: [0.841, 0.541] as P2, top: 5.95, mid: 2.3, low: -1.2 };
/** The open stair down into the ground: its head on the grass, the face where it goes in under the turf, its foot at the landing; walls `wall` from the middle. */
export const WELL = { head: -7.6, face: -0.6, foot: 0.75, half: 1.05, wall: 1.42 };
/** From the world into the caverns' measure, and back. */
export const inCave = (x: number, z: number): P2 => { const a = x - CAVE.x, b = z - CAVE.z; return [a * CAVE.t[0] + b * CAVE.t[1], a * CAVE.n[0] + b * CAVE.n[1]]; };
export const outOfCave = (u: number, v: number): P2 => [CAVE.x + u * CAVE.t[0] + v * CAVE.n[0], CAVE.z + u * CAVE.t[1] + v * CAVE.n[1]];
/** How far out the rim lies at each `u` (measured from the island's outline). */
const RIM: P2[] = ([[-5.6, -0.26], [-2.8, -0.03], [0, 0], [2.8, 0.04], [5.6, 0.24], [8.4, 0.61], [11.1, 1.04], [13.9, 1.32], [16.7, 1.41], [19.5, 1.16], [22.2, 0.54], [25, -0.05], [27.7, 0.2]] as P2[]).map(([u, v]) => [u, v + 9] as P2);
export function rimV(u: number) {
  if (u <= RIM[0][0]) return RIM[0][1]; for (let i = 1; i < RIM.length; i++) if (u <= RIM[i][0]) { const [a, p] = RIM[i - 1], [b, q] = RIM[i]; return p + ((u - a) / (b - a)) * (q - p); }
  return RIM[RIM.length - 1][1];
}
/** The parts one walks: the way in through the doorway, the landing over the drop, the stair, the hall of paintings, the balcony. */
export const CAVE_PARTS = {
  door: { u0: -1.05, u1: 1.05, v0: -9.6, v1: 1.5 },
  landing: { u0: -1.05, u1: 1.7, v0: 0.75, v1: 2.85 },
  stair: { u0: 1.6, u1: 13.4, half: 1.05 },
  hall: { u0: 13.2, u1: 25.4, v0: 2.35, v1: 7.6 },
  balcony: { u0: 17, u1: 22, v0: 7.4, v1: 10.6 },
};
/** The middle of the stair across, at each `u`: it keeps to the cliff as the rim bends out. */
export const stairMid = (u: number) => 1.8 + 0.085 * Math.min(13.4, Math.max(0, u));
const P = CAVE_PARTS;
const box = (u: number, v: number, b: { u0: number; u1: number; v0: number; v1: number }) => Math.min(u - b.u0, b.u1 - u, v - b.v0, b.v1 - v);
/** Metres inside the caverns' floor, negative outside. */
export function caveDepth(x: number, z: number) {
  const a = x - CAVE.x, b = z - CAVE.z; if (a * a + b * b > 900) return -30;
  const [u, v] = inCave(x, z);
  // each part runs a little into the next, so that where two meet the way is as wide as either
  return Math.max(box(u, v, { ...P.door, v1: P.landing.v1 }), box(u, v, P.landing), Math.min(u - P.stair.u0 + 0.8, P.stair.u1 + 0.8 - u, P.stair.half - Math.abs(v - stairMid(u))), box(u, v, P.hall), box(u, v, { ...P.balcony, v0: P.hall.v0 }));
}
/** The height of the floor at a place in the caverns' measure: level at the door, down the stair, level again below. */
export function caveFloorAt(u: number, v: number) {
  if (u < P.stair.u0) return v < WELL.foot ? CAVE.top - (Math.min(WELL.foot, Math.max(WELL.head, v)) - WELL.head) * ((CAVE.top - CAVE.mid) / (WELL.foot - WELL.head)) : CAVE.mid;
  if (u < P.stair.u1) return CAVE.mid - ((u - P.stair.u0) / (P.stair.u1 - P.stair.u0)) * (CAVE.mid - CAVE.low);
  return CAVE.low;
}
/** Where someone stands there, or null outside. */
export function caveFloor(x: number, z: number) {
  if (caveDepth(x, z) < -0.45) return null;
  const [u, v] = inCave(x, z); return caveFloorAt(u, v);
}
/** As the edge of the land: the walker keeps a little way off the rock. */
export const caveEdge = (x: number, z: number) => caveDepth(x, z) + 0.75;
/** Where the hall comes out through the cliff, the cliff stands flat at this `v`, so that the opening has a clean face to be cut from. */
export const CAVE_FACE = 8.9;
/** How much further back the cliff steps there, given how far back it stands already (`back`, from the rim point at x, z). */
export function caveHollow(x: number, y: number, z: number, back: number) {
  const [u, vr] = inCave(x, z); if (u < 13 || u > 26 || y > CAVE.low + 6 || y < CAVE.low - 3) return 0;
  const k = S(14.2, 16.4, u) * (1 - S(22.6, 24.8, u)) * S(CAVE.low - 2.6, CAVE.low - 1, y) * (1 - S(CAVE.low + 4, CAVE.low + 5.6, y));
  return Math.max(0, vr - back - CAVE_FACE) * k;
}
/** Inside the opening in that face, where the cliff is taken away. */
export function caveMouth(x: number, y: number, z: number) {
  const [u, v] = inCave(x, z); if (v < CAVE_FACE - 1.5) return false;
  const s = u - 19.5, h = y - CAVE.low; return h > -0.25 && (h < 2.0 ? Math.abs(s) < 2.3 : Math.hypot(s / 2.3, (h - 2.0) / 1.3) < 1);
}
/** The cliff top over them, left to scrub: metres inside it (negative outside). Nobody walks there, so nobody walks over the caverns. */
export function thicketIn(u: number, v: number) { return Math.min(u + 3.8, 27.6 - u, v - WELL.face + 0.2, rimV(u) + 0.6 - v); }
/** The open stair, with its walls: metres inside, negative outside. */
export const wellIn = (u: number, v: number) => Math.min(WELL.wall + 0.75 - Math.abs(u), v - WELL.head + 0.3, WELL.face + 0.05 - v);
/** Inside the thicket or the open stair, in the world. */
export const overCaves = (x: number, z: number) => { const a = x - CAVE.x, b = z - CAVE.z; if (a * a + b * b > 1100) return -30; const [u, v] = inCave(x, z); return Math.max(thicketIn(u, v), wellIn(u, v)); };
/** As the edge of the land there: only the caverns' own ways can be walked, down the middle of the open stair. */
export const thicketEdge = (x: number, z: number) => {
  if (overCaves(x, z) <= 0) return null; const [u, v] = inCave(x, z);
  return v < WELL.face && v > WELL.head - 0.3 && Math.abs(u) < WELL.wall + 0.6 ? 1.95 - Math.abs(u) : caveEdge(x, z); // down the open stair one may walk a hand from its walls
};
/** Open to the sky over the stair, where the turf is cut away. */
export const wellOpen = (x: number, z: number) => { const [u, v] = inCave(x, z); return Math.abs(u) < WELL.wall && v > WELL.head && v < WELL.face + 0.05; };

/* ---------- the glasshouse ---------- */
/** Long from east to west, its door to the west. `w` across, `d` from the door inwards; walls of brick to `sill`, then glass to `eave`, a round roof to `ridge`. */
export const GLASSHOUSE = { x: 112, z: -150, y: 6.05, turn: -Math.PI / 2, w: 8, d: 13, sill: 0.62, eave: 3.4, ridge: 6.1, up: 0.15 };
export const inGlass = (x: number, z: number) => within(GLASSHOUSE, x, z);
/** Under its glass, where birds and petals do not come. */
export const underGlass = (x: number, z: number) => { const [u, v] = inGlass(x, z); return Math.abs(u) < GLASSHOUSE.w / 2 + 0.2 && Math.abs(v) < GLASSHOUSE.d / 2 + 0.2; };
export const outOfGlass = (u: number, v: number) => outOf(GLASSHOUSE, u, v);
/** Beds either side of the aisle as far as `beds`, and a round bed beyond them. */
export const GLASS_AISLE = 1.05, GLASS_BEDS = { v0: -1.05, v1: 6.0, out: 3.7 }, GLASS_ROUND = { v: -3.2, r: 1.3 };
/** Great pots of glazed clay along the side walls of the back half, for the tallest plants: across, from the door in, and how wide. */
export const GLASS_POTS: [u: number, v: number, r: number][] = [[-3.38, -2.2, 0.42], [3.38, -2.2, 0.42], [-3.38, -4.25, 0.42], [3.38, -4.25, 0.42]];
/** Paintings on stands among the plants, facing the aisle: across, from the door in, and the way each faces in the house's measure (0 towards the door). */
export const GLASS_STANDS: [u: number, v: number, face: number][] = [[-1.48, 4.6, Math.PI / 2], [1.48, 3.3, -Math.PI / 2], [-1.48, 2.0, Math.PI / 2], [1.48, 0.7, -Math.PI / 2], [-1.48, -0.55, Math.PI / 2], [1.48, -0.55, -Math.PI / 2], [0, -2.55, 0], [-2.3, -5.75, 0.35], [2.3, -5.75, -0.35]];

/* ---------- the courtyard ---------- */
/** Four walls round one old tree, north of the studio, with its gate to the east. `s`: half the width inside; the vine and its fire by the north wall. */
export const COURT = { x: -129, z: -161.5, y: 5.55, turn: Math.PI / 2, s: 5.5, wall: 0.42, tall: 2.7, gate: 1.15 };
export const inCourt = (x: number, z: number) => within(COURT, x, z);
export const outOfCourt = (u: number, v: number) => outOf(COURT, u, v);
/** The tree, in the courtyard's measure: where its trunk stands, and the long limb that leans out over two posts. */
export const OLD_TREE = { u: 0.4, v: -0.6, r: 0.95 };
/** The vine on its frame, and the fire beneath: along the courtyard's left wall as one comes in (north). */
export const VINE = { u0: 2.75, u1: 5.3, v0: -4.4, v1: 2.6, tall: 2.45 };
export const FIRE = { u: 3.95, v: -1, r: 0.62 };

/* ---------- the ground ---------- */
const S2 = (x: number, z: number, p: { x: number; z: number }, r: number) => Math.abs(x - p.x) < r && Math.abs(z - p.z) < r;
/** The ground levelled for them. */
export function placedBelow(x: number, z: number, h: number) {
  if (S2(x, z, CAVE, 30)) { const [u, v] = inCave(x, z), d = Math.hypot(Math.max(0, Math.abs(u) - WELL.wall - 0.4), Math.max(0, WELL.head - 0.4 - v, v - WELL.face - 0.3)); h += (CAVE.top - h) * (1 - S(0.2, 4.5, d)); }
  if (S2(x, z, GLASSHOUSE, 16)) { const [u, v] = inGlass(x, z), G = GLASSHOUSE, d = Math.hypot(Math.max(0, Math.abs(u) - G.w / 2 - 0.6), Math.max(0, Math.abs(v) - G.d / 2 - 0.6)); h += (G.y - h) * (1 - S(0, 4.5, d)); }
  if (S2(x, z, COURT, 15)) { const [u, v] = inCourt(x, z), C = COURT, d = Math.max(0, Math.max(Math.abs(u), Math.abs(v)) - C.s - C.wall - 0.5); h += (C.y - h) * (1 - S(0, 4.5, d)); }
  return h;
}
/** How far their floors stand above the ground. */
export function standsBelow(x: number, z: number) {
  if (S2(x, z, GLASSHOUSE, 9)) { const [u, v] = inGlass(x, z), G = GLASSHOUSE; if (Math.abs(u) < G.w / 2 + 0.3 && Math.abs(v) < G.d / 2 + 0.6) return G.up * Math.min(1, Math.max(0, Math.min(G.w / 2 - Math.abs(u), G.d / 2 + 0.45 - Math.abs(v)) / 0.3)); }
  return 0;
}
/** Metres from the nearest of them, negative inside. */
export function offBelow(x: number, z: number) {
  const [gu, gv] = inGlass(x, z), G = GLASSHOUSE, ga = Math.abs(gu) - G.w / 2 - 0.6, gb = Math.abs(gv) - G.d / 2 - 0.6;
  const [cu, cv] = inCourt(x, z), C = COURT, ca = Math.max(Math.abs(cu), Math.abs(cv)) - C.s - C.wall - 0.4;
  const [u, v] = inCave(x, z), k = -wellIn(u, v) - 0.3;
  return Math.min(ga > 0 && gb > 0 ? Math.hypot(ga, gb) : Math.max(ga, gb), ca, k);
}
/** Inside the courtyard's walls, where the grass and flowers of the land do not grow. */
export const inCourtyard = (x: number, z: number) => { const [u, v] = inCourt(x, z); return Math.max(Math.abs(u), Math.abs(v)) < COURT.s + COURT.wall + 0.1; };
/** Floors and stone, where nothing grows. */
export function flooredBelow(x: number, z: number) {
  const [gu, gv] = inGlass(x, z); if (Math.abs(gu) < GLASSHOUSE.w / 2 + 0.3 && Math.abs(gv) < GLASSHOUSE.d / 2 + 0.3) return true;
  if (inCourtyard(x, z)) return true;
  const [u, v] = inCave(x, z); return wellIn(u, v) > -0.3 || (caveDepth(x, z) > -0.3 && v > CAVE_FACE - 1);
}
/** What one hears underfoot there. */
export function underfootBelow(x: number, z: number): "wood" | "stone" | null {
  if (caveDepth(x, z) > -0.2 && overCaves(x, z) > 0) return "stone";
  const [gu, gv] = inGlass(x, z); if (Math.abs(gu) < GLASS_AISLE && Math.abs(gv) < GLASSHOUSE.d / 2) return "stone";
  const [cu, cv] = inCourt(x, z); if (Math.max(Math.abs(cu), Math.abs(cv)) < COURT.s && Math.hypot(cu - OLD_TREE.u, cv - OLD_TREE.v) > 2.6) return "stone";
  return null;
}
/** The paths to them, worn into the turf. */
export const BELOW_WALKS: { pts: P2[]; half: number }[] = [
  { pts: [[-96, -136.1], outOfCave(5, -12.5), outOfCave(1.2, -10.4), outOfCave(0, -8.6)], half: 0.85 }, // from the south rim walk to the head of the caverns' open stair
  { pts: [[99.6, -150.3], [102.6, -150.1], [104.9, -150]], half: 0.85 }, // to the glasshouse door
  { pts: [[-123.4, -140.6], [-121.6, -148.5], [-121.1, -155.5], [-122.7, -161.5]], half: 0.8 }, // from the studio's path to the courtyard's gate
];
/** Metres from the path worn to the caverns, negative on it. */
export function offCaveWalk(x: number, z: number) { const { pts, half } = BELOW_WALKS[0]; let d = 99; for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], u = bx - ax, v = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * u + (z - az) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(x - ax - u * t, z - az - v * t)); } return d - half; }
/** Points to walk between, for finding the way. */
export function belowWalks(): P2[] {
  const out: P2[] = [];
  for (const v of [-8.6, -7, -5.2, -3.4, -1.6, 0, 1.3]) out.push(outOfCave(0, v)); out.push(outOfCave(0.6, 1.8));
  for (let u = 2.2; u < 13.4; u += 1.4) out.push(outOfCave(u, stairMid(u)));
  for (const u of [14.6, 16.4, 18.4, 20.4, 22.4, 24.2]) for (const v of [3.4, 4.9, 6.4]) out.push(outOfCave(u, v));
  out.push(outOfCave(19.5, 8.1)); for (const u of [17.8, 19.5, 21.2]) out.push(outOfCave(u, 9.7)); // through the opening, onto the balcony
  for (const v of [7.6, 6.9, 5.5, 3.9, 2.3, 0.7, -0.4]) out.push(outOfGlass(0, v));
  for (const [u, v] of [[-2.6, -2.9], [2.6, -2.9], [-2.4, -4.9], [0, -5.3], [2.4, -4.9], [-0.6, -1.4], [0.6, -1.4], [-1.75, -1.65], [1.75, -1.65]] as P2[]) out.push(outOfGlass(u, v)); // round the bed in the middle
  for (const v of [6.9, 6.1, 4.8]) out.push(outOfCourt(0, v)); // in at the gate: v runs east, u north
  for (const u of [-4, -2, 0, 2, 4]) for (const v of [-4, -2, 0, 2, 4]) if (Math.hypot(u - OLD_TREE.u, v - OLD_TREE.v) > 2.2) out.push(outOfCourt(u, v));
  return out.map(([x, z]) => [x, z] as P2);
}
