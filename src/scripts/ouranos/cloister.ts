/*
 * The cloister of years: a tiled walk round a court of cedars. Whoever comes in passes under living trees, whose trunks turn into marble a
 * little further on; then the years go by, one exhibition to a bay. In the court there is a bench, and before it hang eight small paintings.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FAR_GROUND, groundLit } from "./baked";
import { ink, Lettering, picture } from "./lettering";
import { bayAt, BENCH, CLOISTER, DREAMERS, FIRST_BAY, LAST_BAY, outOf } from "./places-map";
import type { Kit } from "./kit";
import type { Readable } from "./reader";
import { pointed, roofMat } from "./library";
import type { PlaceData } from "./places-data";

type P2 = [number, number];
const V = THREE.Vector3, box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), S = THREE.MathUtils.smoothstep;
const turned = (pts: P2[], n: number, from = 0, to = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n, from, to);
/** The way in: how far round from its middle the trees reach, before the roof begins. */
const OPEN = 0.62, H = 2.55, TOP = 3.55;
/** How much of an upright is still a tree, so far round from the entrance: 1 all of it, 0 none. */
const tree = (a: number) => 1 - S(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), 0.12, 0.93);
const words = (lines: [string, number, boolean?][], c: Lettering, k: number) => c.block(k, lines);

