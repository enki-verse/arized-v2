/*
 * The quiet courtyard: four white walls with one gate, flags underfoot, and in the middle one old tree, half hollow, whose long limb leans
 * out over two wooden posts that hold it up. Along the north wall a vine grows over a frame of timber, with a hearth beneath it where a
 * fire burns in the evening.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COURT as C, FIRE, OLD_TREE as T, outOfCourt, VINE } from "./below-map";
import { makeLeafage } from "./leafage";
import { roofMat } from "./library";
import type { Kit } from "./kit";

const V = THREE.Vector3, box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** A tube that narrows from `r0` to `r1` along a curve, with a little bark-like wobble; the uv runs round it and along it in metres. */
function limb(curve: THREE.Curve<THREE.Vector3>, r0: number, r1: number, seg: number, round: number, seed: number) {
  const g = new THREE.TubeGeometry(curve, seg, 1, round), p = g.attributes.position, uv = g.attributes.uv, q = new V(), long = curve.getLength();
  for (let a = 0; a <= seg; a++) { curve.getPointAt(a / seg, q); const t = a / seg, r = r0 + (r1 - r0) * t ** 0.8; for (let b = 0; b <= round; b++) { const k = a * (round + 1) + b, w = 1 + 0.08 * Math.sin(b * 2.1 + a * 1.3 + seed) + 0.05 * Math.sin(b * 5.3 + seed * 3); p.setXYZ(k, q.x + (p.getX(k) - q.x) * r * w, q.y + (p.getY(k) - q.y) * r * w, q.z + (p.getZ(k) - q.z) * r * w); uv.setXY(k, (b / round) * r * 6.28, t * long); } }
  g.computeVertexNormals(); return g;
}

