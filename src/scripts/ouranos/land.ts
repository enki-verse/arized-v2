/*
 * The shape of the island: a main body with bays bitten out of its rim, and two long headlands that hook
 * back so you can stand at their tips and see the whole island hanging in the sky.
 * Everything that needs to know "how far am I from the edge" asks edge().
 */
import * as THREE from "three";

const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (a: number, at: number, w: number) => { const d = Math.atan2(Math.sin(a - at), Math.cos(a - at)) / w; return Math.exp(-d * d); };

/** The two headlands: x, z and half-width at points along their spines. */
const HEADLANDS = [
  [[-26, 48, 15], [-46, 62, 12], [-66, 70, 9.5], [-88, 67, 9], [-106, 55, 9], [-116, 40, 11.5]],
  [[55, -14, 13], [72, -30, 10], [86, -47, 9], [94, -66, 9], [94, -82, 11.5]],
];
/** Paved lookouts at the tips. */
export const LOOKOUTS = [{ x: -110.5, z: 38.5, r: 4.6 }, { x: 88.5, z: -80.5, r: 4.6 }];
/** Walks out to them: points for a smooth curve, joining the approach from the south and the east belvedere. */
const WALKS = [
  [[0, 58], [-9, 61], [-26, 56], [-46, 62], [-66, 70], [-88, 67], [-106, 55], [-111.5, 43.5]],
  [[60, -18.5], [72, -30], [86, -47], [93, -66], [90.5, -76.5]],
];

/** Rough signed distance: negative inside. Angles run from south (+z) towards east (+x). */
function shape(x: number, z: number) {
  const r = Math.hypot(x, z), a = Math.atan2(x, z);
  let R = 63.5 + 2.2 * Math.sin(3 * a + 1) + 1.8 * Math.sin(5 * a + 0.3) + 1.1 * Math.sin(11 * a + 2) + 0.5 * Math.sin(23 * a);
  R += 11 * bump(a, Math.PI, 0.17) + 5 * bump(a, 0, 0.35) + 8 * bump(a, 0.72, 0.2) + 5 * bump(a, 1.83, 0.14) + 6 * bump(a, -1.83, 0.14); // capes
  R -= 9 * bump(a, 2.72, 0.15) + 9 * bump(a, -2.68, 0.2) + 8 * bump(a, -1.42, 0.13) + 5 * bump(a, 1.42, 0.1); // bays
  let d = r - R;
  for (const pts of HEADLANDS) {
    let h = 1e9;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az, ar] = pts[i - 1], [bx, bz, br] = pts[i], vx = bx - ax, vz = bz - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
      h = Math.min(h, Math.hypot(x - ax - vx * t, z - az - vz * t) - (ar + (br - ar) * t));
    }
    h += 0.9 * Math.sin(x * 0.23 + z * 0.11) + 0.8 * Math.sin(z * 0.31 - x * 0.13);
    const k = 9, m = Math.max(0, k - Math.abs(d - h)) / k;
    d = Math.min(d, h) - m * m * k * 0.25; // a soft shoulder where the headland leaves the body
  }
  return d;
}

/** How far down the cliffs go before the root of the island takes over. */
const DROP = 19;
export type Rim = { x: number; z: number; ix: number; iz: number }[];
/**
 * A floating piece of land from a rough distance function, negative inside. It lives in the square of half-width `reach` around (0, 0);
 * `from` is any point near its rim.
 */
