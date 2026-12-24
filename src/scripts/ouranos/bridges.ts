/* The three bridges to the second land, in numbers. Apart from far-map.ts, because the first island needs them from the start. */
export type P2 = [x: number, z: number];
export type Bridge = {
  a: P2; b: P2; ya: number; yb: number; len: number; dx: number; dz: number;
  /** How far the middle stands above the straight line between its ends; below it, for the one that hangs. */
  rise: number;
  /** Half the width a walker has between the parapets. */
  half: number;
  /** Planks on ropes, rather than stone. */
  rope: boolean;
};
/** Half the width of the stone bridges between their parapets. */
export const DECK = 1.75;
const span = (a: P2, b: P2, ya: number, yb: number, rise: number, rope = false): Bridge => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, ya, yb, rise, len, dx: (b[0] - a[0]) / len, dz: (b[1] - a[1]) / len, half: rope ? 1.15 : DECK, rope }; };
export const BRIDGES = [span([0.9, -66], [-8, -152], 4.2, 5.8, 2.6), span([90.5, -88], [95.5, -127], 3.05, 4.6, 1.5), span([-120.05, 30.07], [-147.5, -20.4], 3.0, 4.2, -3.6, true)];
export const deckY = (b: Bridge, s: number) => { const f = Math.min(1, Math.max(0, s / b.len)); return b.ya + (b.yb - b.ya) * f + b.rise * (b.rope ? 4 * f * (1 - f) : Math.sin(Math.PI * f)); };
/** Where a point stands on a bridge: metres along it, and to the side. */
export const onBridge = (b: Bridge, x: number, z: number) => { const u = x - b.a[0], v = z - b.a[1]; return [u * b.dx + v * b.dz, u * -b.dz + v * b.dx]; };
/** Metres from the nearest parapet, as if a bridge were a strip of land; negative beside it. */
export function bridgeEdge(x: number, z: number) {
  let e = -99;
  for (const b of BRIDGES) { const [s, o] = onBridge(b, x, z); const past = b.rope ? 2 : 1.2; e = Math.max(e, Math.min(b.half + 0.8 - Math.abs(o), s + past, b.len + past - s)); }
  return e;
}

/** The last few steps on the first island: from the chapel and the two lookouts to the bridges. */
export const LINKS: P2[][] = [[[0.35, -63.4], [0.55, -65], [0.9, -66.6]], [[88.9, -84.6], [89.6, -86.4], [90.6, -88.6]], [[-114.3, 36.2], [-117.2, 34.6], [-120.4, 29.4]]];
/** Metres from the nearest of those steps. */
export function linkEdge(x: number, z: number) {
  let d = 99;
  for (const l of LINKS) { if (Math.hypot(x - l[1][0], z - l[1][1]) > 12) continue; for (let i = 0; i + 1 < l.length; i++) { const [ax, az] = l[i], ux = l[i + 1][0] - ax, uz = l[i + 1][1] - az, t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); d = Math.min(d, Math.hypot(x - ax - ux * t, z - az - uz * t) - 1.35); } }
  return d;
}
