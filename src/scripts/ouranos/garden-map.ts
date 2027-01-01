/*
 * The garden and the small wonders of the second land, in numbers only: the stream that leaves the pond over the rim, five ponds stepping
 * down the hill, a maze of leaves behind an arch of trees, small shelters with a painting each, a pavilion and a telescope.
 * far-map.ts shapes the ground for them; the files that build them take their places from here.
 */
import { CAVE, caveFloorAt, GLASS_STANDS, GLASSHOUSE, outOfCave, outOfGlass, stairMid } from "./below-map";
import type { P2 } from "./bridges";
import { CLOISTER, DREAMERS, floored, offPlaces, outOf, PLACE_WALKS } from "./places-map";

const S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HILL = { x: -50, z: -200 }; // the house (house-map.ts)

/* ---------- the stream ---------- */
/** From the pond's south shore, under the paved walk and over the rim. */
export const STREAM: { p: P2; y: number }[] = [{ p: [38.6, -188.2], y: 3.945 }, { p: [37.2, -185.6], y: 3.94 }, { p: [35.6, -183], y: 3.92 }, { p: [34.4, -180.4], y: 3.88 }, { p: [33.9, -177.8], y: 3.83 }, { p: [33.95, -175.4], y: 3.78 }, { p: [33.5, -173.4], y: 3.73 }, { p: [32.4, -171.9], y: 3.66 }];
export const STREAM_HALF = 0.95;
/** Metres from the middle of the stream, and how high its water stands there. */
export function byStream(x: number, z: number): [off: number, y: number] {
  if (Math.abs(x - 36) > 16 || Math.abs(z + 180) > 18) return [99, 0];
  let d = 99, y = 0;
  for (let i = 0; i + 1 < STREAM.length; i++) { const a = STREAM[i], b = STREAM[i + 1], ux = b.p[0] - a.p[0], uz = b.p[1] - a.p[1], t = Math.min(1, Math.max(0, ((x - a.p[0]) * ux + (z - a.p[1]) * uz) / (ux * ux + uz * uz))), q = Math.hypot(x - a.p[0] - ux * t, z - a.p[1] - uz * t); if (q < d) { d = q; y = a.y + (b.y - a.y) * t; } }
  return [d, y];
}
/** A small arched bridge carries the walk across it: its middle, the way along the walk, half its length and half its width, its top at either end, and how much it rises between. */
export const SPAN = { x: 34.95, z: -181.77, turn: Math.PI / 2 + 0.105, long: 2.2, half: 1.34, y: 4.2, rise: 0.36 };
/** Where a point lies on it: metres along the walk from its middle, and to the side. */
export const onSpan = (x: number, z: number): P2 => { const u = x - SPAN.x, v = z - SPAN.z, n = Math.sin(SPAN.turn), c = Math.cos(SPAN.turn); return [u * n + v * c, u * c - v * n]; };
/** How high its walk is, so far from the middle. */
export const spanTop = (v: number) => SPAN.y + SPAN.rise * (1 - (v / SPAN.long) ** 2);