export function makeLand(shape: (x: number, z: number) => number, reach: number, from: [number, number]) {
  /** The rim as a closed ring of evenly spaced points, anticlockwise seen from above, with the direction pointing inland at each. */
  const rim: Rim = (() => {
    // walk along the zero line of shape()
    const g = (x: number, z: number) => { const e = 0.2, a = shape(x + e, z) - shape(x - e, z), b = shape(x, z + e) - shape(x, z - e), l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
    const settle = (p: number[]) => { for (let i = 0; i < 6; i++) { const [a, b] = g(p[0], p[1]), d = shape(p[0], p[1]); p[0] -= a * d * 0.8; p[1] -= b * d * 0.8; } return p; };
    const pts = [settle([...from])];
    for (let i = 0; i < 6000; i++) {
      const p = pts[pts.length - 1], [a, b] = g(p[0], p[1]);
      const q = settle([p[0] - b * 1.4, p[1] + a * 1.4]);
      if (i > 20 && Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]) < 1.2) break;
      pts.push(q);
    }
    return pts.map(([x, z]) => { const [a, b] = g(x, z); return { x, z, ix: -a, iz: -b }; });
  })();

  const CELL = 2, SIDE = (2 * reach) / CELL + 1;
  const field = (() => {
    const f = new Float32Array(SIDE * SIDE);
    for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
      const x = i * CELL - reach, z = j * CELL - reach, s = shape(x, z);
      let d = 1e9;
      for (const p of rim) { const e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < d) d = e; }
      f[j * SIDE + i] = Math.sqrt(d) * (s < 0 ? 1 : -1);
    }
    return f;
  })();
  /** Metres to the island's edge: positive on land, negative in the air. */
  function edge(x: number, z: number) {
    const u = Math.min(SIDE - 1.001, Math.max(0, (x + reach) / CELL)), v = Math.min(SIDE - 1.001, Math.max(0, (z + reach) / CELL));
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * SIDE + i;
    return (field[k] * (1 - a) + field[k + 1] * a) * (1 - b) + (field[k + SIDE] * (1 - a) + field[k + SIDE + 1] * a) * b;
  }
  /** Which way is inland. */
  function inland(x: number, z: number) {
    const e = 1, a = edge(x + e, z) - edge(x - e, z), b = edge(x, z + e) - edge(x, z - e), l = Math.hypot(a, b) || 1;
    return [a / l, b / l];
  }

  /** The top of the island as an even net, its border drawn exactly onto the rim. `fine`: how long the net's threads may be at a place, where the ground needs a closer one. */
  function landTop(height: (x: number, z: number) => number, cell: number, fine?: (x: number, z: number) => number) {
    const n = Math.ceil((2 * reach) / cell), id = new Int32Array((n + 1) * (n + 1)).fill(-1), P: number[] = [], I: number[] = [];
    const at = (i: number) => i * cell - reach;
    const on = new Uint8Array((n + 1) * (n + 1));
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) on[j * (n + 1) + i] = edge(at(i), at(j)) > cell * 0.35 ? 1 : 0;
    const vert = (i: number, j: number) => {
      const k = j * (n + 1) + i;
      if (id[k] < 0) {
        let x = at(i), z = at(j), down = 0;
        if (!on[k]) down = 0.2; // tucked in under the turf that rolls over the edge
        if (!on[k]) for (let s = 0; s < 4; s++) { const d = edge(x, z), [a, b] = inland(x, z); x -= a * d; z -= b * d; }
        id[k] = P.length / 3; P.push(x, height(x, z) - down, z);
      }
      return id[k];
    };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const;
      if (!q.some(([a, b]) => on[b * (n + 1) + a])) continue;
      const [a, b, c, d] = q.map(([x, y]) => vert(x, y));
      I.push(a, d, b, b, d, c);
    }
    let net = I;
    if (fine) for (let round = 0; round < 4; round++) { // halve every thread that is too long there; both of its neighbours agree on that, so no gap opens
      const many = new Map<number, number>(), half = new Map<number, number>(), key = (a: number, b: number) => (a < b ? a * 2 ** 26 + b : b * 2 ** 26 + a), next: number[] = [];
      const near = (k: number) => { const a = net[k], b = net[k + 1], c = net[k + 2], x = (P[a * 3] + P[b * 3] + P[c * 3]) / 3, z = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3; return fine(x, z) < 1.5 * cell; }, touched = new Uint8Array(net.length / 3);
      for (let k = 0; k < net.length; k += 3) if (near(k)) { touched[k / 3] = 1; for (let e = 0; e < 3; e++) { const q = key(net[k + e], net[k + ((e + 1) % 3)]); many.set(q, (many.get(q) ?? 0) + 1); } }
      const cut = (a: number, b: number) => {
        const q = key(a, b), had = half.get(q); if (had !== undefined) return had; let v = -1;
        if (many.get(q) === 2) { const x = (P[a * 3] + P[b * 3]) / 2, z = (P[a * 3 + 2] + P[b * 3 + 2]) / 2; if (Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 2] - P[b * 3 + 2]) > fine(x, z) * 1.3) { v = P.length / 3; P.push(x, height(x, z), z); } }
        half.set(q, v); return v;
      };
      for (let k = 0; k < net.length; k += 3) {
        const t = [net[k], net[k + 1], net[k + 2]]; if (!touched[k / 3]) { next.push(...t); continue; }
        const m = [cut(t[0], t[1]), cut(t[1], t[2]), cut(t[2], t[0])], n = m.filter((v) => v >= 0).length;
        if (n === 0) next.push(...t);
        else if (n === 3) next.push(t[0], m[0], m[2], m[0], t[1], m[1], m[2], m[1], t[2], m[0], m[1], m[2]);
        else { const s = n === 1 ? m.findIndex((v) => v >= 0) : (m.findIndex((v) => v < 0) + 1) % 3, [a, b, c] = [t[s], t[(s + 1) % 3], t[(s + 2) % 3]], p = m[s], q = m[(s + 1) % 3]; if (n === 1) next.push(a, p, c, p, b, c); else next.push(p, b, q, a, p, q, a, q, c); }
      }
      const done = next.length === net.length; net = next; if (done) break;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(net); g.computeVertexNormals();
    return g;
  }

  /** A place on the cliff nearest to (x, z), `down` metres under its lip, and the way the rock faces there. */
  function cliff(height: (x: number, z: number) => number, x: number, z: number, down: number) {
    let at = 0, near = 1e9; rim.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < near) { near = d; at = i; } });
    const spot = (i: number, y0: number) => { const p = rim[(i + rim.length) % rim.length], t = y0 / DROP, y = height(p.x + p.ix * 0.4, p.z + p.iz * 0.4) - 0.5 - y0, back = 9 * t ** 2.2 - worn(p.x, y, p.z, 2.6).out * step(0, 0.08, t) - 0.15; return new THREE.Vector3(p.x + p.ix * back, y, p.z + p.iz * back); };
    const o = spot(at, down), n = spot(at + 1, down).sub(spot(at - 1, down)).cross(spot(at, down + 0.9).sub(spot(at, down - 0.9))).normalize(), p = rim[at];
    if (n.x * p.ix + n.z * p.iz > 0) n.negate();
    return { at: o, out: n };
  }

  /** The cliffs all round the rim, and the great root of rock that hangs beneath: shallow under the headlands, deep under the middle. `fine`: where the rim needs closer points, because water has cut into it. */
  function landUnder(height: (x: number, z: number) => number, detail: number, fine?: (x: number, z: number) => boolean, hollow?: (x: number, y: number, z: number, back: number) => number, cut?: (x: number, y: number, z: number) => boolean) {
    const depth = (x: number, z: number, e: number) => 3 + 1.45 * Math.min(e, 13) + Math.max(0, e - 13) * (0.95 + 1.1 * (fbm(x * 0.035 + 7, 3, z * 0.035, 3) - 0.44)) + 9 * Math.pow(1 - Math.abs(2 * noise(x * 0.09, 8, z * 0.09) - 1), 3) * step(9, 16, e);
    // cliffs: from a turfy lip, down and then back in under the island
    const P: number[] = [], C: number[] = [], I: number[] = [], skip = detail < 1 ? 2 : 1, coarse = rim.filter((_, i) => i % skip === 0), mix = (a: typeof rim[0], b: typeof rim[0], t: number) => { const ix = a.ix + (b.ix - a.ix) * t, iz = a.iz + (b.iz - a.iz) * t, l = Math.hypot(ix, iz) || 1; return { ...a, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ix: ix / l, iz: iz / l }; };
    const ring = coarse.flatMap((p, i) => (fine?.(p.x, p.z) ? [0, 0.2, 0.4, 0.6, 0.8].map((t) => mix(p, coarse[(i + 1) % coarse.length], t)) : [p])), n = ring.length;
    const rows = Math.round(30 * detail), D = DROP;
    for (let j = 0; j <= rows + 2; j++) {
      const t = Math.max(0, (j - 2) / rows);
      for (let i = 0; i <= n; i++) {
        const p = ring[i % n], top = height(p.x + p.ix * 0.4, p.z + p.iz * 0.4);
        if (j < 2) { // turf rolling over the edge
          const o = j ? -0.28 : 0.7; P.push(p.x + p.ix * o, top - (j ? 0.13 : 0.05), p.z + p.iz * o); C.push(0.17, 0.27, 0.09); continue;
        }
        const y = top - 0.5 - t * D, w = worn(p.x, y, p.z, 2.6), base = 9 * t ** 2.2 - w.out * step(0, 0.08, t) - 0.15, back = base + (hollow?.(p.x, y, p.z, base) ?? 0);
        P.push(p.x + p.ix * back, y, p.z + p.iz * back);
        const g = 0.55 * (1 - step(0, 0.07, t)), lit = 1 - 0.25 * t; // earth just below the grass
        C.push((w.c[0] * (1 - g) + 0.25 * g) * lit, (w.c[1] * (1 - g) + 0.17 * g) * lit, (w.c[2] * (1 - g) + 0.09 * g) * lit);
      }
    }
    for (let j = 0; j < rows + 2; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; if (cut) { const c = [q, q + 1, q + n + 1, q + n + 2], m = [0, 1, 2].map((a) => c.reduce((s, k) => s + P[k * 3 + a], 0) / 4); if (cut(m[0], m[1], m[2])) continue; } I.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); }
    const cliffs = finish(P, C, I, n);
    // the root: a net hung from beneath, its ragged border hidden behind the cliffs
    const cell = 1.9 / detail, m = Math.ceil((2 * reach) / cell), id = new Map<number, number>(), P2: number[] = [], C2: number[] = [], I2: number[] = [], at = (i: number) => i * cell - reach;
    const vert = (i: number, j: number) => {
      const k = j * (m + 1) + i, had = id.get(k); if (had !== undefined) return had;
      const x = at(i), z = at(j), e = Math.max(0, edge(x, z)), y = -depth(x, z, e), w = worn(x, y, z, 2.4);
      id.set(k, P2.length / 3); P2.push(x + w.out * 0.4, y - w.out * 0.9, z + w.out * 0.4); C2.push(w.c[0] * 0.8, w.c[1] * 0.78, w.c[2] * 0.8);
      return P2.length / 3 - 1;
    };
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      if (edge(at(i), at(j)) < 1.5 || edge(at(i + 1), at(j)) < 1.5 || edge(at(i), at(j + 1)) < 1.5 || edge(at(i + 1), at(j + 1)) < 1.5) continue;
      const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1);
      I2.push(a, b, d, b, c, d);
    }
    return { cliffs, root: finish(P2, C2, I2), depth };
  }
  return { rim, reach, edge, inland, cliff, landTop, landUnder };
}

