/* The mason: flagstones on uneven ground, squared or cut to whatever they meet. */
import * as THREE from "three";
import { dice } from "./dice";

type Height = (x: number, z: number) => number;
type P2 = [number, number];
/** Something stones are cut against: metres outside it, negative inside. */
export type Edge = Height;
/** Outside a round, with a joint's width between. */
export const roundEdge = (c: { x: number; z: number; r: number }, joint = 0.02): Edge => (x, z) => Math.hypot(x - c.x, z - c.z) - c.r - joint;

/** Outside a walk already laid along `pts`, `half` either side of its line. */
export const besideEdge = (pts: [number, number][], half: number): Edge => { const some = pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1); return (x, z) => { let d = 99; for (let i = 0; i + 1 < some.length; i++) { const [ax, az] = some[i], [bx, bz] = some[i + 1]; if (Math.abs(ax - x) + Math.abs(az - z) > d + 3) continue; const u = bx - ax, v = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * u + (z - az) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(x - ax - u * t, z - az - v * t)); } return d - half - 0.02; }; };
/** Beyond a course of stones laid across a walk at `cx, cz`, heading `h`, `deep` along it and fanned by `bend`: the next course is cut back to it at a sharp bend. */
export const courseEdge = (cx: number, cz: number, h: number, deep: number, bend: number): Edge => { const fx = Math.sin(h), fz = Math.cos(h); return (a, b) => { const along = (a - cx) * fx + (b - cz) * fz, m = (a - cx) * fz - (b - cz) * fx; return along - (deep / 2) * (1 - bend * m) - 0.02; }; };
const signed = (s: P2[]) => s.reduce((n, [x, z], i) => { const [u, v] = s[(i + 1) % s.length]; return n + (z * u - x * v) / 2; }, 0), area = (s: P2[]) => Math.abs(signed(s));
/** What is left of an outline outside an edge; the outline itself when nothing had to go. The edge may cross it once. */
function trim(shape: P2[], edge: Edge): P2[] {
  const fine: P2[] = []; shape.forEach(([x, z], i) => { const [u, v] = shape[(i + 1) % shape.length], n = Math.max(1, Math.ceil(Math.hypot(u - x, v - z) / 0.06)); for (let k = 0; k < n; k++) fine.push([x + ((u - x) * k) / n, z + ((v - z) * k) / n]); });
  const d = fine.map(([x, z]) => edge(x, z)); if (d.every((q) => q >= 0)) return shape; const first = d.findIndex((q, i) => q >= 0 && d[(i + 1) % d.length] < 0); if (first < 0) return [];
  const out: P2[] = [], N = fine.length, cross = (i: number, j: number): P2 => { const t = d[i] / (d[i] - d[j]); return [fine[i][0] + (fine[j][0] - fine[i][0]) * t, fine[i][1] + (fine[j][1] - fine[i][1]) * t]; };
  /** Onto the edge, down its slope. */
  const settle = ([x, z]: P2): P2 => { for (let k = 0; k < 4; k++) { const e = 0.01, v = edge(x, z), gx = (edge(x + e, z) - v) / e, gz = (edge(x, z + e) - v) / e, l = gx * gx + gz * gz || 1; x -= (gx * v) / l; z -= (gz * v) / l; } return [x, z]; };
  const leave = cross(first, (first + 1) % N); let back: P2 | null = null;
  for (let k = 1; k <= N; k++) { const i = (first + k) % N, j = (i + N - 1) % N; if (d[i] >= 0) { if (!back) { back = cross(j, i); out.push(back); } out.push(fine[i]); } else if (back && d[j] >= 0 && k < N) { /* a second bite out of the same stone: too small to matter */ } }
  out.push(leave); const [ax, az] = leave, [bx, bz] = back!, n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12); for (let k = 1; k < n; k++) out.push(settle([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]));
  return out.filter((p, i) => { const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length]; return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-5 * Math.hypot(b[0] - a[0], b[1] - a[1]); }); // points along a straight side are not needed
}

