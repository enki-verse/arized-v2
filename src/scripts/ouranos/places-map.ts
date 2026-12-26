/*
 * The cloister of years, the studio and the sky theatre, in numbers only. far-map.ts shapes the ground for them; cloister.ts, studio.ts
 * and theatre.ts build them, once the rest of the land is up.
 */
import { BELOW_WALKS, belowWalks, flooredBelow, offBelow, placedBelow, standsBelow, underfootBelow } from "./below-map";
type P2 = [number, number];
const S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A place in the room's own measure: x to its right, z towards its door. */
const within = (p: { x: number; z: number; turn: number }, x: number, z: number): P2 => { const u = x - p.x, v = z - p.z, c = Math.cos(p.turn), n = Math.sin(p.turn); return [u * c - v * n, u * n + v * c]; };
export const outOf = (p: { x: number; z: number; turn: number }, u: number, v: number): P2 => { const c = Math.cos(p.turn), n = Math.sin(p.turn); return [p.x + u * c + v * n, p.z - u * n + v * c]; };

/* ---------- the cloister of years ---------- */
/**
 * A walk round a court of cedars. `turn`: where its entrance looks. The walk lies between `inner` and `outer`, `up` above the court, in as
 * many bays as `bays`, the first being the entrance; `inners`: columns towards the court.
 */
export const CLOISTER = { x: 74, z: -147, y: 4.95, turn: 1.53, inner: 7.5, outer: 11.1, up: 0.3, bays: 24, inners: 16 };
export const inCloister = (x: number, z: number) => within(CLOISTER, x, z);
/** The bays with a wall: about, one for each exhibition from the first to the latest, and the CV. */
export const FIRST_BAY = 3, LAST_BAY = 21;
/** The middle of a bay, as a bearing in the cloister's own measure. */
export const bayAt = (k: number) => (k / CLOISTER.bays) * Math.PI * 2;
/** Cedars: three in the court, two before the entrance. In the cloister's own measure; the last number is their size. */
export const CEDARS: [number, number, number, number][] = [[-4.6, 1.4, 1, 0.4], [4.5, 0.6, 1.06, 2.3], [0.5, -6.05, 1.12, 4.1], [-5.2, 14.4, 0.96, 1.2], [5.4, 14.9, 1.04, 5.3]];
/** The low wall on which the eight Dreamers hang, and the bench before it. */
export const DREAMERS = { z: -4.3, half: 2.2, tall: 2.3, thick: 0.3 };
export const BENCH = { z: -1.5, half: 1.15 };

/* ---------- the studio ---------- */
/** Its door looks east, its great window north. `w` runs from south to north, `d` from the door inwards; the roof falls from `high` to `low`. */
export const STUDIO = { x: -133.5, z: -148, y: 5.75, turn: Math.PI / 2, up: 0.2, w: 7.8, d: 9.6, high: 4.7, low: 3.1, wall: 0.32 };
export const inStudio = (x: number, z: number) => within(STUDIO, x, z);

/* ---------- the sky theatre ---------- */
/** Stone steps in a half round, facing the open sky. `first`: the inner edge of the lowest step; the ring stands `ring` metres before the middle. */
export const THEATRE = { x: -133.6, z: -77, y: 3.5, turn: Math.PI / 2, first: 4, rows: 7, deep: 0.9, rise: 0.3, spread: 1.62, ring: 4.9, wide: 2.75 };
export const inTheatre = (x: number, z: number) => within(THEATRE, x, z);
const last = THEATRE.first + THEATRE.rows * THEATRE.deep, top = THEATRE.y + THEATRE.rows * THEATRE.rise;