/* ---------- five ponds down the hill ---------- */
/** Straight down the slope from the house, and square to that. */
const DOWN = { x: -0.4226, z: 0.9063 }, LEFT = { x: 0.9063, z: 0.4226 };
const onHill = (s: number, o: number): P2 => [HILL.x + DOWN.x * s + LEFT.x * o, HILL.z + DOWN.z * s + LEFT.z * o];
/** How far down the hill from the house, and how far to the side. */
export const hillAt = (x: number, z: number): P2 => { const u = x - HILL.x, v = z - HILL.z; return [u * DOWN.x + v * DOWN.z, u * LEFT.x + v * LEFT.z]; };
/** Their waters, from the top: how far down the hill (s), to which side (o), how high, and how wide. */
export const PONDS = ([[32.6, 0.5, 19.35], [39.3, -0.6, 16.25], [46, 0.35, 13.1], [52.7, -0.45, 9.75], [59.4, 0.3, 5.7]] as const).map(([s, o, y], i) => { const [x, z] = onHill(s, o); return { x, z, y, s, o, r: 2.15 + 0.12 * i }; });
/** Metres outside a pond's water, negative in it: each a little uneven. */
export const pondEdge = (i: number, x: number, z: number) => { const p = PONDS[i], u = x - p.x, v = z - p.z, a = Math.atan2(u, v); return Math.hypot(u, v) - p.r * (1 + 0.06 * Math.sin(2 * a + i * 1.7) + 0.05 * Math.sin(3 * a + i * 2.9)); };
/** The steps beside them. */
export const POND_STEPS: P2[] = [onHill(22.4, 4.4), onHill(28, 4.7), onHill(35, 4.1), onHill(42, 4.6), onHill(49, 4.1), onHill(56, 4.6), onHill(61.6, 4.3)];
/** Where the writing on each pond's stone is read from the steps: the stone stands between the steps and the water. */
export const WRITINGS = PONDS.map((p) => { const [x, z] = onHill(p.s + 1.1, p.o + p.r + 0.62); return { x, z, turn: Math.atan2(LEFT.x, LEFT.z) }; });
/** The slope as terraces: level round each pond, and dropping from one to the next in a couple of paces. */
export function terraced(x: number, z: number, h: number) {
  if (Math.abs(x + 68) > 22 || Math.abs(z + 158) > 26) return h;
  const [s, o] = hillAt(x, z), side = 1 - S(2.9 - 1.1 * S(61.6, 63, s), 3.65 + 0.5 * S(61.6, 63, s), Math.abs(o)); if (side <= 0 || s < 26 || s > 68) return h;
  const lip = 3.15, back = 6.7 - 3.15; // from a pond's middle to its lip, and on to where the next one's shelf begins
  let y = h, near = 0;
  if (s < PONDS[0].s) { near = 1 - S(PONDS[0].s - back - 1.6, PONDS[0].s - back + 0.3, s) ; y = PONDS[0].y + 0.13; y += (h - y) * near; }
  else for (let i = 0; i < PONDS.length; i++) {
    const p = PONDS[i], q = PONDS[i + 1], top = p.y + 0.13;
    if (q && s >= q.s) continue;
    y = q ? top + (q.y + 0.13 - top) * S(p.s + lip - 0.25, p.s + lip + 0.95, s) : top + (h - top) * S(p.s + lip - 0.2, p.s + lip + 2.4, s);
    break;
  }
  let g = h + (y - h) * side;
  for (const p of PONDS) g -= 0.32 * S(p.s + 2.0, p.s + 2.6, s) * (1 - S(p.s + 3.2, p.s + 4, s)) * (1 - S(0.5, 1.4, Math.abs(o - p.o))); // where the water leaves
  for (let i = 0; i < PONDS.length; i++) { const w = pondEdge(i, x, z); if (w < 1) g -= 0.1 * (1 - S(-0.1, 0.5, w)) + 0.5 * (1 - S(-0.9, 0.05, w)); }
  return g;
}

/* ---------- the maze ---------- */
/** Round, with a still pool in its middle. `rings`: the middle of each hedge; `half`: half its thickness; `tall`: how high it is clipped. */
export const MAZE = { x: -175, z: -33.2, y: 4.1, r: 11.1, rings: [2.85, 5.45, 8.05, 10.65], half: 0.4, tall: 2.25, pool: 1.25 };
/** Where a ring opens: the middle of the gap, as a bearing from the south going east, and half its width in metres. The outermost is the way in. */
export const MAZE_GAPS: { ring: number; a: number; half: number }[] = [[3, 1.78], [2, -1.15], [2, 2.95], [2, 0.1], [1, 0.75], [0, -2.5]].map(([ring, a]) => ({ ring, a, half: 0.95 }));
/** Hedges straight across a path, so that it ends there: between which rings, and where. */
export const MAZE_WALLS: { from: number; a: number }[] = [[2, 0.95], [2, -2.2], [1, 1.75], [1, -0.35], [0, -1.45]].map(([from, a]) => ({ from, a }));
/** What waits where a path ends: at which wall, on which side of it (1: towards larger bearings; that is also the way it looks), and for a flower its colour. */
export type Find = { kind: "flower" | "bowl" | "figure"; wall: number; look: 1 | -1; tone: number };
export const MAZE_FINDS: Find[] = [{ kind: "flower", wall: 0, look: 1, tone: 0 }, { kind: "figure", wall: 1, look: -1, tone: 0 }, { kind: "flower", wall: 2, look: 1, tone: 1 }, { kind: "bowl", wall: 3, look: -1, tone: 0 }, { kind: "flower", wall: 0, look: -1, tone: 2 }, { kind: "bowl", wall: 1, look: 1, tone: 0 }, { kind: "flower", wall: 4, look: 1, tone: 3 }];
export const inMaze = (a: number, r: number): P2 => [MAZE.x + Math.sin(a) * r, MAZE.z + Math.cos(a) * r];
/** Where such a find stands, and its turn. */
export const findAt = (f: Find) => { const w = MAZE_WALLS[f.wall], r = (MAZE.rings[w.from] + MAZE.rings[w.from + 1]) / 2, a = w.a + (f.look * (f.kind === "figure" ? 1.05 : 0.95)) / r, [x, z] = inMaze(a, r); return { x, z, turn: a + (f.look * Math.PI) / 2 }; };
/** Two old trees grown into one another over the way in. */
export const ARCH = (() => { const a = MAZE_GAPS[0].a, [x, z] = inMaze(a, MAZE.r + 1.9); return { x, z, turn: a, wide: 3.3, tall: 4.6 }; })();
/** Metres outside the nearest leaf of the hedges, negative in them. */
export function offHedge(x: number, z: number) {
  const u = x - MAZE.x, v = z - MAZE.z, r = Math.hypot(u, v); if (r > MAZE.r + 3) return r - MAZE.r;
  const a = Math.atan2(u, v), turn = (b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b)); let d = 9;
  MAZE.rings.forEach((R, i) => { const gap = Math.max(-9, ...MAZE_GAPS.filter((g) => g.ring === i).map((g) => g.half - Math.abs(turn(g.a)) * R)); d = Math.min(d, gap > 0 ? Math.hypot(Math.max(0, Math.abs(r - R) - MAZE.half), gap) : Math.abs(r - R) - MAZE.half); });
  for (const w of MAZE_WALLS) if (r > MAZE.rings[w.from] && r < MAZE.rings[w.from + 1] && Math.cos(turn(w.a)) > 0) d = Math.min(d, Math.abs(turn(w.a)) * r - MAZE.half * 0.8);
  return d;
}