/** Lays flagstones on uneven ground: single ones, and rounds about a point. */
export function makeMason(height: Height, rnd: () => number, skip: (x: number, z: number) => boolean, edges: Edge[] = []) {
  const SW = 0.9, SD = 0.6, dealt = rnd;
  const ms: THREE.Matrix4[] = [], cs: THREE.Color[] = [];
  const up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(), q = new THREE.Quaternion(), qy = new THREE.Quaternion();
  const spare = dice(77); // for the stones that only fill a corner, so that the others stay as they were
  /** One squared stone. Where it would run into something already there (`edges`) it is cut to fit; with `fill` only a cut one is laid. */
  const lay = (x: number, z: number, turn: number, w: number, d: number, sink = 0, fill = false, more: Edge[] = []) => {
    const rnd = fill ? spare : dealt, e = 0.3, c = Math.cos(turn), s = Math.sin(turn), a = w / 2 - 0.02, b = d / 2 - 0.02;
    let shape: P2[] = [[-a, -b], [-a, b], [a, b], [a, -b]].map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]); let whole = true;
    for (const edge of more.length ? [...edges, ...more] : edges) { if (edge(x, z) > w + d) continue; const left = trim(shape, edge); if (left !== shape) { shape = left; whole = false; } }
    if (!whole || fill) {
      const tone = 0.68 + rnd() * 0.2, colour = [tone, tone * (0.8 + rnd() * 0.05), tone * (0.58 + rnd() * 0.08)]; for (let i = 0; i < 3; i++) rnd();
      if (area(shape) > 0.006) slab(shape, colour, sink); return;
    }
    nrm.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
    // on a slope a stiff stone would stand proud of its neighbours at one end: there it is laid to the ground at its corners, so that the joints meet
    if (nrm.y < 0.996) { const tone = 0.68 + rnd() * 0.2, colour = [tone, tone * (0.8 + rnd() * 0.05), tone * (0.58 + rnd() * 0.08)]; for (let i = 0; i < 3; i++) rnd(); slab(shape, colour, sink); return; }
    q.setFromUnitVectors(up, nrm).multiply(qy.setFromAxisAngle(up, turn + (rnd() - 0.5) * 0.02));
    ms.push(new THREE.Matrix4().compose(new THREE.Vector3(x, height(x, z) + 0.012 - sink, z), q, new THREE.Vector3(w - 0.03 - rnd() * 0.02, 1, d - 0.03 - rnd() * 0.02)));
    const l = 0.68 + rnd() * 0.2;
    cs.push(new THREE.Color().setRGB(l, l * (0.8 + rnd() * 0.05), l * (0.58 + rnd() * 0.08)));
  };
  // rounds of stone, about the rotunda, belvederes, chapel and lookouts: every stone is cut to a wedge, so the joints stay even
  const cut = { pos: [] as number[], nor: [] as number[], uv: [] as number[], col: [] as number[] };
  const wedge = (cx: number, cz: number, a: number, r: number, span: number, d: number) => {
    const slip = (rnd() - 0.5) * 0.02, ga = 0.03 + rnd() * 0.02, gd = 0.03 + rnd() * 0.02, l = 0.68 + rnd() * 0.2;
    const tone = [l, l * (0.8 + rnd() * 0.05), l * (0.58 + rnd() * 0.08)];
    const ri = Math.max(0, r - d / 2 + gd / 2), ro = r + d / 2 - gd / 2, n = Math.max(2, Math.ceil(span / 0.12));
    const at = (rr: number, i: number, y: number) => {
      const t = a + slip / 4 + (i / n - 0.5) * Math.max(0, span - ga / Math.max(rr, 0.15)), x = cx + Math.sin(t) * rr, z = cz + Math.cos(t) * rr;
      return new THREE.Vector3(x, height(x, z) + y, z);
    };
    const TOP = 0.042, LOW = -0.03, e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const quad = (p: THREE.Vector3, q: THREE.Vector3, s: THREE.Vector3, t: THREE.Vector3) => {
      const no = e1.subVectors(s, p).cross(e2.subVectors(t, q)).normalize();
      for (const v of [p, q, s, p, s, t]) { cut.pos.push(v.x, v.y, v.z); cut.nor.push(no.x, no.y, no.z); cut.uv.push(v.x, v.z); cut.col.push(...tone); }
    };
    for (let i = 0; i < n; i++) {
      quad(at(ri, i, TOP), at(ro, i, TOP), at(ro, i + 1, TOP), at(ri, i + 1, TOP));
      quad(at(ro, i, TOP), at(ro, i, LOW), at(ro, i + 1, LOW), at(ro, i + 1, TOP));
      if (ri > 0) quad(at(ri, i + 1, TOP), at(ri, i + 1, LOW), at(ri, i, LOW), at(ri, i, TOP));
    }
    quad(at(ri, 0, TOP), at(ri, 0, LOW), at(ro, 0, LOW), at(ro, 0, TOP));
    quad(at(ro, n, TOP), at(ro, n, LOW), at(ri, n, LOW), at(ri, n, TOP));
  };
  /** A stone of any outline, level with its neighbours. */
  const slab = (shape: P2[], tone: number[], sink: number) => {
    const top = shape.map(([x, z]) => new THREE.Vector3(x, height(x, z) + 0.042 - sink, z)), put = (v: THREE.Vector3, n: THREE.Vector3) => { cut.pos.push(v.x, v.y, v.z); cut.nor.push(n.x, n.y, n.z); cut.uv.push(v.x, v.z); cut.col.push(...tone); }, n = new THREE.Vector3();
    for (const f of THREE.ShapeUtils.triangulateShape(shape.map(([x, z]) => new THREE.Vector2(x, z)), [])) { let [a, b, c] = f.map((i) => top[i]); n.subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize(); if (n.y < 0) { [b, c] = [c, b]; n.negate(); } for (const v of [a, b, c]) put(v, n); }
    const turn = Math.sign(signed(shape)); top.forEach((p, i) => { const q = top[(i + 1) % top.length], p1 = p.clone().setY(p.y - 0.072), q1 = q.clone().setY(q.y - 0.072); n.set(q.z - p.z, 0, p.x - q.x).multiplyScalar(-turn).normalize(); for (const v of turn > 0 ? [p, p1, q1, p, q1, q] : [p, q1, p1, p, q, q1]) put(v, n); });
  };
  const round = (cx: number, cz: number, r0: number, r1: number) => {
    const rows = Math.max(1, Math.round((r1 - r0) / SD)), d = (r1 - r0) / rows;
    for (let k = 0; k < rows; k++) {
      const r = r0 + (k + 0.5) * d, n = Math.max(3, Math.round((2 * Math.PI * r) / SW));
      for (let i = 0; i < n; i++) {
        const a = ((i + (k % 2) / 2) / n) * Math.PI * 2, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
        if (!skip(x, z)) wedge(cx, cz, a, r, (2 * Math.PI) / n, d);
      }
    }
  };
  return { SW, SD, ms, cs, cut, lay, round };
}
