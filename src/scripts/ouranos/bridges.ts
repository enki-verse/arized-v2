/* The three bridges to the second land and the library that stands there, in numbers. Apart from far-map.ts, because the first island needs them from the start. */
/** Vatel's library: an octagon with its door to the south. */
export const LIBRARY = { x: 80, z: -190, y: 12, in: 8.5, out: 9.4, floor: 0.45 };
export type P2 = [x: number, z: number];
export type Bridge = {
  a: P2; b: P2; ya: number; yb: number; len: number; dx: number; dz: number;
  /** How far the middle hangs below the straight line between its ends. */
  sag: number;
  /** Half the width a walker has between the ropes. */
  half: number;
};
const LIP = 0.75;
const span = (a: P2, b: P2, ya: number, yb: number, sag: number): Bridge => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, ya, yb, sag, len, dx: (b[0] - a[0]) / len, dz: (b[1] - a[1]) / len, half: 1.15 }; };
export const BRIDGES = [span([0.42, -70.68], [-7.77, -149.76], 4.2, 5.8, 5), span([91.21, -93.5], [95.07, -123.63], 3.05, 4.6, 1.9), span([-120.05, 30.07], [-147.5, -20.4], 3.0, 4.2, 3.6)];
/** How high the planks lie, `s` metres along: level for a step where they rest on the cliff, then hanging. */
export const deckY = (b: Bridge, s: number) => { const f = Math.min(1, Math.max(0, (s - LIP) / (b.len - 2 * LIP))); return b.ya + (b.yb - b.ya) * f - b.sag * 4 * f * (1 - f); };
/** Where a point stands on a bridge: metres along it, and to the side. */
export const onBridge = (b: Bridge, x: number, z: number) => { const u = x - b.a[0], v = z - b.a[1]; return [u * b.dx + v * b.dz, u * -b.dz + v * b.dx]; };
/** Metres from the nearest side rope, as if a bridge were a strip of land; negative beside it. */
export function bridgeEdge(x: number, z: number) {
  let e = -99;
  for (const b of BRIDGES) { const [s, o] = onBridge(b, x, z); e = Math.max(e, Math.min(b.half + 0.8 - Math.abs(o), s + 2, b.len + 2 - s)); }
  return e;
}

/** Beneath a bridge or right at its foot, where grass has no room. */
export const underBridge = (x: number, z: number) => BRIDGES.some((b) => { const [s, o] = onBridge(b, x, z); return Math.abs(o) < b.half + 0.25 && s > -0.5 && s < b.len + 0.5; });

/** The last few steps on the first island: from the chapel and the two lookouts to the bridges. */
export const LINKS: P2[][] = [[[0.35, -63.4], [0.6, -67], [0.42, -70.9]], [[88.9, -84.6], [90.3, -89], [91.24, -93.7]], [[-114.3, 36.2], [-117.2, 34.6], [-120.4, 29.4]]];
/** Metres from the nearest of those steps. */
export function linkEdge(x: number, z: number) {
  let d = 99;
  for (const l of LINKS) { if (Math.hypot(x - l[1][0], z - l[1][1]) > 12) continue; for (let i = 0; i + 1 < l.length; i++) { const [ax, az] = l[i], ux = l[i + 1][0] - ax, uz = l[i + 1][1] - az, t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); d = Math.min(d, Math.hypot(x - ax - ux * t, z - az - uz * t) - 1.35); } }
  return d;
}
