/*
 * Small buildings out in the open: five wayside shelters with one painting each, a pavilion for four on the windy headland, the statue
 * whose hands hold water, and the round with the telescope.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { farGround } from "./far-map";
import { FAR_GROUND, groundLit } from "./baked";
import { fallSkin, type Mirror, sheet, waterSkin } from "./flow";
import { PAVILION, SHELTERS, STATUE, TELESCOPE } from "./garden-map";
import type { Kit } from "./kit";
import { roofMat } from "./library";

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const turned = (pts: [number, number][], n: number) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n);
/** Set a length of beam from one point to another. */
const beam = (a: THREE.Vector3, b: THREE.Vector3, w: number, h: number) => { const l = a.distanceTo(b), m = new THREE.Matrix4().lookAt(b, a, new THREE.Vector3(0, 1, 0)).setPosition(a.clone().lerp(b, 0.5)); return box(w, h, l).applyMatrix4(m); };
/** A sloping field of tiles between four corners: eaves left, eaves right, top right, top left. */
function tiles(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) {
  const along = b.clone().sub(a).normalize(), up = new THREE.Vector3().crossVectors(b.clone().sub(a), d.clone().sub(a)).normalize().cross(along), P: number[] = [], U: number[] = [], T = 2.1;
  for (const q of [a, b, c, a, c, d]) { P.push(q.x, q.y, q.z); const v = q.clone().sub(a); U.push(v.dot(along) / T, v.dot(up) / T); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}

export function makeShelters(to: THREE.Object3D, kit: Kit, mirror: Mirror, shapes: Map<string, THREE.BufferGeometry>) {
  const { mats, nm, fancy } = kit, V = THREE.Vector3, all = new THREE.Group(); all.userData.area = "garden"; to.add(all);
  const timber = nm("timber", new THREE.MeshStandardMaterial({ map: kit.scan("old_planks_02_col", true), color: new THREE.Color(1.9, 1.75, 1.6), roughness: 0.9 })), roof = roofMat(kit);
  const teal = kit.surface(nm("teal", new THREE.MeshStandardMaterial({ color: 0x7199a6, roughness: 0.95 })), "plaster");
  const wall = (g: THREE.Object3D, lx: number, lz: number, bx: number, bz: number, r: number) => { const a = new V(lx, 0, lz).applyMatrix4(g.matrixWorld), b = new V(bx, 0, bz).applyMatrix4(g.matrixWorld); kit.segs.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, r }); };
  const post = (g: THREE.Object3D, x: number, y: number, z: number, h: number, r: number) => { const c = new THREE.Mesh(turned([[r * 1.5, 0], [r * 1.5, 0.07], [r * 1.2, 0.1], [r * 1.28, 0.15], [r, 0.2], [r * 0.98, h * 0.4], [r * 0.84, h - 0.2], [r * 1.0, h - 0.17], [r * 1.02, h - 0.13], [r * 1.5, h - 0.07], [r * 1.5, h]], fancy ? 24 : 14), mats.stone); c.position.set(x, y, z); g.add(c); const p = new V(x, 0, z).applyMatrix4(g.matrixWorld); kit.circs.push({ x: p.x, z: p.z, r: r * 1.4 }); };

  /** A painted field with a narrow stone edge, behind a picture. */
  const field = (g: THREE.Object3D, w: number, h: number, m: THREE.Material, z: number, way = 1) => { const y = 1.55, put = (a: number, b: number, d: number, k: THREE.Material, x: number, v: number) => { const q = new THREE.Mesh(box(a, b, d), k); q.position.set(x, v, z + way * d * 0.5); g.add(q); }; put(w, h, 0.012, m, 0, y); for (const e of [-1, 1]) { put(0.06, h + 0.12, 0.04, mats.stone, e * (w / 2 + 0.03), y); put(w, 0.06, 0.04, mats.stone, 0, y + e * (h / 2 + 0.03)); } };

  /* ---- the wayside shelters ---- */
  for (const s of SHELTERS) {
    const g = new THREE.Group(), W = s.w / 2, D = s.d / 2, H = 2.42, add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; };
    g.position.set(s.x, s.y + s.up, s.z); g.rotation.y = s.turn; all.add(g); g.updateMatrixWorld(true);
    add(box(s.w + 0.3, 0.7, s.d + 0.3), mats.stone, 0, -0.35, 0); add(box(s.w - 0.5, 0.02, s.d - 0.5), mats.marble, 0, 0.004, 0.1);
    add(box(s.w, H, 0.28), mats.whitewash, 0, H / 2, -D + 0.14); field(g, 1.5, 1.72, teal, -D + 0.28); // the painted field behind the picture
    for (const e of [-1, 1]) {
      add(box(0.2, H, 0.8), mats.whitewash, e * (W - 0.1), H / 2, -D + 0.6); add(box(0.3, 0.09, 0.9), mats.stone, e * (W - 0.1), H + 0.045, -D + 0.62);
      post(g, e * (W - 0.14), 0, D - 0.16, H + 0.02, 0.095);
      add(box(0.15, 0.17, s.d + 0.5), timber, e * (W - 0.14), H + 0.13, 0.04);
      wall(g, e * (W - 0.1), -D + 0.1, e * (W - 0.1), -D + 0.95, 0.14);
    }
    wall(g, -W, -D + 0.14, W, -D + 0.14, 0.18);
    add(box(s.w + 0.1, 0.17, 0.15), timber, 0, H + 0.13, D - 0.16);
    // the gable: a king post and rafters in front, plaster behind
    const top = 0.78, y0 = H + 0.24, over = 0.24, zf = D + 0.3, zb = -D - 0.16, eave = W + over, drop = -over * (top / W);
    { const p = new THREE.Shape(); p.moveTo(-W, 0); p.lineTo(W, 0); p.lineTo(0, top - 0.05); p.closePath(); add(new THREE.ExtrudeGeometry(p, { depth: 0.24, bevelEnabled: false }), mats.whitewash, 0, H + 0.02, -D + 0.02); }
    for (const z of [D - 0.16, zf - 0.06]) { for (const e of [-1, 1]) g.add(new THREE.Mesh(beam(new V(e * eave, y0 + drop - 0.07, z), new V(0, y0 + top - 0.07, z), 0.08, 0.13), timber)); if (z < D) add(box(0.09, top, 0.09), timber, 0, y0 + top / 2 - 0.1, z); }
    for (let i = 1; i < 5; i++) for (const e of [-1, 1]) { const z = zb + ((zf - zb) * i) / 5.4; g.add(new THREE.Mesh(beam(new V(e * eave, y0 + drop - 0.05, z), new V(0, y0 + top - 0.05, z), 0.07, 0.09), timber)); }
    for (const e of [-1, 1]) { // tiles above boards
      const lo = new V(e * eave, y0 + drop, 0), hi = new V(0, y0 + top, 0), at = (q: THREE.Vector3, z: number, up: number) => new V(q.x, q.y + up, z), z1 = e > 0 ? zf : zb, z2 = e > 0 ? zb : zf;
      add(tiles(at(lo, z1, 0.09), at(lo, z2, 0.09), at(hi, z2, 0.09), at(hi, z1, 0.09)), roof); add(tiles(at(lo, z2, 0), at(lo, z1, 0), at(hi, z1, 0), at(hi, z2, 0)), timber);
      g.add(new THREE.Mesh(beam(at(lo, zf, 0.045), at(hi, zf, 0.045), 0.05, 0.11), timber), new THREE.Mesh(beam(at(lo, zb, 0.045), at(hi, zb, 0.045), 0.05, 0.11), timber)); add(box(0.05, 0.1, zf - zb), timber, lo.x, lo.y + 0.045, (zf + zb) / 2);
    }
    const ridge = add(new THREE.CylinderGeometry(0.1, 0.1, zf - zb + 0.04, 10).rotateX(Math.PI / 2), nm("rosestone", new THREE.MeshStandardMaterial({ color: 0xb4715c, roughness: 0.6 })), 0, y0 + top + 0.06, (zf + zb) / 2); ridge.scale.y = 0.8;
  }

  /* ---- the pavilion ---- */
  {
    const P = PAVILION, g = new THREE.Group(), H = 2.95, A = P.r - 0.5, C = A / Math.cos(Math.PI / 8), side = 2 * A * Math.tan(Math.PI / 8); g.position.set(P.x, P.y + P.up, P.z); g.rotation.y = P.turn; all.add(g); g.updateMatrixWorld(true);
    const eight = (r: number, h: number, r2 = r) => new THREE.CylinderGeometry(r2 / Math.cos(Math.PI / 8), r / Math.cos(Math.PI / 8), h, 8, 1).rotateY(Math.PI / 8).toNonIndexed(), add = (o: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { if (!geo.index) geo.computeVertexNormals(); const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); o.add(q); return q; };
    add(g, eight(P.r + 0.35, 0.8), mats.stone, 0, -0.56); add(g, eight(P.r, 0.8), mats.stone, 0, -0.4); add(g, eight(P.r - 0.9, 0.02), mats.marble, 0, 0.004); add(g, eight(0.75, 0.02), mats.stone, 0, 0.012);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, o = new THREE.Group(); o.rotation.y = a; g.add(o); o.updateMatrixWorld(true);
      post(o, Math.tan(Math.PI / 8) * A, 0, A, H, 0.13); // a column at each corner
      add(o, box(side + 0.16, 0.3, 0.34), mats.stone, 0, H + 0.15, A); add(o, box(side + 0.3, 0.1, 0.52), mats.marble, 0, H + 0.35, A + 0.03);
      if (P.walls.includes(k)) { add(o, box(side - 0.2, H - 0.12, 0.2), mats.whitewash, 0, (H - 0.12) / 2, A - 0.02); field(o, 1.36, 1.62, teal, A - 0.12, -1); wall(o, -side / 2, A, side / 2, A, 0.16); }
      const lo = P.r + 0.32, y0 = H + 0.38, y1 = y0 + 1.5, t = Math.tan(Math.PI / 8), lid = 0.34; // a low roof with a round opening for the light
      add(o, tiles(new V(-lo * t, y0, lo), new V(lo * t, y0, lo), new V(lid * t, y1, lid), new V(-lid * t, y1, lid)), roof); add(o, tiles(new V(lo * t, y0 - 0.07, lo), new V(-lo * t, y0 - 0.07, lo), new V(-lid * t, y1 - 0.07, lid), new V(lid * t, y1 - 0.07, lid)), timber);
      add(o, box(2 * lo * t, 0.12, 0.05), timber, 0, y0 - 0.03, lo); o.add(new THREE.Mesh(beam(new V(lo * t, y0 + 0.03, lo), new V(lid * t, y1 + 0.03, lid), 0.13, 0.1), mats.stone), new THREE.Mesh(beam(new V(A * t, H + 0.42, A), new V(lid * t, y1 - 0.12, lid), 0.09, 0.13), timber));
    }
    add(g, new THREE.TorusGeometry(0.36, 0.07, 8, 24).rotateX(Math.PI / 2), mats.gold, 0, H + 1.9);
  }

  /* ---- the statue at the bridge ---- */
  const y = farGround(STATUE.x, STATUE.z), stone = groundLit(kit.surface(new THREE.MeshStandardMaterial({ color: 0xd9cfbd, vertexColors: true, roughness: 0.85 }), "marble"), FAR_GROUND), base = new THREE.Mesh(turned([[0, -0.3], [0.5, -0.3], [0.5, 0.05], [0.47, 0.08], [0.36, 0.1], [0.36, 0.3], [0.4, 0.33], [0.4, 0.38], [0, 0.38]], 40), mats.stone), who = new THREE.Mesh(shapes.get("statue")!, stone), loose = new THREE.Group();
  base.position.set(STATUE.x, y, STATUE.z); all.add(base); loose.position.set(STATUE.x, y + 0.375, STATUE.z); loose.rotation.y = STATUE.turn; loose.add(kit.shadowed(who)); to.add(loose); kit.circs.push({ x: STATUE.x, z: STATUE.z, r: 0.5 });
  { // water up to the brim, and a thread of it running over
    const g = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2).scale(0.108, 1, 0.083), n = g.attributes.position.count; g.setAttribute("depth", new THREE.Float32BufferAttribute(new Float32Array(n).fill(0.06), 1)); g.setAttribute("run", new THREE.Float32BufferAttribute(new Float32Array(n), 1));
    const w = new THREE.Mesh(g, waterSkin(kit, mirror, { bed: 1.6 })); w.position.set(0, 0.848, 0.45); w.renderOrder = 1; loose.add(w);
    const over = new THREE.Mesh(sheet([[0, 0.848, 0.52], [0, 0.846, 0.545], [0, 0.82, 0.565], [0, 0.72, 0.58], [0, 0.5, 0.595], [0, 0.2, 0.61], [0, -0.36, 0.63]].map(([a, b, c]) => new V(a, b, c)), new V(1, 0, 0), (t) => 0.02 * (1 - 0.65 * t), (t) => 1 - 0.75 * t, 3, 0.004), fallSkin({ pace: 2.4, fine: 7 })); over.renderOrder = 3; loose.add(over);
  }

  /* ---- the telescope ---- */
  const T = TELESCOPE, ty = farGround(T.x, T.z), scope = new THREE.Group(), tube = new THREE.Group(), brass = groundLit(new THREE.MeshStandardMaterial({ color: 0xc79a45, roughness: 0.32, metalness: 0.8 }), FAR_GROUND), dark = groundLit(new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.5 }), FAR_GROUND);
  { const p = new THREE.Mesh(turned([[0, -0.3], [0.34, -0.3], [0.34, 0.08], [0.28, 0.12], [0.16, 0.18], [0.12, 0.3], [0.1, 0.8], [0.15, 0.88], [0.17, 0.95], [0, 0.95]], 36), mats.stone); p.position.set(T.x, ty, T.z); all.add(p); }
  { // a low wall on the side of the drop, so nobody walks off while looking up
    const n = 9; for (let i = 0; i < n; i++) { const a = CASTLE.yaw + Math.PI + ((i - (n - 1) / 2) / n) * 2.5, b = new THREE.Mesh(box(0.5, 0.52, 0.3), mats.stone); b.position.set(T.x + Math.sin(a) * (T.r + 0.05), ty + 0.2, T.z + Math.cos(a) * (T.r + 0.05)); b.rotation.y = a; all.add(b); kit.circs.push({ x: b.position.x, z: b.position.z, r: 0.28 }); }
  }
  tube.add(new THREE.Mesh(mergeGeometries([turned([[0.075, 0], [0.085, 0.02], [0.085, 0.5], [0.09, 0.52], [0.09, 0.56], [0.078, 0.58]], 28), turned([[0.062, -0.5], [0.066, -0.48], [0.066, 0.02]], 28), turned([[0.03, -0.72], [0.045, -0.72], [0.045, -0.66], [0.034, -0.64], [0.034, -0.52], [0.062, -0.5]], 28)].map((g) => g.rotateX(-Math.PI / 2)))!, brass), new THREE.Mesh(new THREE.CylinderGeometry(0.0865, 0.0865, 0.36, 28).rotateX(Math.PI / 2).translate(0, 0, -0.26), dark), new THREE.Mesh(new THREE.CircleGeometry(0.076, 24).rotateY(Math.PI).translate(0, 0, -0.55), new THREE.MeshStandardMaterial({ color: 0x0b1420, roughness: 0.05 })));
  tube.position.y = 0.32; scope.add(tube, new THREE.Mesh(mergeGeometries([box(0.035, 0.36, 0.09).translate(-0.115, 0.17, 0), box(0.035, 0.36, 0.09).translate(0.115, 0.17, 0), box(0.27, 0.04, 0.12)])!, brass)); scope.position.set(T.x, ty + 0.95, T.z); scope.rotation.order = "YXZ"; to.add(kit.shadowed(scope)); kit.circs.push({ x: T.x, z: T.z, r: 0.42 });
  kit.shadowed(all);
  return {
    /** Where the eye goes when somebody looks through the telescope. */
    lens: new V(T.x, ty + 1.3, T.z),
    /** Out of the way while somebody looks through it. */
    hide(yes: boolean) { scope.visible = !yes; },
    aim(yaw: number, pitch: number) { scope.rotation.y = yaw; tube.rotation.x = pitch; },
    drips: { x: STATUE.x, z: STATUE.z },
  };
}
/** Which way the castle in the clouds lies from the telescope (as the visitor's yaw and pitch, in radians), how far, and how wide it is. */
export const CASTLE = { yaw: -0.42, pitch: 0.045, far: 1150, wide: 34 };