/** Half the width of the square the island fits in. */
export const REACH = 136;
export const { rim: RIM, edge, inland, cliff, landTop, landUnder } = makeLand(shape, REACH, [30, 58]);

/** Each headland walk as evenly spaced points, one every quarter metre. */
export const HEADLAND_WALKS = WALKS.map((w) => new THREE.CatmullRomCurve3(w.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal"))
  .map((c) => c.getSpacedPoints(Math.round(c.getLength() * 4)).map((p) => [p.x, p.z] as [number, number]));
export const WALK_HALF = 1.35;
export function onHeadlandWalk(x: number, z: number, pad = 0) {
  const lim = (WALK_HALF + pad) ** 2;
  for (const l of LOOKOUTS) if (Math.hypot(x - l.x, z - l.z) < l.r + 0.2 + pad) return true;
  if (Math.hypot(x, z) < 52) return false;
  for (const w of HEADLAND_WALKS) for (let i = 0; i < w.length; i += 2) if ((w[i][0] - x) ** 2 + (w[i][1] - z) ** 2 < lim) return true;
  return false;
}

/* ---------- rock ---------- */
const hash = (x: number, y: number, z: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 6543211); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x: number, y: number, z: number) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k);
  const l = (a: number, b: number, t: number) => a + (b - a) * t, at = (a: number, b: number, c: number) => hash(i + a, j + b, k + c);
  return l(l(l(at(0, 0, 0), at(1, 0, 0), u), l(at(0, 1, 0), at(1, 1, 0), u), v), l(l(at(0, 0, 1), at(1, 0, 1), u), l(at(0, 1, 1), at(1, 1, 1), u), v), w);
}
const fbm = (x: number, y: number, z: number, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s; };
/** Beds of rock lying one on another: hard ones stand proud, soft ones wear back. Returns how far out (-1..1) and which bed. */
function bed(y: number, x: number, z: number) {
  const yy = y + (fbm(x * 0.05, y * 0.03, z * 0.05, 2) - 0.4) * 5 + (x + z) * 0.012; // beds tilt and wave a little
  const s = yy / 1.7 + 0.35 * Math.sin(yy * 0.9), i = Math.floor(s), t = s - i;
  const a = hash(i, 11, 5), b = hash(i + 1, 11, 5), e = step(0.84, 1, t);
  return { out: (a + (b - a) * e) * 2 - 1, tone: hash(i, 3, 9), lip: step(0.6, 0.75, t) * (1 - e) };
}
/** How the weather has worked a rock face at a point: metres in or out, and its colour. */
export function worn(x: number, y: number, z: number, size: number) {
  const b = bed(y, x, z);
  const ridge = (f: number, v: number, k: number, o: number) => Math.pow(1 - Math.abs(2 * fbm(x * f + o, y * v, z * f, 2) / 0.75 - 1), k);
  const crack = ridge(0.15, 0.018, 8, 0), joint = ridge(0.38, 0.03, 7, 40), split = ridge(0.95, 0.12, 5, 80); // tall clefts, and the finer joints between them
  const chip = fbm(x * 0.8, y * 1.1, z * 0.8, 3) - 0.44, block = noise(x * 0.33 + 7, Math.floor(y / 1.7) * 3.1, z * 0.33) - 0.5; // each bed breaks into its own blocks
  const out = size * (0.2 * b.out + 0.55 * (fbm(x * 0.09 + 9, y * 0.05, z * 0.09, 3) - 0.44) - 0.55 * crack - 0.3 * joint - 0.1 * split + 0.34 * chip + 0.2 * block);
  const shade = 1.2 * (1 - 0.62 * crack) * (1 - 0.45 * joint) * (1 - 0.25 * split) * (0.93 + 0.1 * b.out - 0.16 * b.lip) * (0.84 + 0.36 * fbm(x * 0.4, y * 0.5, z * 0.4, 2)) * (1 + 0.25 * block);
  // cream, gold and rust, bed by bed
  const cream = step(0.62, 0.8, b.tone), rust = step(0.2, 0.05, b.tone);
  return { out, c: [(0.92 + 0.02 * cream - 0.12 * rust) * shade, (0.56 + 0.17 * cream - 0.14 * rust) * shade, (0.26 + 0.22 * cream - 0.07 * rust) * shade] };
}
/** A tower of sandstone standing on y = 0. `detail` 1 is about ten thousand triangles. */
export function tower(h: number, rb: number, seed: number, detail: number, under = 0, turf = false) {
  const na = Math.round(72 * detail), nh = Math.round(76 * detail * Math.min(1.5, Math.max(0.8, (h + under) / 24))), P: number[] = [], C: number[] = [], I: number[] = [];
  const ox = hash(seed, 1, 1) * 900, oz = hash(seed, 2, 1) * 900, lean = (hash(seed, 3, 1) - 0.5) * rb * 0.7, waist = 0.34 + 0.24 * hash(seed, 4, 1);
  for (let j = 0; j <= nh; j++) {
    const y = -under + ((h + under) * j) / nh, t = Math.max(0, y / h);
    // broad foot, slimmer body, a cap of harder rock; below the ground it tapers to a hanging root
    let r = rb * (1 - (1 - waist) * Math.pow(t, 0.7));
    if (t > 0.9) r *= Math.sqrt(Math.max(0, 1 - ((t - 0.9) / 0.1) ** 2.4));
    if (y < 0) r = rb * Math.pow(1 + y / under, 0.8);
    for (let i = 0; i <= na; i++) {
      const a = (i / na) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
      const w = worn(cx * r + ox, y, cz * r + oz, Math.min(2.6, rb * 0.55)), k = Math.max(0, r + w.out * Math.min(1, r / (rb * 0.3)));
      P.push(cx * k + lean * t * t, y, cz * k);
      const low = y < 0 ? 0.85 : 1; if (turf && t > 0.965) C.push(0.2, 0.3, 0.09); else C.push(w.c[0] * low, w.c[1] * low, w.c[2] * low);
      if (i < na && j < nh) { const q = j * (na + 1) + i; I.push(q, q + na + 1, q + 1, q + 1, q + na + 1, q + na + 2); }
    }
  }
  return finish(P, C, I, na);
}
function finish(P: number[], C: number[], I: number[], wrap = 0) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I); g.computeVertexNormals();
  if (wrap) { // close the shading across the join
    const n = g.attributes.normal, v = new THREE.Vector3(), u = new THREE.Vector3();
    for (let j = 0; j < n.count; j += wrap + 1) { v.fromBufferAttribute(n, j); u.fromBufferAttribute(n, j + wrap); v.add(u).normalize(); n.setXYZ(j, v.x, v.y, v.z); n.setXYZ(j + wrap, v.x, v.y, v.z); }
  }
  return g;
}