/* ---------- shelters and the pavilion ---------- */
/** How large the painting is that each was built for, in metres. */
const PANES: P2[] = [[0.66, 0.76], [0.9, 1.22], [0.41, 0.51], [0.51, 0.4], [0.4, 0.5]];
/** Small open shelters along the paths, one painting each. `turn`: the way the painting looks; `y`: the ground there. */
export const SHELTERS = ([[-160.4, -43.9, -0.72, 4.05], [-148.4, -91.4, -1.95, 4.35], [-52.2, -149.2, -0.12, 11.2], [-97.9, -207, -1.62, 12.4], [17.2, -182.2, -2.08, 5.75]] as const).map(([x, z, turn, y], i) => ({ x, z, y, turn, w: 2.7, d: 2.1, up: 0.16, pane: PANES[i] }));
export const inShelter = (i: number, x: number, z: number): P2 => { const s = SHELTERS[i], u = x - s.x, v = z - s.z, c = Math.cos(s.turn), n = Math.sin(s.turn); return [u * c - v * n, u * n + v * c]; };
/** Eight sides on the windy headland: four with a painting, four open. Its first open side looks towards `turn`. */
export const PAVILION = { x: -183, z: -59, y: 3.85, r: 3.5, up: 0.32, turn: 0.785, walls: [3, 4, 5, 2] };

/**
 * The caverns' walls that take a painting, in their own measure: along, out, and the way it looks (0 out over the clouds, a quarter turn
 * along the rim to the north-east); how wide it may be. One on the landing facing whoever comes down, one on the stair, six in the hall.
 */
const CAVE_WALLS: [u: number, v: number, face: number, wide: number][] = [
  [0.3, 2.79, Math.PI, 0.9], [7.5, stairMid(7.5) + 0.99, Math.PI, 0.7],
  [19.3, 2.41, 0, 1.9], [16, 2.41, 0, 1.6], [22.6, 2.41, 0, 1.6], [25.34, 6.15, -Math.PI / 2, 1.5], [25.34, 3.95, -Math.PI / 2, 1.5], [13.26, 5.7, Math.PI / 2, 1.5],
];
/** One more in the hall, which came later: on the cliff side between the foot of the stair and the opening. */
const CAVE_LATER: typeof CAVE_WALLS = [[15.2, 7.59, Math.PI, 1.5]];
const inCaverns = ([u, v, face, wide]: (typeof CAVE_WALLS)[number]) => { const [x, z] = outOfCave(u, v); return { x, z, y: caveFloorAt(u, v), turn: Math.atan2(CAVE.t[0] * Math.sin(face) + CAVE.n[0] * Math.cos(face), CAVE.t[1] * Math.sin(face) + CAVE.n[1] * Math.cos(face)), wide }; };
/** Where each painting out here hangs: the middle of its wall at the height of the floor, and the way it faces. First the shelters, then the pavilion and the cloister. */
export const OUTSIDE = [
  ...SHELTERS.map((s) => { const v = -s.d / 2 + 0.265; return { x: s.x + Math.sin(s.turn) * v, z: s.z + Math.cos(s.turn) * v, y: s.y + s.up, turn: s.turn, wide: 1.9 }; }),
  ...PAVILION.walls.map((k) => { const a = PAVILION.turn + (k * Math.PI) / 4, d = PAVILION.r - 0.65; return { x: PAVILION.x + Math.sin(a) * d, z: PAVILION.z + Math.cos(a) * d, y: PAVILION.y + PAVILION.up, turn: a + Math.PI, wide: 2 }; }),
  ...Array.from({ length: 8 }, (_, i) => { const [x, z] = outOf(CLOISTER, (i - 3.5) * 0.47, DREAMERS.z + DREAMERS.thick / 2 + 0.03); return { x, z, y: CLOISTER.y, turn: CLOISTER.turn, wide: 0.42 }; }), // eight small ones side by side in the cloister
  ...CAVE_WALLS.map(inCaverns), // eight down in the caverns
  ...GLASS_STANDS.map(([u, v, face]) => { const [x, z] = outOfGlass(u, v); return { x, z, y: GLASSHOUSE.y + GLASSHOUSE.up, turn: GLASSHOUSE.turn + face, wide: 1.1 }; }), // nine among the plants of the glasshouse
  ...CAVE_LATER.map(inCaverns),
];

