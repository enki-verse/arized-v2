/*
 * The great room inside the house on the hill: a round hall under a coffered dome, walled in fourteen flat sides with a tall recess in
 * each. Six of them hold a painting, the others a small tree. A stair climbs inside the thickness of the wall to a balcony, where a ring
 * of arches looks down into the room on one side and out over both islands on the other. Built when somebody comes near.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { roomLit } from "./baked";
import { writeBoards } from "./boards";
import { GREAT, GREAT_BOARD, HOUSE, HOUSE_SIDES, HOUSE_TREES, RECESS } from "./house-map";
import type { Kit } from "./kit";
import type { Readable } from "./reader";

const TURN = Math.PI * 2, STEP = TURN / GREAT.sides, F = GREAT.floor, B = GREAT.balcony, TOP = 16.56, RW = GREAT.wall;
/** General light for what moves here, or is too small and too many to have its own worked out. */
const SOFT = "mix(vec3(1.5, 1.42, 1.38), vec3(2.5, 2.45, 2.4), 0.5 + 0.5 * vRoomN.y)";
const rest = () => new Promise<void>((r) => setTimeout(r));

export async function makeHouseRoom(kit: Kit) {
  const { mats, nm, fancy } = kit, room = new THREE.Group(), house = new THREE.Group(), g = new THREE.Group(), loose = new THREE.Group(); g.userData.area = "great"; house.add(g, loose); room.add(house); // the baked pieces join `room`, which stays where the world is
  house.position.set(HOUSE.x, HOUSE.y, HOUSE.z); house.rotation.y = HOUSE.turn; // the door is at +z
  const V = (a: number, b: number) => new THREE.Vector2(a, b), box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const { whitewash: white, marble, stone } = mats, gold = nm("gold", mats.gold.clone()); gold.color.multiplyScalar(2.3); // it mirrors a room full of light, not the open sky
  const teal = kit.surface(nm("teal", new THREE.MeshStandardMaterial({ color: 0x7199a6, roughness: 0.95 })), "plaster"), dusk = kit.surface(nm("dusk", new THREE.MeshStandardMaterial({ color: 0x9a7f9c, roughness: 0.95 })), "plaster");
  const dark = nm("plum", new THREE.MeshStandardMaterial({ color: 0x6d5a78, roughness: 0.32 })), rose = nm("coral", new THREE.MeshStandardMaterial({ color: 0xb8806c, roughness: 0.32 })), pale = nm("marble", mats.marble.clone()); pale.roughness = 0.32; pale.onBeforeCompile = mats.marble.onBeforeCompile; pale.customProgramCacheKey = mats.marble.customProgramCacheKey;
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, turn = 0, into: THREE.Object3D = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = turn; into.add(m); return m; };
  /** On the side at angle a, `z` metres from the middle and `x` along the wall. */
  const on = (a: number, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, into?: THREE.Object3D) => put(geo, mat, Math.sin(a) * z + Math.cos(a) * x, y, Math.cos(a) * z - Math.sin(a) * x, a, into);
  /** A round thing, or part of one. Its profile runs downwards where the inside is to be seen. */
  const turned = (pts: [number, number][], rows: number, mat: THREE.Material = white, a0 = 0, a1 = TURN) => { const m = put(new THREE.LatheGeometry(pts.map(([a, b]) => V(a, b)), Math.max(4, Math.round((140 * (a1 - a0)) / TURN)), a0, a1 - a0), mat); m.userData.strip = rows; return m; };
  /** Triangles gathered into one shape. */
  const sheaf = () => { const pos: number[] = [], tri = (...p: number[][]) => { for (const q of p) pos.push(...q); }; return { tri, quad: (a: number[], b: number[], c: number[], d: number[]) => tri(a, b, c, a, c, d), done: () => { const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); o.computeVertexNormals(); return o; } }; };
  const at = (a: number, r: number, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];

  /* ---- the floor: rings of triangles that widen from a seven-pointed star ---- */
  put(new THREE.CircleGeometry(12.3, 84).rotateX(-Math.PI / 2), pale, 0, F);
  put(new THREE.PlaneGeometry(2 * GREAT.door + 0.1, 6.4).rotateX(-Math.PI / 2), pale, 0, F + 0.003, 14.7); on(STEP, new THREE.PlaneGeometry(1.6, 0.9).rotateX(-Math.PI / 2), pale, 0, F + 0.003, 12.05);
  const one = sheaf(), two = sheaf(), gilt = sheaf(), N = 28, line = (to: typeof one, r0: number, r1: number, y = 0) => { for (let i = 0; i < 112; i++) { const a = (i / 112) * TURN, b = ((i + 1) / 112) * TURN; to.quad(at(a, r0, y), at(a, r1, y), at(b, r1, y), at(b, r0, y)); } };
  for (let j = 0, r = 1.9; j < 8; j++, r *= 1.235) for (let i = 0; i < N; i++) { const a = ((i + (j % 2) / 2) / N) * TURN, b = a + TURN / N, R = r * 1.235; (j % 2 ? two : one).tri(at(a, r + 0.02), at((a + b) / 2, R - 0.02), at(b, r + 0.02)); }
  line(gilt, 1.76, 1.8); line(gilt, 10.36, 10.42); line(one, 10.6, 10.95);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TURN + Math.PI, h = TURN / 14; gilt.tri(at(a, 0), at(a - h, 0.62), at(a, 1.62)); one.tri(at(a, 0), at(a, 1.62), at(a + h, 0.62)); }
  put(one.done(), dark, 0, F + 0.004); put(two.done(), rose, 0, F + 0.004); put(gilt.done(), gold, 0, F + 0.005);
  await rest();

  /* ---- the walls ---- */
  const wide = 2 * RW * Math.tan(STEP / 2) + 0.02, tall = B - 0.6 - F;
  for (let k = 0; k < GREAT.sides; k++) {
    const a = k * STEP, art = HOUSE_SIDES.includes(k), high = art ? RECESS.low : RECESS.h, open = k === 0 ? [3.3, 5.6, 0.001] : k === 1 ? [1.5, 3.1, 0.001] : [RECESS.w, high, RECESS.y];
    on(a, kit.wallWith(wide, tall, RECESS.d, [[0, open[2], open[0], open[1]]]), white, 0, F, RW);
    on(a, kit.arched(0, 0, 0.1, open[0], open[1], k === 1 ? 0.17 : 0.24), marble, 0, F + (k > 1 ? RECESS.y : 0), RW - 0.08);
    if (k > 1) {
      const s = new THREE.Shape(), r = RECESS.w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, high - r); s.absarc(0, high - r, r, 0, Math.PI, false); s.closePath();
      put(new THREE.ShapeGeometry(s, 24), art ? teal : dusk, Math.sin(a) * (RW + RECESS.d - 0.005), F + RECESS.y, Math.cos(a) * (RW + RECESS.d - 0.005), a + Math.PI);
      on(a, box(RECESS.w + 0.75, 0.13, 0.36), marble, 0, F + RECESS.y - 0.06, RW + 0.02); on(a, box(RECESS.w + 0.5, RECESS.y - 0.1, 0.16), white, 0, F + (RECESS.y - 0.1) / 2, RW - 0.04);
    }
    if (art) { // over each painting, a gilded sun in a round frame
      const y = F + 6.45; on(a, new THREE.TorusGeometry(0.72, 0.09, 10, 56), marble, 0, y, RW - 0.01); on(a, new THREE.CircleGeometry(0.7, 40).rotateY(Math.PI), dusk, 0, y, RW - 0.012);
      const sun = sheaf(), p = (t: number, r: number, z: number) => [Math.sin(t) * r, Math.cos(t) * r, -z]; for (let i = 0; i < 14; i++) { const t = (i / 14) * TURN, r = i % 2 ? 0.4 : 0.58, h = TURN / 28; sun.tri(p(t - h, 0.24, 0.02), p(t, r, 0.012), p(t, 0.2, 0.09)); sun.tri(p(t, 0.2, 0.09), p(t, r, 0.012), p(t + h, 0.24, 0.02)); sun.tri(p(t - h, 0.24, 0.03), p(t + h, 0.24, 0.03), p(0, 0, 0.09)); }
      on(a, sun.done(), gold, 0, y, RW - 0.014);
    }
    on(a + STEP / 2, box(0.66, 8.3, 0.34), white, 0, F + 4.15, RW + 0.18); // a pilaster over each corner
    on(a + STEP / 2, box(0.84, 0.42, 0.46), marble, 0, F + 0.21, RW + 0.14); on(a + STEP / 2, box(0.76, 0.1, 0.42), marble, 0, F + 0.47, RW + 0.15);
    on(a + STEP / 2, box(0.74, 0.07, 0.42), marble, 0, F + 7.7, RW + 0.15); on(a + STEP / 2, box(0.86, 0.16, 0.5), marble, 0, F + 8.22, RW + 0.12); on(a + STEP / 2, box(0.72, 0.05, 0.36), gold, 0, F + 7.95, RW + 0.165);
    if (k % 4 === 3) await rest();
  }
  turned([[12.35, B], [11.28, B], [11.25, B - 0.03], [11.25, B - 0.17], [11.33, B - 0.22], [11.36, B - 0.36], [11.5, B - 0.44], [11.52, B - 0.9], [11.58, B - 0.94], [11.58, B - 1.1], [11.66, B - 1.16], [11.66, B - 1.32], [12.1, B - 1.36]], 80, marble);
  turned([[11.49, B - 0.62], [11.49, B - 0.7]], 6, gold);

  /* ---- the way in, through the thickness of the house ---- */
  put(kit.arched(0, 0, 4.1, 3.3, 5.6, 0.06), white, 0, F, RW + RECESS.d - 0.02);
  for (const z of [13.2, 15]) put(kit.arched(0, 0, 0.34, 3.06, 5.48, 0.14), marble, 0, F, z);

  /* ---- the stair, between the room's wall and the outer one ---- */
  const [r0, r1] = GREAT.stair, steps = 57, { from, foot, head, end } = GREAT, treads = sheaf(), risers = sheaf(), climb = (head - foot) / steps, rise = (B - F) / steps;
  treads.quad(at(from, r0, F + 0.004), at(from, r1, F + 0.004), at((from + foot) / 2, r1, F + 0.004), at((from + foot) / 2, r0, F + 0.004)); treads.quad(at((from + foot) / 2, r0, F + 0.004), at((from + foot) / 2, r1, F + 0.004), at(foot, r1, F + 0.004), at(foot, r0, F + 0.004));
  for (let i = 0; i < steps; i++) { const a = foot + i * climb, b = a + climb, y = F + (i + 1) * rise, n = 0.025 / r0; treads.quad(at(a - n, r0, y), at(a - n, r1, y), at(b, r1, y), at(b, r0, y)); risers.quad(at(a, r0, y - rise), at(a, r1, y - rise), at(a, r1, y), at(a, r0, y)); }
  put(treads.done(), marble); put(risers.done(), white);
  const d0 = STEP - 0.0615, d1 = STEP + 0.0615, sill = B + 0.55;
  turned([[r0, F], [r0, B]], 60, white, from, d0); turned([[r0, F], [r0, B]], 110, white, d1, head); turned([[r0, F + 3.05], [r0, B]], 40, white, d0, d1); turned([[r0, B], [r0 - 0.3, B]], 6, marble, from, head);
  on(STEP, kit.arched(0, 0, 0.3, 1.5, 3.1, 0.2), marble, 0, F, r0 - 0.24);
  turned([[14.36, sill], [r1, sill], [r1, F]], 120, white, from, head);
  { const e = sheaf(); e.quad(at(from, r1, F), at(from, r0, F), at(from, r0, B), at(from, r1, B)); put(e.done(), white); }
  const rail = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => { const t = i / 23, a = foot - 0.06 + (head - foot + 0.06) * t; return new THREE.Vector3(...(at(a, r1 - 0.13, F + 0.95 + (B - F) * Math.max(0, t * 1.045 - 0.045)) as [number, number, number])); }));
  put(new THREE.TubeGeometry(rail, 90, 0.028, 8), gold);
  const lamp = nm("lamp", new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.35, 0.8) })); // globes on brackets light the way up
  for (const a of [0.42, 0.72, 0.98, 1.24, 1.5, 1.76]) {
    const y = F + 2.35 + (B - F) * Math.max(0, (a - foot) / (head - foot));
    on(a, new THREE.SphereGeometry(0.1, 16, 12), lamp, 0, y, r1 - 0.17); on(a, new THREE.CylinderGeometry(0.03, 0.05, 0.09, 12), gold, 0, y - 0.12, r1 - 0.17); on(a, box(0.035, 0.035, 0.2), gold, 0, y - 0.15, r1 - 0.09); on(a, box(0.12, 0.2, 0.03), gold, 0, y - 0.13, r1 - 0.012);
  }
  await rest();

  /* ---- the balcony, its rail, and the arches round the room ---- */
  turned([[14.42, B + 0.002], [r0 - 0.4, B + 0.002]], 44, stone, head, from + TURN);
  const arcade = kit.pierced(11.6, 12.1, TOP - B, GREAT.sides, 4.1, 5.35, 0);
  for (const m of [put(arcade.outer, white, 0, B, 0, STEP / 2), put(arcade.inner, white, 0, B, 0, STEP / 2)]) void m;
  for (let k = 0; k < GREAT.sides; k++) { const a = k * STEP, z = Math.sqrt(11.6 ** 2 - 2.2 ** 2); on(a, kit.arched(0, 0, 0.12, 4.1, 5.35, 0.2), marble, 0, B, z - 0.09); on(a + STEP / 2, box(1.16, 0.12, 0.72), marble, 0, B + 3.24, 11.84); }
  turned([[11.98, B + 0.98], [12.02, B + 1.0], [12.02, B + 1.07], [11.98, B + 1.1], [11.72, B + 1.1], [11.68, B + 1.07], [11.68, B + 1.0], [11.72, B + 0.98], [11.98, B + 0.98]], 28, marble);
  turned([[12.0, B], [12.0, B + 0.12], [11.97, B + 0.14], [11.73, B + 0.14], [11.7, B + 0.12], [11.7, B]], 20, marble);
  const vase = new THREE.LatheGeometry([[0.05, 0], [0.075, 0.03], [0.075, 0.07], [0.038, 0.12], [0.034, 0.18], [0.07, 0.3], [0.082, 0.4], [0.066, 0.52], [0.036, 0.66], [0.034, 0.72], [0.06, 0.77], [0.062, 0.84]].map(([a, b]) => V(a, b)), fancy ? 12 : 7);
  const plain = marble.clone(); plain.onBeforeCompile = marble.onBeforeCompile; plain.customProgramCacheKey = marble.customProgramCacheKey; plain.color.multiplyScalar(0.9); roomLit(plain, SOFT);
  const posts = new THREE.InstancedMesh(vase, plain, GREAT.sides * 14 + 10), M = new THREE.Matrix4(); let n = 0;
  for (let k = 0; k < GREAT.sides; k++) for (let i = 0; i < 14; i++) posts.setMatrixAt(n++, M.makeTranslation(...(at(k * STEP + (i - 6.5) * 0.0252, 11.85, B + 0.14) as [number, number, number])));
  for (const a of [end + 0.02, from - 0.005]) { for (let i = 0; i < 5; i++) posts.setMatrixAt(n++, M.makeTranslation(...(at(a, 12.5 + i * 0.41, B + 0.14) as [number, number, number]))); on(a, box(0.3, 0.12, 2.3), marble, 0, B + 1.04, 13.25); on(a, box(0.28, 0.14, 2.3), marble, 0, B + 0.07, 13.25); } // closes the part over the door
  loose.add(posts);

  /* ---- the dome ---- */
  const RD = 11.5, Y0 = 17.3, eye = 1.75, last = 1.17;
  turned([[RD, Y0], [11.18, Y0 - 0.02], [11.18, Y0 - 0.2], [11.3, Y0 - 0.26], [11.3, Y0 - 0.4], [11.46, Y0 - 0.48], [11.46, Y0 - 0.68], [11.62, Y0 - 0.76]], 40, marble); turned([[11.45, Y0 - 0.53], [11.45, Y0 - 0.59]], 6, gold);
  const P = (a: number, e: number, out = 0) => at(a, Math.cos(e) * (RD + out), Y0 + Math.sin(e) * (RD + out)), ribs = sheaf(), backs = sheaf(), COLS = 28, stars: THREE.Matrix4[] = [], q = new THREE.Quaternion(), look = new THREE.Matrix4(), one3 = new THREE.Vector3();
  turned([[Math.cos(0.05) * RD, Y0 + Math.sin(0.05) * RD], [RD, Y0]], 10, white); // where it springs
  let e0 = 0.05; for (let j = 0; j < 6; j++) {
    const cell = (TURN / COLS) * Math.cos(e0) * 0.93, e1 = Math.min(last, e0 + cell);
    for (let i = 0; i < COLS; i++) {
      const a0 = (i / COLS) * TURN, a1 = a0 + TURN / COLS, ring = (m: number, out: number) => { const da = (a1 - a0) * m, de = (e1 - e0) * m; return { a0: a0 + da, a1: a1 - da, e0: e0 + de, e1: e1 - de, out }; };
      const tie = (to: typeof ribs, A: ReturnType<typeof ring>, C: ReturnType<typeof ring>) => { // the strip between one square and the next, seen from inside
        const c = (r: typeof A, u: number, v: number) => P(r.a0 + (r.a1 - r.a0) * u, r.e0 + (r.e1 - r.e0) * v, r.out);
        for (const [u0, v0, u1, v1] of [[0, 0, 0.5, 0], [0.5, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0.5, 1], [0.5, 1, 0, 1], [0, 1, 0, 0]]) to.quad(c(A, u1, v1), c(A, u0, v0), c(C, u0, v0), c(C, u1, v1));
      };
      const r1 = ring(0, 0), r2 = ring(0.13, 0), r3 = ring(0.15, 0.16), r4 = ring(0.24, 0.16), r5 = ring(0.26, 0.34);
      tie(ribs, r1, r2); tie(ribs, r2, r3); tie(ribs, r3, r4); tie(ribs, r4, r5);
      const m = (r5.a0 + r5.a1) / 2; backs.quad(P(m, r5.e0, r5.out), P(r5.a0, r5.e0, r5.out), P(r5.a0, r5.e1, r5.out), P(m, r5.e1, r5.out)); backs.quad(P(r5.a1, r5.e0, r5.out), P(m, r5.e0, r5.out), P(m, r5.e1, r5.out), P(r5.a1, r5.e1, r5.out));
      const c = new THREE.Vector3(...(P(m, (r5.e0 + r5.e1) / 2, 0.31) as [number, number, number])), size = (e1 - e0) * 1.5; stars.push(new THREE.Matrix4().compose(c, q.setFromRotationMatrix(look.lookAt(new THREE.Vector3(0, Y0, 0), c, THREE.Object3D.DEFAULT_UP)), one3.set(size, size, size)));
    }
    e0 = e1; if (e0 >= last) break;
  }
  put(ribs.done(), white); put(backs.done(), dusk);
  const upper: [number, number][] = []; const tip = Math.acos(eye / RD); for (let i = 0; i <= 8; i++) { const e = tip + ((e0 - tip) * i) / 8; upper.push([Math.cos(e) * RD, Y0 + Math.sin(e) * RD]); }
  const yEye = Y0 + Math.sin(tip) * RD; turned([[eye, yEye + 2.4], [eye, yEye]], 30, white); turned(upper, 24, white);
  turned([[eye - 0.04, yEye + 0.1], [eye - 0.04, yEye - 0.07], [eye + 0.02, yEye - 0.12], [eye + 0.3, yEye - 0.15], [eye + 0.34, yEye - 0.1]], 12, gold);
  const day = put(new THREE.CircleGeometry(eye + 0.02, 48).rotateX(Math.PI / 2), nm("oculus", new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf2f6ff).multiplyScalar(1.7) })), 0, yEye + 2.38);
  const petal = sheaf(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TURN, p = (t: number, r: number, z: number) => [Math.sin(t) * r, Math.cos(t) * r, z]; petal.tri(p(0, 0, 0.12), p(a + 0.39, 0.13, 0.04), p(a, 0.36, 0.01)); petal.tri(p(0, 0, 0.12), p(a, 0.36, 0.01), p(a - 0.39, 0.13, 0.04)); }
  const rosettes = new THREE.InstancedMesh(petal.done(), gold, stars.length); stars.forEach((m, i) => rosettes.setMatrixAt(i, m)); loose.add(rosettes);
  await rest();

  /* ---- seats facing the paintings, and trees in the other recesses ---- */
  for (const c of [Math.PI / 2, Math.PI, 1.5 * Math.PI]) {
    turned([[6.86, F], [6.86, F + 0.36], [6.92, F + 0.38], [6.92, F + 0.45], [6.89, F + 0.47], [6.21, F + 0.47], [6.18, F + 0.45], [6.18, F + 0.38], [6.24, F + 0.36], [6.24, F]], 34, marble, c - 0.3, c + 0.3);
    for (const e of [-1, 1]) on(c + e * 0.3, box(0.12, 0.5, 0.82), marble, 0, F + 0.25, 6.55);
  }
  room.updateMatrixWorld(true);
  for (const k of HOUSE_TREES) {
    const a = k * STEP; on(a, box(0.92, 0.62, 0.72), stone, 0, F + 0.31, RW - 0.62); on(a, box(1.02, 0.08, 0.82), marble, 0, F + 0.65, RW - 0.62); on(a, box(0.98, 0.08, 0.78), marble, 0, F + 0.04, RW - 0.62);
    on(a, box(0.8, 0.02, 0.6), new THREE.MeshStandardMaterial({ color: 0x2c2018, roughness: 1 }), 0, F + 0.69, RW - 0.62, loose);
  }

  { // and in the last of them a blackboard, with a ledge for the chalk
    const { k, w, h, y } = GREAT_BOARD, a = k * STEP, r = RW + RECESS.d, mid = F + y + h / 2, frame = nm("timber", new THREE.MeshStandardMaterial({ map: kit.scan("old_planks_02_col", true), color: new THREE.Color(1.9, 1.75, 1.6), roughness: 0.9 }));
    on(a, box(w, h, 0.03), nm("slate", new THREE.MeshStandardMaterial({ color: 0x2c3632, roughness: 0.82 })), 0, mid, r - 0.055);
    for (const e of [-1, 1]) { on(a, box(0.1, h + 0.2, 0.09), frame, e * (w / 2 + 0.05), mid, r - 0.055); on(a, box(w, 0.1, 0.09), frame, 0, mid + e * (h / 2 + 0.05), r - 0.055); }
    on(a, box(w + 0.1, 0.035, 0.17), frame, 0, mid - h / 2 - 0.05, r - 0.16);
    const rnd = kit.dice(29), chalk = Array.from({ length: 5 }, (_, i) => new THREE.CylinderGeometry(0.009, 0.009, 0.05 + rnd() * 0.05, 8).rotateZ(Math.PI / 2).rotateY((rnd() - 0.5) * 0.9).translate(-0.7 + i * 0.16 + rnd() * 0.06, 0, (rnd() - 0.5) * 0.05));
    on(a, mergeGeometries(chalk)!, roomLit(new THREE.MeshStandardMaterial({ color: 0xf2efe4, roughness: 1 }), SOFT), 0, mid - h / 2 - 0.023, r - 0.18, loose);
  }

  /* ---- "The Castle", over the door ---- */
  const castle = littleCastle(kit); castle.position.set(...(at(0, 13.05, B + 1.75) as [number, number, number])); loose.add(castle);
  put(new THREE.CylinderGeometry(0.42, 0.5, 0.5, 14), marble, 0, B + 0.25, 13.05); put(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 28), marble, 0, B + 0.53, 13.05);

  const written = new THREE.Group(); house.add(written); const boards = await writeBoards(written, kit);
  kit.shadowed(g); kit.shadowed(loose); day.castShadow = false; rosettes.castShadow = false;
  const spot = house.localToWorld(new THREE.Vector3(...(at(end - 0.02, 13.2, B + 1.6) as [number, number, number])));
  return {
    room,
    readables: [{ kind: "castle", idea: "castle", x: spot.x, y: spot.y, z: spot.z, near: 3.4 }, ...boards.spots.map((s) => ({ kind: "board" as const, ...s }))] as Readable[],
    /** Wipe the boards. */
    wipe: boards.dispose,
    update(t: number) { castle.position.y = B + 1.75 + 0.05 * Math.sin(t * 0.7); castle.rotation.y = t * 0.08; },
  };
}
export type HouseRoom = Awaited<ReturnType<typeof makeHouseRoom>>;

