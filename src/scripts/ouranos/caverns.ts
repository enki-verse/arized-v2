/*
 * The caverns: a doorway at the foot of a long ridge of the land's own sandstone, a stair that goes down through the rock, and below it a
 * hall under the land, where the cavern paintings hang by lantern light and old roots come through the ceiling. Its far side comes out
 * through the cliff onto a balcony over the clouds, under the island. All of it is cut from the land's own rock, in the land's own beds.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CAVE, CAVE_FACE, CAVE_PARTS as P, caveFloorAt, outOfCave, ridgeHigh, ridgeIn, stairMid } from "./below-map";
import { farEdge, farGround, MID } from "./far-map";
import { worn } from "./land";
import { noise3, surfaceNets } from "./nets";
import type { Kit } from "./kit";

const V = THREE.Vector3, S = THREE.MathUtils.smoothstep;
/** A passage's cross-section: `s` across, `h` above its floor; walls `w` from the middle, straight up to `hw`, then a round top rising `rise`. Negative inside. */
const arch = (s: number, h: number, w: number, hw: number, rise = w) => Math.max(-h, h <= hw ? Math.abs(s) - w : (Math.hypot(s / w, (h - hw) / rise) - 1) * Math.min(w, rise));
const ends = (x: number, a: number, b: number) => Math.max(a - x, x - b);
const roundBox = (x: number, y: number, z: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r: number) => {
  const qx = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r, qy = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r, qz = Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2 + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** The stair's floor of rock, a hand below the treads laid on it. */
const under = (u: number) => caveFloorAt(Math.min(P.stair.u1, Math.max(P.stair.u0, u)), 9) - 0.2;

/** The air inside: in the caverns' measure (x along the rim, z out over the clouds). */
function air(u: number, y: number, v: number) {
  const door = Math.max(arch(u, y - CAVE.top + 0.14, 1.15, 1.6), ends(v, P.door.v0 - 1, 2.4)); // a hand below the flags, so that the rock never shows through them
  const landing = Math.max(arch(v - 1.8, y - (CAVE.top - 0.1) + 0.14, 1.15, 1.65), ends(u, -1.2, 1.9));
  const stair = Math.max(arch(v - stairMid(u), y - under(u), 1.15, 1.75), ends(u, 1.4, 13.6));
  const hall = Math.max(arch(v - 5, y - CAVE.low, 2.75, 2.05, 2.45), ends(u, P.hall.u0 - 0.2, P.hall.u1 + 0.2));
  const mouth = Math.max(arch(u - 19.5, y - CAVE.low + 0.14, 2.3, 2.14, 1.3), ends(v, 6.6, 13));
  return { all: Math.min(door, landing, stair, hall, mouth), inner: Math.min(landing, stair, hall, mouth) };
}

/** `rough`: the rock in large pieces only, for a phone that puts the baked rock in its place a moment later. */
export function makeCaverns(to: THREE.Object3D, kit: Kit, rough = false) {
  const { mats, nm, fancy } = kit, all = new THREE.Group(), loose = new THREE.Group(), rnd = kit.dice(171), n = noise3(7);
  for (const g of [all, loose]) { g.position.set(CAVE.x, 0, CAVE.z); g.rotation.y = Math.atan2(-CAVE.t[1], CAVE.t[0]); to.add(g); g.updateMatrixWorld(true); } all.userData.area = "caverns";
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, turn = 0, g: THREE.Object3D = all) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.y = turn; g.add(q); return q; };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

  /* the rock: the land itself about the passages, and the ridge over them; only the faces that look into the passages, and the ridge's own outside, are drawn */
  const LO = new V(-4.6, CAVE.low - 3.6, -4.4), HI = new V(28.6, 11.2, 11.4), C2 = 0.5, NU = Math.ceil((HI.x - LO.x) / C2) + 1, NV = Math.ceil((HI.z - LO.z) / C2) + 1;
  const ground = new Float32Array(NU * NV), rim = new Float32Array(NU * NV);
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const [x, z] = outOfCave(LO.x + i * C2, LO.z + j * C2); ground[i + j * NU] = farGround(x, z); rim[i + j * NU] = farEdge(x, z); }
  const look = (a: Float32Array, u: number, v: number) => { const fu = Math.min(NU - 1.001, Math.max(0, (u - LO.x) / C2)), fv = Math.min(NV - 1.001, Math.max(0, (v - LO.z) / C2)), i = Math.floor(fu), j = Math.floor(fv), s = fu - i, t = fv - j, k = i + j * NU;
    return (a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + NU] * (1 - s) + a[k + NU + 1] * s) * t; };
  /** Metres inside rock, positive: the land under its turf and inside its cliff (flat where the hall comes out), and the ridge. */
  const inside = (u: number, y: number, v: number) => {
    const g = look(ground, u, v), e = look(rim, u, v), t = Math.max(0, (g - 0.5 - y) / 19), back = 9 * t ** 2.2 - 0.15;
    const face = u > 14.2 && u < 24.8 && y < CAVE.low + 5.6 ? CAVE_FACE - v : 99, land = Math.min(g - y, e - back, face);
    const ridge = Math.min(ridgeIn(u, v), e + 0.1, g + ridgeHigh(u) + 0.7 * (n(u * 0.22, 1, v * 0.4, 3) - 0.5) - y);
    return Math.max(land, ridge);
  };
  const rock = (u: number, y: number, v: number) => {
    const { all: a } = air(u, y, v), fine = n(u * 1.3 + 9, y * 1.5, v * 1.3, 2) - 0.5, wild = n(u * 0.31, y * 0.37, v * 0.31, 3) - 0.5;
    const floor = caveFloorAt(Math.max(-1, Math.min(26, u)), v), over = y - floor;
    const smooth = a > -0.25 && a < 1.1 ? 0.06 + 0.32 * S(over, 1.2, 2.9) : 0.3; // walls flat to above a painting's height
    return Math.max(-inside(u, y, v) + wild * 0.5 * (a > 1.1 ? 1 : 0.3), -a) + fine * smooth;
  };
  const stone = kit.surface(nm("caverock", new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })), "rock");
  const ready = (async () => {
    const g = await surfaceNets(rock, LO, HI, fancy ? 0.36 : rough ? 1 : 0.5, () => kit.rest(0));
    const p = g.attributes.position, nr = g.attributes.normal, col = new Float32Array(p.count * 3), idx = g.index!.array, keep: number[] = [];
    // keep what looks into the passages (inside the ridge's foot or under the turf), and the ridge's own outside; the rest is the land, which draws itself
    const wanted = (u: number, y: number, v: number, nv: number) => {
      const gr = look(ground, u, v), a = air(u, y, v).all;
      if (a < 0.75 && (ridgeIn(u, v) > -0.6 || y < gr - 0.35)) return !(nv > 0.55 && v > CAVE_FACE - 0.35 && a > 0.12); // not the cliff about the opening, which the land draws
      return ridgeIn(u, v) > -0.4 && y > gr - 0.3 && look(rim, u, v) > -0.4;
    };
    for (let k = 0; k < idx.length; k += 3) {
      const [a, b, c] = [idx[k], idx[k + 1], idx[k + 2]], u = (p.getX(a) + p.getX(b) + p.getX(c)) / 3, y = (p.getY(a) + p.getY(b) + p.getY(c)) / 3, v = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3;
      if (wanted(u, y, v, (nr.getZ(a) + nr.getZ(b) + nr.getZ(c)) / 3)) keep.push(a, b, c);
    }
    g.setIndex(keep);
    for (let i = 0; i < p.count; i++) { // the land's own beds of cream, gold and rust
      const [x, z] = outOfCave(p.getX(i), p.getZ(i)), w = worn(x - MID.x, p.getY(i), z - MID.z, 2.6).c, deep = air(p.getX(i), p.getY(i), p.getZ(i)).all < 0.7 ? 0.86 : 1;
      col.set([w[0] * deep, w[1] * deep, w[2] * deep], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const m = put(g, stone); m.castShadow = m.receiveShadow = true; return m;
  })();

  /* treads down the stair, flags at the door and on the landing, and the balcony on its brackets */
  const treads: THREE.BufferGeometry[] = [], flags: THREE.BufferGeometry[] = [];
  { const n = 36, run = (P.stair.u1 - P.stair.u0) / n; for (let i = 0; i < n; i++) { const a = P.stair.u0 + i * run, top = caveFloorAt(a, 9) - (CAVE.top - 0.1 - CAVE.low) / n / 2, w = 2.18 + (rnd() - 0.5) * 0.08; treads.push(box(run + 0.03, 0.42, w).translate(a + run / 2, top - 0.21, stairMid(a + run / 2) + (rnd() - 0.5) * 0.05)); } }
  for (let v = -3.2; v < 0.6; v += 0.62) for (const u of [-0.55, 0.55]) { const y = CAVE.top; flags.push(box(1.06 + (rnd() - 0.5) * 0.04, 0.2, 0.58).translate(u + (rnd() - 0.5) * 0.04, y - 0.1 + (rnd() - 0.5) * 0.012, v + 0.31)); }
  for (let u = -0.9; u < 1.7; u += 0.62) flags.push(box(0.58, 0.2, 2.1).translate(u + 0.31, CAVE.top - 0.2, 1.8));
  const B = P.balcony;
  for (let u = B.u0; u < B.u1 - 0.01; u += 0.78) for (let v = 7.5; v < B.v1 - 0.01; v += 0.6) flags.push(box(0.76, 0.22, 0.58).translate(u + 0.39, CAVE.low - 0.11 + (rnd() - 0.5) * 0.01, v + 0.3));
  put(mergeGeometries(treads)!, mats.stone); put(mergeGeometries(flags)!, mats.marble);
  put(box(B.u1 - B.u0 + 0.3, 0.5, B.v1 - 6.6 + 0.2), mats.stone, (B.u0 + B.u1) / 2, CAVE.low - 0.47, (6.6 + B.v1) / 2 + 0.05);
  /* a balustrade on the open sides */
  const post = new THREE.LatheGeometry([[0.07, 0], [0.07, 0.06], [0.05, 0.1], [0.065, 0.32], [0.085, 0.45], [0.06, 0.6], [0.045, 0.68], [0.07, 0.74], [0.07, 0.8]].map(([a, b]) => new THREE.Vector2(a, b)), fancy ? 12 : 8), posts: THREE.Matrix4[] = [], m4 = new THREE.Matrix4();
  const rail = (ax: number, az: number, bx: number, bz: number) => { const l = Math.hypot(bx - ax, bz - az), k = Math.round(l / 0.2); for (let i = 0; i <= k; i++) posts.push(m4.clone().makeTranslation(ax + ((bx - ax) * i) / k, CAVE.low, az + ((bz - az) * i) / k)); put(box(l + 0.2, 0.1, 0.24).rotateY(-Math.atan2(bz - az, bx - ax)), mats.marble, (ax + bx) / 2, CAVE.low + 0.85, (az + bz) / 2); put(box(l + 0.16, 0.08, 0.2).rotateY(-Math.atan2(bz - az, bx - ax)), mats.stone, (ax + bx) / 2, CAVE.low + 0.04, (az + bz) / 2); };
  rail(B.u0 + 0.15, CAVE_FACE + 0.3, B.u0 + 0.15, B.v1 - 0.12); rail(B.u0 + 0.15, B.v1 - 0.12, B.u1 - 0.15, B.v1 - 0.12); rail(B.u1 - 0.15, B.v1 - 0.12, B.u1 - 0.15, CAVE_FACE + 0.3);
  { const im = new THREE.InstancedMesh(post, mats.marble, posts.length); posts.forEach((q, i) => im.setMatrixAt(i, q)); all.add(im); }
  /* the doorway: two worn uprights and a lintel, where the rock begins */
  for (const s of [-1, 1]) put(box(0.42, 2.7, 0.5), mats.stone, s * 1.32, CAVE.top + 1.33, -2.75);
  put(box(3.2, 0.46, 0.62), mats.stone, 0, CAVE.top + 2.86, -2.75); put(box(3.45, 0.14, 0.7), mats.marble, 0, CAVE.top + 3.15, -2.75);
  /* where the hall comes out through the cliff: a frame of dressed stone round the opening */
  { const ring: THREE.BufferGeometry[] = []; for (const s of [-1, 1]) ring.push(box(0.5, 2.05, 0.5).translate(19.5 + s * 2.5, CAVE.low + 1.0, CAVE_FACE + 0.05)); const arc = new THREE.TorusGeometry(2.5, 0.27, 8, fancy ? 24 : 14, Math.PI); arc.scale(1, 1.4 / 2.5 * 1.25, 1); ring.push(arc.translate(19.5, CAVE.low + 2.0, CAVE_FACE + 0.05)); put(mergeGeometries(ring.map((q) => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute("uv"); return q; }))!, mats.stone); }
  kit.shadowed(all);

  /* lanterns on brackets: down the stair, and between the paintings in the hall */
  const lamp = nm("lantern", new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(1, 0.62, 0.26), emissiveIntensity: 2.4 })), iron = nm("iron", new THREE.MeshStandardMaterial({ color: 0x1d1a17, roughness: 0.55, metalness: 0.5 }));
  const lanterns: [number, number, number, number][] = [[1.1, CAVE.top + 1.95, 2.78, Math.PI], ...[4.6, 8.4, 12.2].map((u): [number, number, number, number] => [u, caveFloorAt(u, 9) + 2.05, stairMid(u) - 1.0, 0]), ...[14.35, 17.65, 20.95, 24.25].map((u): [number, number, number, number] => [u, CAVE.low + 2.45, 2.48, 0]), [25.4, CAVE.low + 2.45, 5.05, -Math.PI / 2]];
  for (const [u, y, v, turn] of lanterns) {
    const g = new THREE.Group(); g.position.set(u, y, v); g.rotation.y = turn; all.add(g);
    put(box(0.05, 0.05, 0.3), iron, 0, 0.32, 0.12, 0, g); put(box(0.22, 0.04, 0.22), iron, 0, -0.15, 0.26, 0, g); put(new THREE.ConeGeometry(0.17, 0.16, 4).rotateY(Math.PI / 4), iron, 0, 0.21, 0.26, 0, g);
    for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) put(box(0.025, 0.3, 0.025), iron, a * 0.09, 0, 0.26 + b * 0.09, 0, g);
    put(box(0.15, 0.24, 0.15), lamp, 0, -0.01, 0.26, 0, g);
  }

  /* roots through the ceiling of the stair and the hall, and a few out over the balcony */
  const rootMat = nm("roots", new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })), strands: THREE.BufferGeometry[] = [];
  const ceiling = (u: number, v: number, from: number) => { let y = from; while (y < from + 7 && air(u, y, v).all < 0) y += 0.1; return y; };
  const strand = (top: THREE.Vector3, long: number, thick: number) => {
    const pts = [top.clone().setY(top.y + 0.35)]; let x = top.x, z = top.z; const sway = (rnd() - 0.5) * 0.5;
    for (let k = 0; k <= 6; k++) { const t = k / 6; x += (rnd() - 0.5) * 0.12 + sway * 0.08; z += (rnd() - 0.5) * 0.12; pts.push(new V(x, top.y - long * t ** 1.1, z)); }
    const curve = new THREE.CatmullRomCurve3(pts), seg = fancy ? 12 : 8, round = 5, g = new THREE.TubeGeometry(curve, seg, 1, round), p = g.attributes.position, q = new V(), col = new Float32Array(p.count * 3), l = 0.75 + rnd() * 0.4;
    for (let a = 0; a <= seg; a++) { curve.getPointAt(a / seg, q); const r = thick * (1 - 0.85 * (a / seg) ** 0.9); for (let b = 0; b <= round; b++) { const k = a * (round + 1) + b; p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); col.set([0.25 * l, 0.17 * l, 0.1 * l], k * 3); } }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.deleteAttribute("uv"); strands.push(g);
  };
  const count = fancy ? 70 : 34;
  for (let i = 0; i < count; i++) {
    const inHall = i < count * 0.62, u = inHall ? P.hall.u0 + 0.6 + rnd() * (P.hall.u1 - P.hall.u0 - 1.2) : P.stair.u0 + 0.6 + rnd() * (P.stair.u1 - P.stair.u0 - 1), v = inHall ? 2.8 + rnd() * 4.6 : stairMid(u) + (rnd() - 0.5) * 1.6;
    const floor = caveFloorAt(u, v), top = ceiling(u, v, floor + 1.5), clear = top - floor; if (clear > 6.5) continue;
    for (let k = 0; k < 1 + Math.floor(rnd() * 3); k++) strand(new V(u + (rnd() - 0.5) * 0.4, top, v + (rnd() - 0.5) * 0.4), Math.min(clear - 2.15, 0.4 + rnd() * rnd() * 2.2), 0.02 + rnd() * rnd() * 0.05);
  }
  for (let i = 0; i < (fancy ? 26 : 12); i++) { const u = 14.8 + rnd() * 9.4, v = 6.4 + rnd() * 1.1; strand(new V(u, ceiling(u, v, CAVE.low + 2) - 0.05, v), 0.8 + rnd() * rnd() * 3.4, 0.025 + rnd() * 0.04); }
  { const m = put(mergeGeometries(strands)!, rootMat, 0, 0, 0, 0, loose); m.castShadow = true; m.receiveShadow = true; }

  return {
    ready, group: all, loose,
    /** Let it all go again. */
    wipe() { for (const g of [all, loose]) { g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); g.removeFromParent(); } },
  };
}
