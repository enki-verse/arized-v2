/*
 * The caverns: an open stair cut down into the ground between walls of dressed sandstone, a doorway at its foot, a stair that goes on down
 * through the rock, and below it a hall under the turf, where the cavern paintings hang by lantern light and old roots come through the
 * ceiling. Its far side comes out through the cliff onto a balcony over the clouds, under the island. Nothing of it stands above the grass
 * but the low parapet round the stair; the rest is cut from the land's own rock, in the land's own beds.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CAVE, CAVE_FACE, CAVE_PARTS as P, caveFloorAt, outOfCave, stairMid, WELL } from "./below-map";
import { farEdge, farGround, MID } from "./far-map";
import { worn } from "./land";
import { noise3, surfaceNets } from "./nets";
import { loadMeshes } from "./scanned";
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
  const f = caveFloorAt(0, v) - 0.3; // a hand below the treads, so that the rock never shows through them
  const door = v < WELL.face ? Math.max(f - y, Math.abs(u) - WELL.wall, ends(v, WELL.head - 0.6, 2.4)) : Math.max(arch(u, y - f, 1.15, 1.6, 0.95), ends(v, WELL.head - 0.6, 2.4)); // open to the sky as far as the face
  const landing = Math.max(arch(v - 1.8, y - CAVE.mid + 0.14, 1.15, 1.65, 0.95), ends(u, -1.2, 1.9));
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

  /* the rock: the land itself about the passages; only the faces that look into them under the turf are drawn */
  const LO = new V(-4.6, CAVE.low - 3.6, -4.4), HI = new V(28.6, 11.2, 11.4), C2 = 0.5, NU = Math.ceil((HI.x - LO.x) / C2) + 1, NV = Math.ceil((HI.z - LO.z) / C2) + 1;
  const ground = new Float32Array(NU * NV), rim = new Float32Array(NU * NV);
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const [x, z] = outOfCave(LO.x + i * C2, LO.z + j * C2); ground[i + j * NU] = farGround(x, z); rim[i + j * NU] = farEdge(x, z); }
  const look = (a: Float32Array, u: number, v: number) => { const fu = Math.min(NU - 1.001, Math.max(0, (u - LO.x) / C2)), fv = Math.min(NV - 1.001, Math.max(0, (v - LO.z) / C2)), i = Math.floor(fu), j = Math.floor(fv), s = fu - i, t = fv - j, k = i + j * NU;
    return (a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + NU] * (1 - s) + a[k + NU + 1] * s) * t; };
  /** Metres inside rock, positive: the land under its turf and inside its cliff (flat where the hall comes out). */
  const inside = (u: number, y: number, v: number) => {
    const g = look(ground, u, v), e = look(rim, u, v), t = Math.max(0, (g - 0.5 - y) / 19), back = 9 * t ** 2.2 - 0.15;
    const face = u > 14.2 && u < 24.8 && y < CAVE.low + 5.6 ? CAVE_FACE - v : 99;
    return Math.min(g - y, e - back, face);
  };
  const rock = (u: number, y: number, v: number) => {
    const { all: a } = air(u, y, v), fine = n(u * 1.3 + 9, y * 1.5, v * 1.3, 2) - 0.5, wild = n(u * 0.31, y * 0.37, v * 0.31, 3) - 0.5;
    const floor = caveFloorAt(Math.max(-1, Math.min(26, u)), v), over = y - floor;
    const smooth = a > -0.25 && a < 1.1 ? 0.06 + 0.32 * S(over, 1.2, 2.9) : 0.3; // walls flat to above a painting's height
    const hall = u > P.hall.u0 - 0.5 && u < P.hall.u1 + 0.5 && over < 2.9 ? 0.25 : 1, s0 = y / 0.42 + 0.35 * n(u * 0.12, 7, v * 0.12, 2), bed = s0 - Math.floor(s0); // bedding planes, each softer layer worn back a little
    const worn2 = (0.07 * S(bed, 0.72, 0.93) - 0.035) * hall + 0.2 * (n(u * 0.33 + 3, y * 0.45, v * 0.33, 2) - 0.5) * hall;
    return Math.max(-inside(u, y, v) + wild * 0.5 * (a > 1.1 ? 1 : 0.3), -a + worn2) + fine * smooth;
  };
  const stone = kit.surface(nm("caverock", new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })), "rock");
  const ready = (async () => {
    const g = await surfaceNets(rock, LO, HI, fancy ? 0.36 : rough ? 1 : 0.5, () => kit.rest(0));
    const p = g.attributes.position, nr = g.attributes.normal, col = new Float32Array(p.count * 3), idx = g.index!.array, keep: number[] = [];
    // keep what looks into the passages under the turf; the rest is the land, which draws itself, and the open stair, which its walls line
    const wanted = (u: number, y: number, v: number, nv: number) => {
      const a = air(u, y, v).all;
      return a < 0.75 && y < look(ground, u, v) - 0.12 && v > WELL.face - 0.05 && !(nv > 0.55 && v > CAVE_FACE - 0.35 && a > 0.12); // not the cliff about the opening, which the land draws
    };
    for (let k = 0; k < idx.length; k += 3) {
      const [a, b, c] = [idx[k], idx[k + 1], idx[k + 2]], u = (p.getX(a) + p.getX(b) + p.getX(c)) / 3, y = (p.getY(a) + p.getY(b) + p.getY(c)) / 3, v = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3;
      if (wanted(u, y, v, (nr.getZ(a) + nr.getZ(b) + nr.getZ(c)) / 3)) keep.push(a, b, c);
    }
    g.setIndex(keep);
    const shade = new Float32Array(p.count); { const q = new V(), nn = new V(); for (let i = 0; i < p.count; i++) { if (i % 4000 === 0) await kit.rest(0); q.set(p.getX(i), p.getY(i), p.getZ(i)); nn.set(nr.getX(i), nr.getY(i), nr.getZ(i)).normalize(); let k = 0; for (const d of [0.25, 0.6, 1.3]) k += Math.min(1, Math.max(0, rock(q.x + nn.x * d, q.y + nn.y * d, q.z + nn.z * d) / d)); shade[i] = 0.42 + 0.58 * (k / 3); } } // how open each point lies
    for (let i = 0; i < p.count; i++) { // the land's own beds of cream, gold and rust
      const [x, z] = outOfCave(p.getX(i), p.getZ(i)), w = worn(x - MID.x, p.getY(i), z - MID.z, 2.6).c, deep = air(p.getX(i), p.getY(i), p.getZ(i)).all < 0.7 ? 0.86 : 1;
      col.set([w[0] * deep * shade[i], w[1] * deep * shade[i], w[2] * deep * shade[i]], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const m = put(g, stone); m.castShadow = m.receiveShadow = true; return m;
  })();

  /* treads down the stair, flags at the door and on the landing, and the balcony on its brackets */
  const treads: THREE.BufferGeometry[] = [], flags: THREE.BufferGeometry[] = [];
  { const n = 32, run = (P.stair.u1 - P.stair.u0) / n; for (let i = 0; i < n; i++) { const a = P.stair.u0 + i * run, top = caveFloorAt(a, 9) - (CAVE.mid - CAVE.low) / n / 2, w = 2.18 + (rnd() - 0.5) * 0.08; treads.push(box(run + 0.03, 0.42, w).translate(a + run / 2, top - 0.21, stairMid(a + run / 2) + (rnd() - 0.5) * 0.05)); } }
  { const n = 24, run = (WELL.foot - WELL.head) / n, rise = (CAVE.top - CAVE.mid) / n; // the open stair: two stones to each step
    for (let i = 0; i < n; i++) { const v = WELL.head + i * run, top = CAVE.top - i * rise + (rnd() - 0.5) * 0.008, low = CAVE.mid - 0.6; treads.push(box(2.2, top - low, run + 0.01).translate(0, (top + low) / 2, v + run / 2)); } } // each step one stone, the full width, standing on the rock beneath
  for (let u = -0.9; u < 1.7; u += 0.62) flags.push(box(0.58, 0.2, 2.1).translate(u + 0.31, CAVE.mid - 0.1, 1.8));
  const B = P.balcony;
  for (let u = B.u0; u < B.u1 - 0.01; u += 0.78) for (let v = 7.5; v < B.v1 - 0.01; v += 0.6) flags.push(box(0.76, 0.22, 0.58).translate(u + 0.39, CAVE.low - 0.11 + (rnd() - 0.5) * 0.01, v + 0.3));
  put(mergeGeometries(treads)!, mats.stone); put(mergeGeometries(flags)!, mats.marble);
  put(box(B.u1 - B.u0 + 0.3, 0.5, B.v1 - 6.6 + 0.2), mats.stone, (B.u0 + B.u1) / 2, CAVE.low - 0.47, (6.6 + B.v1) / 2 + 0.05);
  /* a balustrade on the open sides */
  const post = new THREE.LatheGeometry([[0.07, 0], [0.07, 0.06], [0.05, 0.1], [0.065, 0.32], [0.085, 0.45], [0.06, 0.6], [0.045, 0.68], [0.07, 0.74], [0.07, 0.8]].map(([a, b]) => new THREE.Vector2(a, b)), fancy ? 12 : 8), posts: THREE.Matrix4[] = [], m4 = new THREE.Matrix4();
  const rail = (ax: number, az: number, bx: number, bz: number) => { const l = Math.hypot(bx - ax, bz - az), k = Math.round(l / 0.2); for (let i = 0; i <= k; i++) posts.push(m4.clone().makeTranslation(ax + ((bx - ax) * i) / k, CAVE.low, az + ((bz - az) * i) / k)); put(box(l + 0.2, 0.1, 0.24).rotateY(-Math.atan2(bz - az, bx - ax)), mats.marble, (ax + bx) / 2, CAVE.low + 0.85, (az + bz) / 2); put(box(l + 0.16, 0.08, 0.2).rotateY(-Math.atan2(bz - az, bx - ax)), mats.stone, (ax + bx) / 2, CAVE.low + 0.04, (az + bz) / 2); };
  rail(B.u0 + 0.15, CAVE_FACE + 0.3, B.u0 + 0.15, B.v1 - 0.12); rail(B.u0 + 0.15, B.v1 - 0.12, B.u1 - 0.15, B.v1 - 0.12); rail(B.u1 - 0.15, B.v1 - 0.12, B.u1 - 0.15, CAVE_FACE + 0.3);
  { const im = new THREE.InstancedMesh(post, mats.marble, posts.length); posts.forEach((q, i) => im.setMatrixAt(i, q)); all.add(im); }
  /* the open stair's walls of dressed sandstone, a low parapet round it on the grass, piers at its head, and the face with its arched door */
  { const blocks: THREE.BufferGeometry[] = [], cap: THREE.BufferGeometry[] = [], tone = new THREE.Color(), T = CAVE.top + 0.42;
    const block = (g: THREE.BufferGeometry, warm = 1) => { const l = (0.86 + rnd() * 0.2) * warm; tone.setRGB(0.83 * l, (0.7 + rnd() * 0.03) * l, (0.52 + rnd() * 0.04) * l); g = g.index ? g.toNonIndexed() : g; const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) tone.toArray(c, i); g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.deleteAttribute("uv"); blocks.push(g); };
    // the side walls: courses about a foot high, every stone its own length and a little proud or shy of the face
    for (const s of [-1, 1]) {
      const face = s * (WELL.half + 0.05);
      for (let y = CAVE.mid - 0.35, row = 0; y < T - 0.05; row++) {
        const h = 0.28 + rnd() * 0.08, top = Math.min(T, y + h);
        for (let v = WELL.head + (row % 2 ? 0 : -0.3); v < WELL.face + 0.1; ) {
          const l = 0.55 + rnd() * 0.45, a = Math.max(v, WELL.head), b = Math.min(v + l, WELL.face + 0.45); v += l;
          if (b - a < 0.08 || caveFloorAt(0, b) - 0.4 > top) continue; // below the steps nobody sees
          const proud = (rnd() - 0.5) * 0.02; block(box(0.36, top - y - 0.012, b - a - 0.012).translate(face + s * (0.18 - proud), (y + top) / 2, (a + b) / 2));
        }
        y = top;
      }
      put(box(0.3, T - CAVE.mid + 0.4, WELL.face - WELL.head - 0.15), mats.stone, face + s * 0.2, (T + CAVE.mid - 0.4) / 2, (WELL.head + 0.35 + WELL.face + 0.2) / 2); // mortar behind the joints, stopping short of the piers
      for (let v = WELL.head - 0.05; v < WELL.face + 0.4; v += 0.92) cap.push(box(0.6, 0.13, Math.min(0.9, WELL.face + 0.45 - v)).translate(s * 1.26, T + 0.065, v + Math.min(0.9, WELL.face + 0.45 - v) / 2));
      // a pier at the head on each side, with a cap
      block(box(0.5, 0.62, 0.5).translate(s * 1.27, CAVE.top + 0.31, WELL.head + 0.05), 1.03); cap.push(box(0.58, 0.1, 0.58).translate(s * 1.27, CAVE.top + 0.67, WELL.head + 0.05)); cap.push(new THREE.ConeGeometry(0.3, 0.16, 4).rotateY(Math.PI / 4).translate(s * 1.27, CAVE.top + 0.8, WELL.head + 0.05));
    }
    // the face across the foot, where the stair goes in under the turf: stones round an arch, and a ring of voussoirs
    const f = caveFloorAt(0, WELL.face), spring = f + 1.45, R = 1.05, ring = 0.36;
    for (let y = f - 0.3, row = 0; y < T - 0.05; row++) {
      const h = 0.28 + rnd() * 0.08, top = Math.min(T, y + h);
      for (let u = -WELL.wall + (row % 2 ? 0 : -0.25); u < WELL.wall; ) {
        const l = 0.5 + rnd() * 0.4, a = Math.max(u, -WELL.wall), b = Math.min(u + l, WELL.wall); u += l;
        const m = (y + top) / 2, inOpen = (x: number) => Math.abs(x) < R + ring && (m < spring || Math.hypot(x, m - spring) < R + ring);
        if (b - a < 0.08 || inOpen(a + 0.02) || inOpen(b - 0.02) || inOpen((a + b) / 2)) continue;
        block(box(b - a - 0.012, top - y - 0.012, 0.42).translate((a + b) / 2, m, WELL.face + 0.21));
      }
      y = top;
    }
    for (const s of [-1, 1]) for (let y = f; y < spring - 0.05; ) { const h = Math.min(0.42 + rnd() * 0.1, spring - y); block(box(ring, h - 0.012, 0.46).translate(s * (R + ring / 2), y + h / 2, WELL.face + 0.21), 1.04); y += h; } // the jambs
    { const K = 11; for (let k = 0; k < K; k++) { const a0 = Math.PI - (k / K) * Math.PI, a1 = Math.PI - ((k + 1) / K) * Math.PI, sh = new THREE.Shape(), r0 = R, r1 = R + ring + (k === (K - 1) / 2 ? 0.08 : 0);
      sh.moveTo(Math.cos(a0 - 0.004) * r0, Math.sin(a0 - 0.004) * r0); sh.lineTo(Math.cos(a0 - 0.004) * r1, Math.sin(a0 - 0.004) * r1); sh.lineTo(Math.cos(a1 + 0.004) * r1, Math.sin(a1 + 0.004) * r1); sh.lineTo(Math.cos(a1 + 0.004) * r0, Math.sin(a1 + 0.004) * r0);
      block(new THREE.ExtrudeGeometry(sh, { depth: 0.46, bevelEnabled: false }).translate(0, spring, WELL.face - 0.02), 1.05); } }
    { const sh = new THREE.Shape(), lo = f - 0.3; sh.moveTo(-WELL.wall, lo); sh.lineTo(-R, lo); sh.lineTo(-R, spring); for (let k = 1; k < 24; k++) { const a = Math.PI - (k / 24) * Math.PI; sh.lineTo(Math.cos(a) * R, spring + Math.sin(a) * R); } sh.lineTo(R, spring); sh.lineTo(R, lo); sh.lineTo(WELL.wall, lo); sh.lineTo(WELL.wall, T); sh.lineTo(-WELL.wall, T); sh.closePath();
      put(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }).translate(0, 0, WELL.face + 0.4), mats.stone); } // the mortar behind the face, open through the arch to the stair going down
    for (let u = -WELL.wall - 0.16; u < WELL.wall + 0.1; u += 0.98) cap.push(box(Math.min(0.96, WELL.wall + 0.18 - u), 0.13, 0.62).translate(u + Math.min(0.96, WELL.wall + 0.18 - u) / 2, T + 0.065, WELL.face + 0.24));
    cap.push(box(2 * WELL.wall + 0.3, 0.1, 0.5).translate(0, CAVE.top + 0.0, WELL.head - 0.32)); // the sill at the head, where the grass meets the first step
    const ashlar = kit.surface(nm("ashlar", new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })), "rock");
    for (const q of cap) block(q, 1.12); put(mergeGeometries(blocks)!, ashlar);
  }
  /* where the hall comes out through the cliff: a frame of dressed stone round the opening */
  { const ring: THREE.BufferGeometry[] = []; for (const s of [-1, 1]) ring.push(box(0.5, 2.05, 0.5).translate(19.5 + s * 2.5, CAVE.low + 1.0, CAVE_FACE + 0.05)); const arc = new THREE.TorusGeometry(2.5, 0.27, 8, fancy ? 24 : 14, Math.PI); arc.scale(1, 1.4 / 2.5 * 1.25, 1); ring.push(arc.translate(19.5, CAVE.low + 2.0, CAVE_FACE + 0.05)); put(mergeGeometries(ring.map((q) => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute("uv"); return q; }))!, mats.stone); }
  kit.shadowed(all);

  /* lanterns on brackets: down the stair, and between the paintings in the hall */
  const lamp = nm("lantern", new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(1, 0.62, 0.26), emissiveIntensity: 2.4 })), iron = nm("iron", new THREE.MeshStandardMaterial({ color: 0x1d1a17, roughness: 0.55, metalness: 0.5 }));
  const lanterns: [number, number, number, number][] = [[1.1, CAVE.mid + 1.95, 2.78, Math.PI], [-WELL.half + 0.02, caveFloorAt(0, -3) + 1.9, -3, Math.PI / 2], [WELL.half - 0.02, caveFloorAt(0, -3) + 1.9, -3, -Math.PI / 2], ...[4.6, 8.4, 12.2].map((u): [number, number, number, number] => [u, caveFloorAt(u, 9) + 2.05, stairMid(u) - 1.0, 0]), ...[14.35, 17.65, 20.95, 24.25].map((u): [number, number, number, number] => [u, CAVE.low + 2.45, 2.48, 0]), [25.4, CAVE.low + 2.45, 5.05, -Math.PI / 2]];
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

  /* fallen stone along the foot of the walls, scanned from life: in the hall, at the landing and by the foot of the stair */
  const rubble = (async () => {
    const geos = await loadMeshes("scan-rocks").catch(() => null); if (!geos) return; const spots: THREE.Matrix4[][] = [[], [], []], q = new THREE.Quaternion(), e = new THREE.Euler();
    const drop = (u: number, v: number, y: number, s: number) => spots[Math.floor(rnd() * 3)].push(new THREE.Matrix4().compose(new V(u, y - s * 0.25, v), q.clone().setFromEuler(e.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28)), new V(s, s * (0.5 + rnd() * 0.4), s)));
    for (let i = 0; i < (fancy ? 140 : 60); i++) { const u = P.hall.u0 + 0.2 + rnd() * (P.hall.u1 - P.hall.u0 - 0.4), side = rnd() < 0.5, v = side ? P.hall.v0 + 0.15 + rnd() * rnd() * 0.5 : P.hall.v1 - 0.15 - rnd() * rnd() * 0.5; drop(u, v, CAVE.low, (0.04 + rnd() * rnd() * 0.16) * (rnd() < 0.15 ? 2 : 1)); }
    for (let i = 0; i < (fancy ? 60 : 24); i++) { const u = P.stair.u0 + rnd() * (P.stair.u1 - P.stair.u0), s2 = rnd() < 0.5 ? -1 : 1, v = stairMid(u) + s2 * (1.02 + rnd() * 0.1); drop(u, v, caveFloorAt(u, 9) + 0.02, 0.03 + rnd() * rnd() * 0.08); }
    for (let i = 0; i < (fancy ? 30 : 12); i++) { const u = -0.95 + rnd() * 2.5, v = rnd() < 0.5 ? 0.85 + rnd() * 0.15 : 2.7 + rnd() * 0.12; drop(u, v, CAVE.mid, 0.04 + rnd() * rnd() * 0.1); }
    spots.forEach((list, k) => { const g = geos.get(`r${k}`); if (!g || !list.length) return; const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ map: kit.scan(`scan-r${k}_col`, true), normalMap: kit.scan(`scan-r${k}_nrm`), roughness: 0.95, color: new THREE.Color(1.05, 0.85, 0.65) }), list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.receiveShadow = true; loose.add(im); });
  })();
  return {
    ready: Promise.all([ready, rubble]).then(() => undefined), group: all, loose,
    /** Let it all go again. */
    wipe() { for (const g of [all, loose]) { g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); g.removeFromParent(); } },
  };
}