/* ---------- the rest ---------- */
export const TELESCOPE = { x: 19.6, z: -221.1, r: 1.5 };
/** The statue whose hands hold water, where the western bridge lands. */
export const STATUE = { x: -152.4, z: -22.9, turn: 1.07 };

/** Walks that came with all this. The first is a stair; the others are worn into the turf. */
export const NEW_WALKS: { pts: P2[]; half: number; stairs?: boolean }[] = [
  { pts: POND_STEPS, half: 0.75, stairs: true },
  { pts: [[-156.8, -35], [-159.6, -35.2], [-162.2, -35.5], [-164.4, -35.4]], half: 0.8 }, // to the arch
  { pts: [[-176.6, -52.4], [-178.4, -54.2], [-180, -55.9]], half: 0.75 }, // to the pavilion
  { pts: [[17.6, -217], [18.6, -218.4], [19.2, -219.8]], half: 0.7 }, // to the telescope
  ...PLACE_WALKS,
];
/** Metres from the nearest thing built for the garden, negative inside it: nothing large may grow there. */
export function taken(x: number, z: number) {
  let d = Math.min(Math.hypot(x - MAZE.x, z - MAZE.z) - MAZE.r - 0.4, Math.hypot(x - ARCH.x, z - ARCH.z) - 3, Math.hypot(x - PAVILION.x, z - PAVILION.z) - PAVILION.r - 1.2, Math.hypot(x - TELESCOPE.x, z - TELESCOPE.z) - TELESCOPE.r, Math.hypot(x - STATUE.x, z - STATUE.z) - 0.8, byStream(x, z)[0] - 1.7, offPlaces(x, z));
  for (let i = 0; i < SHELTERS.length; i++) { const [u, v] = inShelter(i, x, z); d = Math.min(d, Math.hypot(Math.max(0, Math.abs(u) - 1.7), Math.max(0, Math.abs(v - 1) - 2.6)) || Math.max(Math.abs(u) - 1.7, Math.abs(v - 1) - 2.6)); }
  if (Math.abs(x + 68) < 26 && Math.abs(z + 158) < 30) { const [s, o] = hillAt(x, z); d = Math.min(d, Math.hypot(Math.max(0, 25 - s, s - 65), Math.max(0, -4 - o, o - 5.6)) || Math.max(25 - s, s - 65, -4 - o, o - 5.6)); }
  return d;
}
/** On the broken rock between one pond and the next. */
export function ledge(x: number, z: number) {
  if (Math.abs(x + 68) > 22 || Math.abs(z + 158) > 26) return false;
  const [s, o] = hillAt(x, z); return PONDS.some((p) => Math.abs(o) < 3.4 && s > p.s + 2.6 && s < p.s + 4.4);
}
/** Where no blade of grass grows: under hedges and floors, in water, on the ledges between the ponds. */
export function covered(x: number, z: number) {
  if (floored(x, z)) return true;
  if (Math.abs(x - SPAN.x) < 4 && Math.abs(z - SPAN.z) < 4) { const [v, u] = onSpan(x, z); if (Math.abs(v) < SPAN.long + 0.1 && Math.abs(u) < SPAN.half + 0.42) return true; }
  if (Math.abs(x - MAZE.x) < 12 && Math.abs(z - MAZE.z) < 12 && (offHedge(x, z) < 0.12 || Math.hypot(x - MAZE.x, z - MAZE.z) < 1.65)) return true;
  if (byStream(x, z)[0] < 0.8 || Math.hypot(x - TELESCOPE.x, z - TELESCOPE.z) < TELESCOPE.r || Math.hypot(x - STATUE.x, z - STATUE.z) < 0.5 || Math.hypot(x - PAVILION.x, z - PAVILION.z) < PAVILION.r + 0.4) return true;
  if (SHELTERS.some((s, i) => { if (Math.abs(x - s.x) > 3 || Math.abs(z - s.z) > 3) return false; const [u, v] = inShelter(i, x, z); return Math.abs(u) < s.w / 2 + 0.2 && Math.abs(v) < s.d / 2 + 0.2; })) return true;
  if (Math.abs(x + 68) > 22 || Math.abs(z + 158) > 26) return false;
  return ledge(x, z) || PONDS.some((_, i) => pondEdge(i, x, z) < 0.25);
}