/** A white castle with gilded roofs on a floating rock, small enough to miss. */
function littleCastle(kit: Kit) {
  const c = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: 0x4b3d5c, roughness: 1 }), rnd = kit.dice(77), parts: THREE.BufferGeometry[] = [], roofs: THREE.BufferGeometry[] = [], holes: THREE.BufferGeometry[] = [];
  const tower = (x: number, z: number, r: number, h: number, roof: number, y = 0) => {
    parts.push(new THREE.CylinderGeometry(r * 0.92, r, h, 16).translate(x, y + h / 2, z), new THREE.CylinderGeometry(r * 1.18, r * 0.94, r * 0.4, 16).translate(x, y + h, z)); roofs.push(new THREE.ConeGeometry(r * 1.22, roof, 16).translate(x, y + h + r * 0.2 + roof / 2, z), new THREE.SphereGeometry(r * 0.13, 8, 6).translate(x, y + h + r * 0.2 + roof + r * 0.06, z));
    for (let i = 0; i < 4; i++) for (const t of [0.45, 0.78]) { const a = i * 1.571 + 0.6; holes.push(new THREE.BoxGeometry(r * 0.24, r * 0.55, r * 0.1).translate(0, 0, r * 0.95).rotateY(a).translate(x, y + h * t, z)); }
  };
  tower(0, 0, 0.1, 0.62, 0.3); tower(0.17, 0.06, 0.055, 0.42, 0.2); tower(-0.15, 0.1, 0.06, 0.36, 0.2); tower(-0.08, -0.17, 0.05, 0.5, 0.2); tower(0.12, -0.16, 0.042, 0.3, 0.16); tower(0.02, 0.2, 0.05, 0.24, 0.15); tower(-0.235, -0.05, 0.036, 0.22, 0.13); tower(0.26, -0.05, 0.038, 0.25, 0.14);
  for (const [x, z, a, l] of [[0.1, 0.14, 0.9, 0.2], [-0.07, 0.16, -0.6, 0.2], [-0.2, 0.03, 1.2, 0.18], [0.2, -0.11, -0.7, 0.16], [0.02, -0.18, 0.1, 0.2], [-0.16, -0.12, 0.7, 0.18]] as const) parts.push(new THREE.BoxGeometry(l, 0.17, 0.035).rotateY(a).translate(x, 0.085, z));
  const rock = new THREE.IcosahedronGeometry(0.42, 4), p = rock.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { // flat on top, drawn out to a point below
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rough = 0.16 * Math.sin(x * 23 + y * 11) * Math.cos(z * 21 - y * 15) + 0.09 * Math.sin(x * 51 - z * 43 + y * 37), down = y < 0 ? 1 + 0.9 * Math.max(0, 1 - Math.hypot(x, z) / 0.42) ** 1.3 : 0.08;
    p.setXYZ(i, x * (1 + rough), y * down - (y < 0 ? rough : 0), z * (1 + rough)); const grass = y > 0.05 ? 1 : 0, l = 0.8 + 0.4 * Math.sin(y * 40 + x * 6); col.set(grass ? [0.16, 0.24, 0.07] : [0.42 * l, 0.33 * l, 0.27 * l], i * 3);
  }
  rock.setAttribute("color", new THREE.BufferAttribute(col, 3)); rock.computeVertexNormals(); void rnd;
  const flat = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map((o) => (o.index ? o.toNonIndexed() : o)))!;
  c.add(new THREE.Mesh(rock, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })), new THREE.Mesh(flat(parts), white), new THREE.Mesh(flat(roofs), kit.mats.gold), new THREE.Mesh(flat(holes), dark));
  c.children.slice(1).forEach((m) => { m.position.y = 0.03; }); c.scale.setScalar(1.25);
  c.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && m !== kit.mats.gold) roomLit(m, SOFT); });
  return c;
}