export function makeCourtyard(to: THREE.Object3D, kit: Kit) {
  const { mats, nm, fancy } = kit, all = new THREE.Group(), loose = new THREE.Group(), rnd = kit.dice(191), s = C.s, w = C.wall;
  for (const g of [all, loose]) { g.position.set(C.x, C.y, C.z); g.rotation.y = C.turn; to.add(g); g.updateMatrixWorld(true); } all.userData.area = "courtyard";
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, turn = 0, g: THREE.Object3D = all) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.y = turn; g.add(q); return q; };
  const seg = (ax: number, az: number, bx: number, bz: number, r = 0.22) => { const [a, b] = [outOfCourt(ax, az), outOfCourt(bx, bz)]; kit.segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r }); };
  const circ = (u: number, v: number, r: number) => { const [x, z] = outOfCourt(u, v); kit.circs.push({ x, z, r }); };
  const lime = kit.surface(nm("whitewash", new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.95 })), "plaster"), roof = roofMat(kit);
  const bark = nm("bark", new THREE.MeshStandardMaterial({ map: kit.scan("scan-olive-bark_col", true), normalMap: kit.scan("scan-olive-bark_nrm"), normalScale: new THREE.Vector2(1.4, 1.4), color: new THREE.Color(1.7, 1.6, 1.5), roughness: 0.95, vertexColors: true }));
  const white = (g: THREE.BufferGeometry) => { g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
  const hollow = nm("hollow", new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 })), earth = nm("earth", new THREE.MeshStandardMaterial({ color: 0x6e5a40, roughness: 1 }));
  const timber = nm("timber", new THREE.MeshStandardMaterial({ map: kit.scan("old_planks_02_col", true), color: new THREE.Color(1.9, 1.75, 1.6), roughness: 0.9 }));

  /* the walls: whitewash on a plinth of stone, with piers at the corners and buttresses between, and a ridge of round tiles along the top; an arched gate in the east */
  const out = s + w / 2, L = 2 * s + 2 * w, low = C.tall - 0.35, tiles: THREE.Matrix4[] = [], m4 = new THREE.Matrix4(), cap: THREE.BufferGeometry[] = [], plinth: THREE.BufferGeometry[] = [];
  const tileRow = (x0: number, z0: number, x1: number, z1: number, y: number) => { const l = Math.hypot(x1 - x0, z1 - z0), k = Math.round(l / 0.24), a = Math.atan2(x1 - x0, z1 - z0); for (let i = 0; i < k; i++) { const t = (i + 0.5) / k; tiles.push(m4.clone().compose(new V(x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)), new V(1, 1, 1))); } };
  // east and west run the whole length; north and south fit between them, so that no two faces lie on one another at the corners
  for (const [x, z, turn, len] of [[out, 0, 0, L], [-out, 0, 0, L], [0, -out, Math.PI / 2, 2 * s]] as const) { put(box(w, low, len), lime, x, low / 2 - 0.15, z, turn); }
  { const g = kit.arched(2 * s, low + 0.15, w, 2 * C.gate, 2.35).translate(0, -0.15, -w / 2); put(g, lime, 0, 0, out, Math.PI); put(box(2 * C.gate + 0.5, 0.18, w + 0.06), mats.stone, 0, 0.03, out); }
  for (const [ax, az, bx, bz] of [[out, -out, out, out], [-out, -out, -out, out], [-out, -out, out, -out], [-out, out, out, out]] as const) {
    const lx = bx - ax, lz = bz - az, len = Math.hypot(lx, lz), turn = Math.atan2(lx, lz);
    plinth.push(box(w + 0.16, 0.42, len + 0.16).rotateY(turn).translate((ax + bx) / 2, 0.06, (az + bz) / 2));
    cap.push(box(w + 0.12, 0.08, len + 0.12).rotateY(turn).translate((ax + bx) / 2, low - 0.11, (az + bz) / 2)); tileRow(ax, az, bx, bz, low - 0.06);
  }
  const pier = (x: number, z: number, h: number, wide: number) => { put(box(wide, h, wide), lime, x, h / 2 - 0.15, z); plinth.push(box(wide + 0.16, 0.46, wide + 0.16).translate(x, 0.08, z)); cap.push(box(wide + 0.16, 0.1, wide + 0.16).translate(x, h - 0.1, z)); tiles.push(m4.clone().compose(new V(x, h - 0.02, z), new THREE.Quaternion(), new V(wide / 0.24, 1, wide / 0.24 * 0.4))); };
  for (const x of [-out, out]) for (const z of [-out, out]) pier(x, z, low + 0.55, 0.7);
  pier(out, -C.gate - 0.45, low + 0.38, 0.62); pier(out, C.gate + 0.45, low + 0.38, 0.62); // either side of the gate
  // buttresses on the outside, leaning in, to break the long walls
  for (const [x, z, nx, nz] of [[-out, -2.4, -1, 0], [-out, 2.4, -1, 0], [-2.4, -out, 0, -1], [2.4, -out, 0, -1], [-2.4, out, 0, 1]] as const) {
    const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.75, 0), new THREE.Vector2(0.75, 0.5), new THREE.Vector2(0.18, low - 0.25), new THREE.Vector2(0, low - 0.25)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.55, bevelEnabled: false }).translate(0, -0.15, -0.275), turn = Math.atan2(nx, nz) - Math.PI / 2;
    put(g, lime, x + nx * (w / 2), 0, z + nz * (w / 2), turn);
  }
  put(mergeGeometries(plinth)!, mats.stone); put(mergeGeometries(cap)!, mats.stone);
  { const tile = new THREE.CylinderGeometry(0.13, 0.13, 0.25, 8, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), im = new THREE.InstancedMesh(tile, roof, tiles.length); tiles.forEach((q, i) => im.setMatrixAt(i, q)); im.castShadow = true; all.add(im); }
  seg(out, -out, out, out); seg(-out, -out, -out, out); seg(-out, -out, out, -out); seg(-out, out, -C.gate - 0.05, out); seg(C.gate + 0.05, out, out, out); // the gate is in the east wall, v = out
  // ivy over the outside of the walls, thick at the foot of the piers and thinning upwards
  { const ivy: { p: THREE.Vector3; n: THREE.Vector3; s: number; k: number }[] = [];
    for (const [x, z, nx, nz, from, to] of [[-out, 0, -1, 0, -out, out], [0, -out, 0, -1, -out, out], [out, 0, 1, 0, -out, -C.gate - 0.9], [0, out, 0, 1, -out, out]] as const)
      for (let i = 0; i < (fancy ? 120 : 60); i++) { const t = from + rnd() * (to - from), y = Math.pow(rnd(), 1.6) * (low - 0.2), along = nx ? new V(0, 0, 1) : new V(1, 0, 0), clump = Math.sin(t * 1.3 + x) + Math.sin(t * 0.5 + z * 2); if (clump < 0.2 + y * 0.35) continue;
        ivy.push({ p: new V(x + nx * (w / 2 + 0.06), y, z + nz * (w / 2 + 0.06)).addScaledVector(along, t), n: new V(nx, 0.3, nz).normalize(), s: 0.32 + rnd() * 0.2, k: 0.7 + rnd() * 0.3 }); }
    loose.add(makeLeafage(kit).lay(ivy, 199, 0.45)); }

  /* the floor: flags round a ring of bare earth about the tree */
  { const flags: THREE.BufferGeometry[] = []; for (let u = -s; u < s - 0.01; u += 0.62) for (let v = -s; v < s - 0.01; v += 0.62) { const cu = u + 0.31, cv = v + 0.31; if (Math.hypot(cu - T.u, cv - T.v) < 2.45) continue; flags.push(box(0.6 + (rnd() - 0.5) * 0.02, 0.1, 0.6 + (rnd() - 0.5) * 0.02).translate(cu, 0.0 + (rnd() - 0.5) * 0.012, cv)); } put(mergeGeometries(flags)!, mats.stone); }
  put(new THREE.CylinderGeometry(2.42, 2.42, 0.08, fancy ? 48 : 28), earth, T.u, -0.02, T.v);
  put(new THREE.TorusGeometry(2.42, 0.07, 5, fancy ? 48 : 28).rotateX(Math.PI / 2), mats.marble, T.u, 0.02, T.v);

  /* the old tree: a gnarled trunk with a deep hollow on the side towards the gate, rising into three great limbs; the longest is held up by two posts */
  {
    const H = 2.7, na = fancy ? 56 : 32, ny = fancy ? 34 : 20, gap = { at: 0.55, half: 0.75 }, P: number[] = [], UV: number[] = [], CO: number[] = [], I: number[] = [];
    const lean = (y: number) => new V(0.12 * Math.sin(y * 0.9) - 0.05 * y, y, 0.08 * Math.sin(y * 0.7 + 1) + 0.03 * y);
    /** The hollow: how deep it is cut at an angle and height, 0 to 1. */
    const cavity = (a: number, y: number) => { const d = Math.abs(Math.atan2(Math.sin(a - gap.at), Math.cos(a - gap.at))) / gap.half, k = 1 - THREE.MathUtils.smoothstep(d, 0.55, 1.15); return k * THREE.MathUtils.smoothstep(y, -0.05, 0.25) * (1 - THREE.MathUtils.smoothstep(y, 1.45, 1.95)); };
    const R = (a: number, y: number) => {
      const t = Math.min(1, Math.max(0, y / H)), body = 0.92 - 0.32 * t - 0.25 * Math.max(0, (y - H) / 0.8);
      const roots = 1 + 1.1 * Math.exp(-Math.max(0, y) * 3.4) * (0.25 + 0.75 * Math.max(0, Math.cos(5 * a + 0.7 + 0.4 * Math.sin(3 * a))) ** 2);
      const gnarl = 1 + 0.07 * Math.sin(3 * a + 1 + y * 1.7) + 0.05 * Math.sin(7 * a - y * 2.3 + 2) + 0.035 * Math.sin(11 * a + y * 4.1) + 0.06 * Math.sin(9 * a + y * 0.5) * (0.6 + 0.4 * Math.sin(y * 1.3));
      return Math.max(0.12, body * roots * gnarl);
    };
    const rows: number[] = []; for (let j = 0; j <= ny; j++) rows.push(-0.15 + (j / ny) * (H + 0.75)); // past H the trunk rounds off inside the limbs
    let along = 0, prev: THREE.Vector3 | null = null;
    for (const y of rows) {
      const c = lean(y); if (prev) along += c.distanceTo(prev); prev = c;
      const ring: THREE.Vector3[] = []; for (let i = 0; i <= na; i++) { const a = (i / na) * Math.PI * 2, r = R(a, y) * (1 - 0.72 * cavity(a, y)); ring.push(new V(c.x + Math.sin(a) * r, y, c.z + Math.cos(a) * r)); }
      let round = 0; ring.forEach((q, i) => { if (i) round += q.distanceTo(ring[i - 1]); const a = (i / na) * Math.PI * 2, k = cavity(a, y), dark = 1 - 0.78 * k; P.push(q.x, q.y, q.z); UV.push(round / 1.1, along / 1.1); CO.push(dark * 0.95, dark * 0.86, dark * 0.78); });
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < na; i++) { const k = j * (na + 1) + i; I.push(k, k + 1, k + na + 2, k, k + na + 2, k + na + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(CO, 3)); g.setIndex(I); g.computeVertexNormals();
    put(g, bark, T.u, 0, T.v);
    // limbs: from the top of the trunk; the third leans far out towards the gate and the south
    const base = new V(T.u, 0, T.v).add(lean(H - 0.45)), limbs: { c: THREE.CatmullRomCurve3; r: number }[] = [];
    const grow = (pts: THREE.Vector3[], r0: number, r1: number) => { const c = new THREE.CatmullRomCurve3(pts); limbs.push({ c, r: r1 }); put(white(limb(c, r0, r1, fancy ? 22 : 14, fancy ? 14 : 9, limbs.length)), bark); return c; };
    grow([base.clone().add(new V(-0.2, 0, 0.1)), base.clone().add(new V(-0.9, 1.4, -0.4)), base.clone().add(new V(-1.6, 3.2, -1.1)), base.clone().add(new V(-1.7, 4.6, -2.0))], 0.5, 0.12);
    grow([base.clone().add(new V(0.15, 0, -0.2)), base.clone().add(new V(1.0, 1.6, -0.9)), base.clone().add(new V(1.9, 3.1, -1.4)), base.clone().add(new V(2.2, 4.2, -2.4))], 0.48, 0.11);
    const long = grow([base.clone().add(new V(0.1, -0.1, 0.25)), base.clone().add(new V(-0.4, 0.4, 1.6)), base.clone().add(new V(-1.4, 0.55, 3.2)), base.clone().add(new V(-2.4, 0.55, 4.4)), base.clone().add(new V(-3.0, 0.95, 5.15))], 0.46, 0.13);
    // smaller boughs off each limb, and the leaves at their ends
    const leaves: { p: THREE.Vector3; n: THREE.Vector3; s: number; k: number }[] = [], q = new V(), tq = new V();
    for (const { c } of limbs) for (let k = 0; k < (fancy ? 7 : 5); k++) {
      const t = 0.35 + rnd() * 0.6; c.getPointAt(t, q); c.getTangentAt(t, tq); const side = new V(rnd() - 0.5, 0.6 + rnd() * 0.6, rnd() - 0.5).normalize().add(tq.clone().multiplyScalar(0.4)).normalize(), l = 1.2 + rnd() * 1.6;
      const end = q.clone().addScaledVector(side, l), mid = q.clone().addScaledVector(side, l * 0.5).add(new V(0, 0.2, 0)); put(white(limb(new THREE.CatmullRomCurve3([q.clone(), mid, end]), 0.09, 0.025, 6, 5, k)), bark);
      for (let j = 0; j < (fancy ? 16 : 9); j++) leaves.push({ p: end.clone().add(new V((rnd() - 0.5) * 1.8, (rnd() - 0.3) * 1.2, (rnd() - 0.5) * 1.8)), n: side.clone(), s: 0.7 + rnd() * 0.5, k: 0.85 + rnd() * 0.3 });
    }
    for (const { c } of limbs) for (let j = 0; j < (fancy ? 22 : 12); j++) { c.getPointAt(0.7 + rnd() * 0.3, q); leaves.push({ p: q.clone().add(new V((rnd() - 0.5) * 2.2, (rnd() - 0.2) * 1.4, (rnd() - 0.5) * 2.2)), n: new V(rnd() - 0.5, 1, rnd() - 0.5).normalize(), s: 0.7 + rnd() * 0.6, k: 0.8 + rnd() * 0.3 }); }
    const leafage = makeLeafage(kit); loose.add(leafage.lay(leaves, 193));
    // the two posts, each with a fork at its head and a pad of sacking where the limb rests
    for (const t of [0.52, 0.86]) {
      long.getPointAt(t, q); const foot = new V(q.x + 0.05, 0, q.z + 0.05), head = q.clone().setY(q.y - 0.2);
      put(limb(new THREE.LineCurve3(foot, head), 0.1, 0.085, 4, 7, t * 10), timber);
      for (const e of [-1, 1]) put(limb(new THREE.LineCurve3(head.clone(), head.clone().add(new V(e * 0.2, 0.28, 0))), 0.06, 0.05, 2, 6, e), timber);
      put(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10).rotateZ(Math.PI / 2), earth, head.x, head.y + 0.12, head.z);
      circ(foot.x, foot.z, 0.22);
    }
    circ(T.u, T.v, T.r + 0.15);
  }

  /* the vine on its frame of timber along the north wall, and the hearth beneath it */
  {
    const posts = [VINE.v0 + 0.1, -1.95, 0.35, VINE.v1 - 0.1], u0 = VINE.u0, u1 = s;
    for (const v of posts) { put(box(0.14, VINE.tall, 0.14), timber, u0, VINE.tall / 2, v); circ(u0, v, 0.16); put(box(u1 - u0 + 0.1, 0.12, 0.1), timber, (u0 + u1) / 2, VINE.tall + 0.06, v); }
    for (const u of [u0, (u0 + u1) / 2, u1 - 0.15]) put(box(0.1, 0.1, VINE.v1 - VINE.v0 + 0.3), timber, u, VINE.tall + 0.17, (VINE.v0 + VINE.v1) / 2);
    // the old stem twists up two of the posts and runs along the top
    for (const v of [posts[0], posts[2]]) { const pts: THREE.Vector3[] = []; for (let k = 0; k <= 10; k++) { const t = k / 10, a = t * 9; pts.push(new V(u0 + Math.sin(a) * 0.13, t * (VINE.tall + 0.15), v + Math.cos(a) * 0.13)); } put(white(limb(new THREE.CatmullRomCurve3(pts), 0.06, 0.035, 30, 5, v)), bark); }
    const vineLeaves: { p: THREE.Vector3; n: THREE.Vector3; s: number; k: number }[] = [];
    for (let i = 0; i < (fancy ? 200 : 110); i++) { const u = u0 - 0.2 + rnd() * (u1 - u0 + 0.2), v = VINE.v0 - 0.2 + rnd() * (VINE.v1 - VINE.v0 + 0.4); vineLeaves.push({ p: new V(u, VINE.tall + 0.25 + rnd() * 0.25 - (u < u0 + 0.3 ? rnd() * 0.6 : 0), v), n: new V((rnd() - 0.5) * 0.6, 1, (rnd() - 0.5) * 0.6).normalize(), s: 0.6 + rnd() * 0.35, k: 0.9 + rnd() * 0.35 }); }
    loose.add(makeLeafage(kit).lay(vineLeaves, 197, 0.5));
    const grape = new THREE.SphereGeometry(0.035, 7, 5), bunch: THREE.Matrix4[] = [], m4 = new THREE.Matrix4();
    for (let b = 0; b < (fancy ? 22 : 12); b++) { const u = u0 + 0.2 + rnd() * (u1 - u0 - 0.4), v = VINE.v0 + rnd() * (VINE.v1 - VINE.v0); for (let k = 0; k < 26; k++) { const t = k / 26, r = 0.09 * (1 - t) + 0.02; bunch.push(m4.clone().makeTranslation(u + (rnd() - 0.5) * r * 2, VINE.tall + 0.08 - t * 0.28, v + (rnd() - 0.5) * r * 2)); } }
    { const im = new THREE.InstancedMesh(grape, new THREE.MeshStandardMaterial({ color: 0x4a2552, roughness: 0.35 }), bunch.length); bunch.forEach((q, i) => im.setMatrixAt(i, q)); loose.add(im); }
    // the hearth: a ring of stones, ash, and logs laid ready
    const stones: THREE.BufferGeometry[] = []; for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; stones.push(new THREE.DodecahedronGeometry(0.13 + rnd() * 0.04, 0).scale(1.3, 0.75, 1).rotateY(a).translate(FIRE.u + Math.sin(a) * FIRE.r, 0.08, FIRE.v + Math.cos(a) * FIRE.r)); }
    put(mergeGeometries(stones.map((g) => g.index ? g.toNonIndexed() : g))!, mats.stone);
    put(new THREE.CircleGeometry(FIRE.r - 0.08, 20).rotateX(-Math.PI / 2), nm("ash", new THREE.MeshStandardMaterial({ color: 0x4a4440, roughness: 1 })), FIRE.u, 0.06, FIRE.v);
    for (let k = 0; k < 4; k++) put(new THREE.CylinderGeometry(0.06, 0.07, 0.75, 7).rotateZ(Math.PI / 2 - 0.35).rotateY((k / 4) * Math.PI * 2 + 0.3).translate(0, 0.16, 0), nm("charred", new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 1 })), FIRE.u, 0, FIRE.v, 0);
    circ(FIRE.u, FIRE.v, FIRE.r + 0.1);
    // a bench against the wall facing the hearth, and one by the tree
    for (const [u, v, turn, l] of [[s - 0.35, FIRE.v, Math.PI / 2, 1.9], [-3.4, -2.2, 0.6, 1.6]] as const) { const g = new THREE.Group(); g.position.set(u, 0, v); g.rotation.y = turn; all.add(g); put(box(l, 0.08, 0.42), timber, 0, 0.45, 0, 0, g); for (const e of [-1, 1]) put(box(0.1, 0.42, 0.38), mats.stone, e * (l / 2 - 0.15), 0.21, 0, 0, g); for (const e of [-1, 0, 1]) circ(u + e * Math.cos(turn) * l / 3, v - e * Math.sin(turn) * l / 3, 0.3); }
  }
  kit.shadowed(all);

  /* the fire itself, lit in the evening: tongues of flame that stand up from the logs, and a glow on the stones */
  const lit = { value: 0 }, time = { value: 0 };
  const flame = new THREE.ShaderMaterial({ uniforms: { lit, time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float lit, time; varying vec2 q;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 p = vec2(q.x - 0.5, q.y); float t = n(vec2(p.x * 5.0, p.y * 3.0 - time * 2.6)) * 0.6 + n(vec2(p.x * 11.0, p.y * 6.0 - time * 4.1)) * 0.4;
        float shape = smoothstep(0.5 - 0.42 * (1.0 - p.y), 0.0, abs(p.x)) * (1.0 - smoothstep(0.25, 1.0, p.y + t * 0.45));
        vec3 c = mix(vec3(1.0, 0.32, 0.05), vec3(1.0, 0.85, 0.4), smoothstep(0.2, 0.8, shape)); gl_FragColor = vec4(c * shape * lit * 1.6, 1.0); }` });
  const flames = new THREE.Group(); flames.position.set(FIRE.u, 0.12, FIRE.v); loose.add(flames);
  for (let k = 0; k < 3; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.95).translate(0, 0.47, 0), flame); p.rotation.y = (k / 3) * Math.PI; flames.add(p); }
  const glow = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { lit, time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float lit, time; varying vec2 q; void main() { float d = length(q) / 2.4, f = 0.85 + 0.15 * sin(time * 7.0) * sin(time * 3.1); gl_FragColor = vec4(vec3(1.0, 0.45, 0.12) * (1.0 - smoothstep(0.0, 1.0, d)) * lit * 0.35 * f, 1.0); }" }));
  glow.position.set(FIRE.u, 0.09, FIRE.v); glow.renderOrder = 2; loose.add(glow); flames.visible = glow.visible = false;

  return {
    group: all, loose,
    /** How lit the fire is, from 0 to 1. */
    get fire() { return lit.value; },
    set fire(f: number) { lit.value = f; flames.visible = glow.visible = f > 0.01; },
    update(t: number) { time.value = t; },
    wipe() { for (const g of [all, loose]) { g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); g.removeFromParent(); } },
  };
}