/* ---------- the ground ---------- */
export function placed(x: number, z: number, h: number) {
  { const d = Math.hypot(x - CLOISTER.x, z - CLOISTER.z); if (d < 20) h += (CLOISTER.y - h) * (1 - S(CLOISTER.outer + 1.6, 19, d)); }
  if (Math.abs(x - STUDIO.x) < 13 && Math.abs(z - STUDIO.z) < 13) { const [u, v] = inStudio(x, z), d = Math.hypot(Math.max(0, Math.abs(u) - STUDIO.w / 2 - 0.8), Math.max(0, Math.abs(v) - STUDIO.d / 2 - 0.8)); h += (STUDIO.y - h) * (1 - S(0, 4, d)); }
  { const T = THEATRE, r = Math.hypot(x - T.x, z - T.z); if (r < last + 6) h += (T.y + (top - T.y) * Math.min(1, Math.max(0, r - T.first) / (last - T.first)) * S(0.9, 1.5, Math.abs(Math.atan2(...inTheatre(x, z)))) - h) * (1 - S(last + 0.4, last + 6, r)); }
  return placedBelow(x, z, h);
}
/** How far their floors stand above the ground. */
export function stands(x: number, z: number) {
  const r = Math.hypot(x - CLOISTER.x, z - CLOISTER.z); if (r < CLOISTER.outer + 2) return CLOISTER.up * S(CLOISTER.inner - 0.75, CLOISTER.inner - 0.3, r) * (1 - S(CLOISTER.outer + 0.35, CLOISTER.outer + 1.1, r));
  if (Math.abs(x - STUDIO.x) < 8 && Math.abs(z - STUDIO.z) < 8) { const [u, v] = inStudio(x, z), d = Math.max(Math.abs(u) - STUDIO.w / 2, Math.abs(v) - STUDIO.d / 2); return STUDIO.up * (1 - S(0.05, 0.6, d)); }
  const q = Math.hypot(x - THEATRE.x, z - THEATRE.z); if (q < last + 0.3) { const [u, v] = inTheatre(x, z); return onSteps(u, v) ? 0.19 * S(THEATRE.first - 0.3, THEATRE.first + 0.2, q) * (1 - S(last - 0.1, last + 0.3, q)) : 0.03; }
  return standsBelow(x, z);
}
const onSteps = (u: number, v: number) => Math.abs(Math.atan2(u, -v)) < THEATRE.spread;
/** Metres from the nearest of them, negative inside. */
export function offPlaces(x: number, z: number) {
  const c = Math.hypot(x - CLOISTER.x, z - CLOISTER.z) - CLOISTER.outer - 0.8, t = Math.hypot(x - THEATRE.x, z - THEATRE.z) - last - 0.3, [u, v] = inStudio(x, z), a = Math.abs(u) - STUDIO.w / 2 - 0.5, b = Math.abs(v) - STUDIO.d / 2 - 0.5;
  return Math.min(c, t, a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b), offBelow(x, z));
}
/** Where nothing grows: floors and stone. The court of the cloister and the grass beside the theatre's steps stay green. */
export function floored(x: number, z: number) {
  const r = Math.hypot(x - CLOISTER.x, z - CLOISTER.z); if (r < CLOISTER.outer + 0.8 && r > CLOISTER.inner - 0.6) return true;
  if (r < CLOISTER.inner) { const [u, v] = inCloister(x, z); if (Math.abs(u) < DREAMERS.half + 0.1 && Math.abs(v - DREAMERS.z) < 0.3) return true; if (Math.abs(u) < 1.3 && Math.abs(v - BENCH.z) < 0.45) return true; }
  const q = Math.hypot(x - THEATRE.x, z - THEATRE.z); if (q < THEATRE.first) return true; if (q < last) return onSteps(...inTheatre(x, z));
  const [u, v] = inStudio(x, z); return (Math.abs(u) < STUDIO.w / 2 + 0.2 && Math.abs(v) < STUDIO.d / 2 + 0.2) || flooredBelow(x, z);
}
/** What one hears underfoot there. */
export function underfoot(x: number, z: number): "wood" | "stone" | null {
  const r = Math.hypot(x - CLOISTER.x, z - CLOISTER.z); if (r > CLOISTER.inner - 0.6 && r < CLOISTER.outer + 0.9) return "stone";
  const q = Math.hypot(x - THEATRE.x, z - THEATRE.z); if (q < THEATRE.first || (q < last && onSteps(...inTheatre(x, z)))) return "stone";
  const [u, v] = inStudio(x, z); return Math.abs(u) < STUDIO.w / 2 && Math.abs(v) < STUDIO.d / 2 ? "wood" : underfootBelow(x, z);
}
/** The paths that lead there, worn into the turf. */
export const PLACE_WALKS: { pts: P2[]; half: number }[] = [
  { pts: [[94.4, -146.3], [91, -146.9], [86.8, -146.5]], half: 0.95 },
  { pts: [[-125.2, -133.6], [-123.4, -140.6], [-127.9, -147.9]], half: 0.8 },
  { pts: [[-153.4, -88.6], [-149, -83.4], [-144.6, -79.6]], half: 0.8 },
  ...BELOW_WALKS,
];
/** Points to walk between, for finding the way: along the paths, round the walk and through its arches, in at the studio's door, up the steps. */
export function placeWalks(): P2[] {
  const out: P2[] = [], C = CLOISTER, T = THEATRE, turn = (p: typeof C | typeof T, a: number, r: number) => out.push(outOf(p, Math.sin(a) * r, Math.cos(a) * r));
  for (const w of PLACE_WALKS) w.pts.forEach(([x, z], i) => { out.push([x, z]); const n = w.pts[i + 1]; if (n) out.push([(x + n[0]) / 2, (z + n[1]) / 2]); });
  for (let k = 0; k < C.bays; k++) turn(C, bayAt(k), 9.2);
  for (let k = 0; k < C.inners; k++) for (const r of [8.2, 7.5, 6.6, 5.2]) turn(C, (k / C.inners) * Math.PI * 2, r);
  for (const v of [11.8, 13]) turn(C, 0, v); for (const u of [-2.6, 0, 2.6]) for (const v of [-2.9, -0.4, 2.5]) out.push(outOf(C, u, v));
  for (const v of [6.4, 5.5, 4.6, 3.7]) out.push(outOf(STUDIO, 0, v)); for (const u of [-2.7, -1.3, 0.2, 1.7]) for (const v of [2.6, 1.2, -0.3, -1.5, -3.3]) out.push(outOf(STUDIO, u, v));
  for (let i = 0; i < 8; i++) turn(T, (i / 8) * Math.PI * 2, 2.9); for (const e of [-0.9, 0, 0.9]) for (let k = 0; k <= T.rows; k++) turn(T, Math.PI + e, T.first + (k + 0.5) * T.deep);
  return out.concat(belowWalks());
}