export function makeCloister(to: THREE.Object3D, kit: Kit, data: PlaceData) {
  const { mats, nm, fancy } = kit, C = CLOISTER, step = (Math.PI * 2) / C.bays, rnd = kit.dice(71), all = new THREE.Group(), loose = new THREE.Group(), F = C.up;
  for (const g of [all, loose]) { g.position.set(C.x, C.y, C.z); g.rotation.y = C.turn; to.add(g); g.updateMatrixWorld(true); } all.userData.area = "cloister";
  const roof = roofMat(kit), rose = nm("rosestone", new THREE.MeshStandardMaterial({ color: 0xb4604c, roughness: 0.85 })), plaster = (n: string, color: number) => kit.surface(nm(n, new THREE.MeshStandardMaterial({ color, roughness: 0.95 })), "plaster"), teal = plaster("teal", 0x7199a6), plum = plaster("plum", 0x6b5a7c), timber = nm("timber", new THREE.MeshStandardMaterial({ map: kit.scan("old_planks_02_col", true), color: new THREE.Color(1.9, 1.75, 1.6), roughness: 0.9 }));
  const bark = nm("bark", new THREE.MeshStandardMaterial({ map: kit.scan("pine_bark_col", true), normalMap: kit.scan("pine_bark_nrm"), normalScale: new THREE.Vector2(1.6, 1.6), color: new THREE.Color(1.5, 1.45, 1.4), roughness: 0.95 }));
  const put = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, turn = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.y = turn; g.add(q); return q; };
  /** Something that stands `r` from the middle, looking inwards. */
  const facing = (a: number, r: number) => { const o = new THREE.Group(); o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); o.rotation.y = a + Math.PI; all.add(o); return o; };
  const round = (pts: P2[], m: THREE.Material, from = 0, to = Math.PI * 2) => put(all, turned(pts, Math.round((to / 6.2832) * (fancy ? 120 : 72)), from, to), m);
  const cord = (g: THREE.Object3D, pts: P2[], z: number, r: number, m: THREE.Material) => { const c = new THREE.CurvePath<THREE.Vector3>(); for (let k = 0; k + 1 < pts.length; k++) c.add(new THREE.LineCurve3(new V(...pts[k], z), new V(...pts[k + 1], z))); put(g, new THREE.TubeGeometry(c, fancy ? 40 : 26, r, fancy ? 6 : 5), m); };
  const wall = (ax: number, az: number, bx: number, bz: number, r: number) => { const [a, b] = [outOf(C, ax, az), outOf(C, bx, bz)]; kit.segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r }); };
  const rest = Math.PI * 2 - 2 * OPEN;

  /* the floor: two steps up from the grass on either side, and slabs in two stones */
  round([[12, -0.5], [12, 0.13], [11.96, 0.15], [11.5, 0.15], [11.5, 0.27], [11.47, 0.288], [6.97, 0.288], [6.94, 0.27], [6.94, 0.15], [6.6, 0.15], [6.57, 0.13], [6.57, -0.5]], mats.stone);
  { const n = 54, w = 4.38 / 5, some: THREE.BufferGeometry[][] = [[], []]; for (let r = 0; r < 5; r++) for (let i = 0; i < n; i++) { const r0 = 7.03 + r * w + 0.008, r1 = r0 + w - 0.016, g = 0.008 / r0; some[(r + i) % 2].push(new THREE.RingGeometry(r0, r1, 2, 1, (i / n) * Math.PI * 2 + g, (Math.PI * 2) / n - 2 * g).rotateX(-Math.PI / 2).translate(0, F, 0)); } some.forEach((l, i) => put(all, mergeGeometries(l)!, i ? mats.marble : mats.stone)); }

  /* uprights: marble columns, and round those near the entrance the bark they grow out of */
  const column = turned([[0.23, 0], [0.23, 0.08], [0.2, 0.11], [0.21, 0.16], [0.17, 0.2], [0.155, 0.24], [0.15, 1.1], [0.132, H - 0.32], [0.15, H - 0.29], [0.15, H - 0.25], [0.135, H - 0.23], [0.19, H - 0.09], [0.225, H - 0.07], [0.225, H]], fancy ? 20 : 12);
  const trunk = (k: number, own: number) => {
    const n = fancy ? 26 : 16, m = fancy ? 34 : 20, P: number[] = [], U: number[] = [], I: number[] = [], tall = k > 0.9 ? H + 0.7 : H + 0.1;
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, y = -0.35 + (j / m) * (tall + 0.35), edge = k > 0.9 ? 9 : 0.1 + (H + 0.2) * k * (1 + 0.24 * Math.sin(a * 3 + own) + 0.12 * Math.sin(a * 7 + own * 3)), y0 = Math.max(0, y);
      const wood = 0.205 + 0.2 * Math.exp(-y0 * 3.4) * (1 + 0.35 * Math.sin(a * 5 + own)) + 0.017 * Math.sin(a * 6 + y0 * 1.5 + own) + 0.01 * Math.sin(a * 11 - y0 * 2.2), r = wood + (0.09 - wood) * S(y, edge - 0.45, edge + 0.12);
      P.push(Math.sin(a) * r, y, Math.cos(a) * r); U.push((i / n) * 2, y / 0.75); if (i < n && j < m) { const p = j * (n + 1) + i; I.push(p, p + 1, p + n + 2, p, p + n + 2, p + n + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  const leaves: [THREE.Vector3, number][] = [], stand = (a: number, r: number) => {
    const x = Math.sin(a) * r, z = Math.cos(a) * r, k = tree(a); if (k < 0.9) put(all, column, mats.marble, x, F, z);
    if (k > 0.04) { const own = a * 9 + r; put(all, trunk(k, own), bark, x, F, z); for (let i = 0; i < 26 * k; i++) { const b = rnd() * 6.28, y = F + (H + 0.1) * k * (0.45 + 0.7 * rnd()); leaves.push([new V(x + Math.sin(b) * 0.25, y, z + Math.cos(b) * 0.25), 0.7]); } } // leaves about the edge of the bark
    const p = outOf(C, x, z); kit.circs.push({ x: p[0], z: p[1], r: 0.22 + 0.1 * k });
  };
  for (let j = 0; j < C.bays; j++) stand((j + 0.5) * step, C.outer); const si = (Math.PI * 2) / C.inners; for (let j = 0; j < C.inners; j++) stand((j + 0.5) * si, C.inner);

  /* boughs over the way in, from trunk to trunk and across the walk */
  const bough = (a: THREE.Vector3, b: THREE.Vector3, up: number, r: number) => {
    const m1 = a.clone().lerp(b, 0.22).add(new V(rnd() * 0.16 - 0.08, up * 0.95, rnd() * 0.16 - 0.08)), m2 = a.clone().lerp(b, 0.78).add(new V(rnd() * 0.16 - 0.08, up * 1.05, rnd() * 0.16 - 0.08)), c = new THREE.CatmullRomCurve3([a, m1, m2, b]), g = new THREE.TubeGeometry(c, fancy ? 18 : 10, 1, fancy ? 8 : 5), p = g.attributes.position, q = new V(), o = new V(), n = (fancy ? 18 : 10) + 1, w = p.count / n;
    for (let i = 0; i < p.count; i++) { const t = Math.floor(i / w) / (n - 1); c.getPointAt(t, o); q.fromBufferAttribute(p, i).sub(o).multiplyScalar(r * (1 - 0.5 * Math.sin(t * Math.PI)) * (1 + 0.12 * Math.sin(i * 2.4))); p.setXYZ(i, o.x + q.x, o.y + q.y, o.z + q.z); }
    g.computeVertexNormals(); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i), u.getX(i) * 3.4); put(all, g, bark);
    const many = fancy ? 105 : 55; for (let i = 0; i < many; i++) { c.getPointAt(rnd(), o); leaves.push([o.clone().add(new V((rnd() - 0.5) * 0.75, rnd() * 0.45 - 0.1, (rnd() - 0.5) * 0.75)), 1]); }
  };
  const at = (a: number, r: number, y = F + H + 0.05) => new V(Math.sin(a) * r, y, Math.cos(a) * r);
  for (let k = -2; k <= 2; k++) { bough(at((k - 0.5) * step, C.outer), at((k + 0.5) * step, C.outer), 0.95, 0.12); if (Math.abs(k) < 2) bough(at((k - 0.5) * si, C.inner), at((k + 0.5) * si, C.inner), 0.9, 0.11); }
  for (const e of [-1, 1]) for (const [a, b] of [[0.5 * step, 0.5 * si], [1.5 * step, 0.5 * si], [1.5 * step, 1.5 * si], [2.5 * step, 1.5 * si]]) bough(at(e * a, C.outer), at(e * b, C.inner), 1.15, 0.1);
  bough(at(-0.5 * step, C.outer, F + H + 0.5), at(0.5 * si, C.inner, F + H + 0.4), 0.95, 0.08); bough(at(0.5 * step, C.outer, F + H + 0.5), at(-0.5 * si, C.inner, F + H + 0.4), 1.0, 0.08);
  { // the leaves themselves: folded, no two the same green
    const P: number[] = [], K: number[] = [], dir = new V(), side = new V(), up = new V(), v = new V();
    for (const [p, s] of leaves) for (let c = 0; c < 2; c++) {
      dir.set(rnd() - 0.5, rnd() * 0.5 - 0.42, rnd() - 0.5).normalize(); side.set(rnd() - 0.5, rnd() * 0.3, rnd() - 0.5).cross(dir).normalize(); up.crossVectors(side, dir); const L = s * (0.13 + rnd() * 0.08), w = L * 0.3, b = p.clone().add(v.set((rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.2)), t = b.clone().addScaledVector(dir, L), m = b.clone().addScaledVector(dir, L * 0.45), l = m.clone().addScaledVector(side, w).addScaledVector(up, w * 0.4), r = m.clone().addScaledVector(side, -w).addScaledVector(up, w * 0.4), g = 0.6 + 0.5 * rnd(), y = rnd() * 0.3;
      for (const q of [b, l, t, b, t, r]) P.push(q.x, q.y, q.z); for (let i = 0; i < 6; i++) K.push((0.2 + y * 0.35) * g, 0.36 * g, 0.1 * g);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals();
    const q = new THREE.Mesh(g, groundLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }), FAR_GROUND, 0.55)); q.castShadow = q.receiveShadow = true; loose.add(q);
  }

  /* arches: open ones to the court, walls with a painted niche on the outer side */
  const plate = (wide: number, a: P2[] | null, d: number, y0: number) => { const q = new THREE.Shape(); q.moveTo(-wide / 2, y0); q.lineTo(-wide / 2, TOP); q.lineTo(wide / 2, TOP); q.lineTo(wide / 2, y0); if (a) [...a].reverse().forEach(([x, y]) => q.lineTo(x, y)); q.closePath(); return new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
  const inner = 2 * C.inner * Math.tan(si / 2), arch = pointed(inner - 0.46, H, H, H + 0.82, 8), open = plate(inner, arch, 0.3, H);
  for (let k = 2; k <= C.inners - 2; k++) { const o = facing(k * si, C.inner * Math.cos(si / 2) + 0.02); put(o, open, mats.whitewash, 0, F, 0); for (const e of [-1, 1]) cord(o, arch.map(([x, y]) => [x * 1.03, y + F]), e * 0.15, 0.036, rose); }
  const outer = 2 * C.outer * Math.tan(step / 2) + 0.06, slab = box(outer, TOP + 0.4, 0.3), tint = (k: number) => (k % 2 ? teal : plum), R = C.outer * Math.cos(step / 2) + 0.12, FACE = R - 0.15;
  const niche = pointed(2.0, 0.42, 1.95, 3.02, 9), shape = new THREE.Shape(niche.map(([x, y]) => new THREE.Vector2(x, y))), field = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }), blind = pointed(1.9, 0.5, 1.9, 2.9, 9), places: { k: number; o: THREE.Group }[] = [];
  for (let k = FIRST_BAY; k <= LAST_BAY; k++) {
    const a = bayAt(k), o = facing(a, R), large = k === FIRST_BAY || k === LAST_BAY; put(o, slab, mats.whitewash, 0, F + TOP / 2 - 0.2, 0);
    put(o, field, tint(k), 0, F, 0.15).castShadow = false; cord(o, niche.map(([x, y]) => [x, y + F]), 0.165, 0.036, rose); put(o, box(2.24, 0.07, 0.14), mats.stone, 0, F + 0.4, 0.2);
    cord(o, blind.map(([x, y]) => [x, y + F - 0.2]), -0.15, 0.034, rose); put(o, box(2.12, 0.07, 0.12), mats.stone, 0, F + 0.28, -0.17); put(o, box(outer, 0.34, 0.06), mats.stone, 0, F + 0.05, -0.17);
    if (large) put(o, box(1.52, 1.72, 0.05), mats.marble, 0, F + 1.5, 0.185);
    else { put(o, box(1.3, 0.4, 0.05), mats.marble, 0, F + 0.8, 0.185); put(o, box(1.22, 0.98, 0.04), mats.whitewash, 0, F + 1.68, 0.18); for (const e of [-1, 1]) { put(o, box(1.3, 0.045, 0.07), timber, 0, F + 1.68 + e * 0.505, 0.195); put(o, box(0.045, 1.05, 0.07), timber, e * 0.63, F + 1.68, 0.195); } }
    const c = Math.cos(a), s = Math.sin(a), h = outer / 2; wall(s * R - c * h, c * R + s * h, s * R + c * h, c * R - s * h, 0.2); places.push({ k, o });
  }
  /* a gate at either end of the roof */
  for (const e of [-1, 1]) {
    const o = new THREE.Group(), m = (C.inner + C.outer) / 2; o.position.set(Math.sin(e * OPEN) * m, 0, Math.cos(e * OPEN) * m); o.rotation.y = e * OPEN + Math.PI / 2; all.add(o); const door = pointed(2.3, 0, 1.95, 3.1), q = new THREE.Shape(); q.moveTo(-1.95, 0); q.lineTo(-1.95, TOP + 0.3); q.lineTo(0, TOP + 1.25); q.lineTo(1.95, TOP + 0.3); q.lineTo(1.95, 0); [...door].reverse().forEach(([x, y]) => q.lineTo(x, y)); q.closePath();
    put(o, new THREE.ExtrudeGeometry(q, { depth: 0.3, bevelEnabled: false }), mats.whitewash, 0, F, -0.15); for (const f of [-1, 1]) cord(o, door.map(([x, y]) => [x * 1.03, y + F]), f * 0.15, 0.05, rose);
    for (const f of [-1, 1]) { const x0 = Math.sin(e * OPEN), z0 = Math.cos(e * OPEN), r0 = m + f * 1.28, r1 = m + f * 1.95; wall(x0 * r0, z0 * r0, x0 * r1, z0 * r1, 0.17); }
  }

  /* above the walk: a painted vault with stars, and a tiled roof that falls to both sides */
  { const n = 15, r0 = C.inner + 0.14, r1 = C.outer - 0.05, y0 = F + TOP - 0.06, prof: P2[] = Array.from({ length: n }, (_, i) => { const t = (i / (n - 1)) * Math.PI; return [(r0 + r1) / 2 - Math.cos(t) * (r1 - r0) / 2, y0 + Math.sin(t) * 0.66]; }); round(prof, nm("dusk", new THREE.MeshStandardMaterial({ color: 0xa07fa2, roughness: 0.95 })), OPEN, rest);
    const stars: THREE.BufferGeometry[] = []; for (let i = 0; i < 230; i++) { const a = OPEN + 0.06 + (rest - 0.12) * ((i * 0.618034) % 1), [r, y] = prof[2 + ((i * 5) % (n - 4))]; stars.push(new THREE.OctahedronGeometry(0.022 + 0.012 * ((i * 7) % 3), 0).translate(Math.sin(a) * r, y - 0.012, Math.cos(a) * r)); } put(all, mergeGeometries(stars)!, mats.gold);
    for (const [r, e] of [[r0, 1], [r1, -1]]) round((e > 0 ? [[r - 0.02, y0 - 0.12], [r + 0.07, y0 - 0.06], [r + 0.09, y0], [r + 0.02, y0 + 0.05]] : [[r - 0.02, y0 + 0.05], [r - 0.09, y0], [r - 0.07, y0 - 0.06], [r + 0.02, y0 - 0.12]]) as P2[], mats.stone, OPEN, rest); }
  { const ridge = 9.3, y1 = F + TOP + 1.22, y0 = F + TOP + 0.1, lo = C.inner - 0.62, hi = C.outer + 0.72, tile = (g: THREE.LatheGeometry, long: number, flip: boolean) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) * long) / 2.1, ((flip ? 1 - u.getY(i) : u.getY(i)) * 2.75) / 2.1); return g; }, n = fancy ? 110 : 66;
    put(all, tile(turned([[hi, y0], [ridge, y1]], n, OPEN - 0.03, rest + 0.06), rest * 10.6, false), roof); put(all, tile(turned([[ridge, y1], [lo, y0]], n, OPEN - 0.03, rest + 0.06), rest * 8, true), roof);
    round([[ridge, y1 - 0.09], [hi, y0 - 0.09]], timber, OPEN - 0.03, rest + 0.06); round([[lo, y0 - 0.09], [ridge, y1 - 0.09]], timber, OPEN - 0.03, rest + 0.06);
    round([[hi, y0 - 0.1], [hi + 0.02, y0 - 0.1], [hi + 0.02, y0 + 0.015], [hi, y0 + 0.015]], timber, OPEN - 0.03, rest + 0.06); round([[lo, y0 + 0.015], [lo - 0.02, y0 + 0.015], [lo - 0.02, y0 - 0.1], [lo, y0 - 0.1]], timber, OPEN - 0.03, rest + 0.06);
    round([[ridge + 0.13, y1 - 0.05], [ridge + 0.09, y1 + 0.05], [ridge, y1 + 0.09], [ridge - 0.09, y1 + 0.05], [ridge - 0.13, y1 - 0.05]], rose, OPEN - 0.03, rest + 0.06);
    round([[C.outer + 0.24, F + TOP - 0.28], [C.outer + 0.32, F + TOP - 0.2], [C.outer + 0.34, F + TOP - 0.02], [C.outer + 0.2, F + TOP + 0.06]], mats.stone, 2.5 * step, Math.PI * 2 - 5 * step); round([[C.inner - 0.12, F + TOP + 0.06], [C.inner - 0.27, F + TOP - 0.02], [C.inner - 0.25, F + TOP - 0.18], [C.inner - 0.16, F + TOP - 0.24]], mats.stone, OPEN, rest); }

  /* in the court: the low wall for the Dreamers under a little roof of its own, and the bench */
  { const D = DREAMERS, w = 2 * D.half, z = D.z; put(all, box(w, D.tall + 0.4, D.thick), mats.whitewash, 0, D.tall / 2 - 0.2, z); put(all, box(w + 0.14, 0.24, D.thick + 0.14), mats.stone, 0, 0.1, z); const f = put(all, box(w - 0.36, 1.05, 0.012), plum, 0, 1.52, z + D.thick / 2 + 0.006); f.castShadow = false;
    for (const e of [-1, 1]) { put(all, box(w - 0.28, 0.05, 0.05), rose, 0, 1.52 + e * 0.55, z + D.thick / 2 + 0.01); put(all, box(0.05, 1.15, 0.05), rose, e * (w / 2 - 0.16), 1.52, z + D.thick / 2 + 0.01); }
    const y0 = D.tall + 0.02, y1 = y0 + 0.36, o = 0.52, long = w + 0.5; for (const e of [-1, 1]) { const g = new THREE.PlaneGeometry(long, Math.hypot(o, 0.36)); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) * long) / 2.1, u.getY(i) * 0.3); g.rotateX(-Math.PI / 2 + Math.atan2(0.36, o)).translate(0, (y0 + y1) / 2, o / 2); put(all, g, roof, 0, 0, z, e > 0 ? 0 : Math.PI); }
    { const g = new THREE.Shape(); g.moveTo(-o + 0.04, y0 - 0.05); g.lineTo(o - 0.04, y0 - 0.05); g.lineTo(0, y1 - 0.03); g.closePath(); put(all, new THREE.ExtrudeGeometry(g, { depth: long - 0.1, bevelEnabled: false }).translate(0, 0, -(long - 0.1) / 2).rotateY(Math.PI / 2), timber, 0, 0, z); } put(all, new THREE.CylinderGeometry(0.06, 0.06, long + 0.04, 10).rotateZ(Math.PI / 2), rose, 0, y1 + 0.01, z);
    wall(-D.half, z, D.half, z, 0.22);
    put(all, box(2 * BENCH.half + 0.1, 0.1, 0.6), mats.marble, 0, 0.46, BENCH.z); for (const e of [-1, 1]) { put(all, box(0.24, 0.72, 0.5), mats.stone, e * 0.82, 0.06, BENCH.z); put(all, box(0.32, 0.08, 0.56), mats.stone, e * 0.82, 0.38, BENCH.z); } wall(-1, BENCH.z, 1, BENCH.z, 0.4); }
  { // Blender only: the brightness of the open court, which falls in between the columns and onto the low wall; the cedars would leave the walk dark
    const court = nm("courtlight", new THREE.MeshBasicMaterial()); put(all, turned([[C.inner - 0.45, F + 0.35], [C.inner - 0.45, F + TOP - 0.35]], 48, OPEN, rest), court).visible = false; put(all, new THREE.PlaneGeometry(2 * DREAMERS.half, 1.7), court, 0, 1.45, DREAMERS.z + 1.5, Math.PI).visible = false;
  }
  kit.shadowed(all);

  /* what is written and shown on the walls: there while somebody is near */
  const readables: Readable[] = places.map(({ k }) => { const a = bayAt(k), [x, z] = outOf(C, Math.sin(a) * (FACE - 0.1), Math.cos(a) * (FACE - 0.1)), show = k === FIRST_BAY || k === LAST_BAY ? null : data.years[k - FIRST_BAY - 1]; return { kind: "board" as const, idea: show ? `show-${show.id}` : k === FIRST_BAY ? "about" : "cv", say: show ? `Read about ${show.name}` : k === FIRST_BAY ? "Read about Ari" : "Read the CV", x, y: C.y + F + 1.6, z, near: 2.3 }; });
  let dressed: (() => void) | null = null;
  const dress = () => {
    const c = new Lettering(1024, 2048, 2, 12), mine: { dispose(): void }[] = [], group = new THREE.Group(); let live = true; loose.add(group);
    const n = data.years.length; data.years.forEach((y, i) => words([[y.year, 74, true], [y.name, 44], [y.place, 26]], c, i)); words([["Ari Zed", 92, true], ["About", 56]], c, n); words([["Ari Zed", 92, true], ["CV", 56]], c, n + 1);
    const t = c.texture(), m = groundLit(ink(t, 0x3b2c26), FAR_GROUND, 0.6); mine.push(t, m);
    places.forEach(({ k, o }) => {
      const show = k > FIRST_BAY && k < LAST_BAY ? data.years[k - FIRST_BAY - 1] : null, i = show ? k - FIRST_BAY - 1 : k === FIRST_BAY ? n : n + 1, g = c.cell(i, show ? 1.24 : 1.44); mine.push(g); const q = new THREE.Mesh(g, m); q.position.set(0, F + (show ? 0.8 : 1.5), 0.214); q.receiveShadow = true; const h = new THREE.Group(); h.position.copy(o.position); h.rotation.copy(o.rotation); h.add(q); group.add(h);
      if (show) void picture(show.img[fancy ? 1 : 0]).then((p) => { if (!live) return p.dispose(); const a = p.image.width / p.image.height, w = Math.min(1.04, 0.8 * a), e = new THREE.PlaneGeometry(w, w / a), s = groundLit(new THREE.MeshStandardMaterial({ map: p, roughness: 0.8 }), FAR_GROUND, 0.7), r = new THREE.Mesh(e, s); r.position.set(0, F + 1.68, 0.204); r.receiveShadow = true; h.add(r); mine.push(p, e, s); }).catch((e) => console.warn("Ouranos: a picture did not arrive", e));
    });
    return () => { live = false; group.removeFromParent(); mine.forEach((x) => x.dispose()); };
  };
  return {
    readables,
    update(cam: THREE.Vector3) { const d = Math.hypot(cam.x - C.x, cam.z - C.z); if (d < 34 && !dressed) dressed = dress(); else if (d > 60 && dressed) { dressed(); dressed = null; } },
  };
}
