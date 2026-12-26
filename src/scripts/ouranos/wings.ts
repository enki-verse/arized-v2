/*
 * The wings of the house on the hill: a long low room on either side, with arches to the south, three high little windows, and
 * blackboards along the walls. Their inner end is the leaning wall of the drum itself. What is written on the boards is in boards.ts.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { roomLit } from "./baked";
import { BOARD, BOARDS, fromWing, HOUSE, HOUSE_STEPS, WING } from "./house-map";
import type { Kit } from "./kit";

const F = HOUSE_STEPS.n * HOUSE_STEPS.up, { end: OUT, half: HALF, thick: T, front: FRONT, back: BACK, top: H, door: DOOR } = WING;
/** The arches in the front wall after the door, and the windows over the boards. */
const ARCHES = [0.95, 4.35], HIGH = [-4.75, -0.85, 3.05], BASE = -4.6;
/** The bench that faces the boards, and the table with something on it. u, v. */
const BENCH = { u: 2.7, v: 0.55, long: 3.6 }, TABLE = { u: -1.7, v: 0.35, r: 0.62 };

export function makeWings(to: THREE.Object3D, kit: Kit) {
  const { mats, nm } = kit, all = new THREE.Group(), loose = new THREE.Group(); all.userData.area = "wings";
  for (const o of [all, loose]) { o.position.set(HOUSE.x, HOUSE.y, HOUSE.z); o.rotation.y = HOUSE.turn; }
  const slate = nm("slate", new THREE.MeshStandardMaterial({ color: 0x2c3632, roughness: 0.82 })), teal = kit.surface(nm("teal", new THREE.MeshStandardMaterial({ color: 0x7199a6, roughness: 0.95 })), "plaster");
  const timber = nm("timber", new THREE.MeshStandardMaterial({ map: kit.scan("old_planks_02_col", true), color: new THREE.Color(1.9, 1.75, 1.6), roughness: 0.9 })), lamp = nm("lamp", new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.35, 0.8) }));
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), walls: Kit["segs"] = [], seen: Kit["segs"] = [];
  const at = (e: number, u: number, v: number) => { const [lx, lz] = fromWing(e, u, v), c = Math.cos(HOUSE.turn), s = Math.sin(HOUSE.turn); return [HOUSE.x + lx * c + lz * s, HOUSE.z - lx * s + lz * c] as const; };
  const seg = (list: Kit["segs"], e: number, u0: number, v0: number, u1: number, v1: number, r: number) => { const [ax, az] = at(e, u0, v0), [bx, bz] = at(e, u1, v1); list.push({ ax, az, bx, bz, r }); };

  for (const e of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(e * WING.x, 0, WING.z); w.rotation.y = -e * WING.tilt; all.add(w);
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, u = 0, y = 0, v = 0, turn = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(e * u, y, v); m.rotation.y = turn; w.add(m); return m; };
    /** A floor, a ceiling or a roof: a slab whose inner edge runs along the drum. `out` is how far it stands past the walls. */
    const slab = (y: number, h: number, out: number, mat: THREE.Material) => {
      const s = new THREE.Shape(), k = (BACK - FRONT) / (2 * HALF), v = HALF + out; // the inner edge, carried on
      s.moveTo(e * (FRONT - k * out), v); s.lineTo(e * (OUT + out), v); s.lineTo(e * (OUT + out), -v); s.lineTo(e * (BACK + k * out), -v); s.closePath();
      return put(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y + h, 0), mat);
    };
    /** One of the long walls, from u0 to the outer end. Its openings are given in u. */
    const long = (u0: number, v: number, holes: [number, number, number, number][]) => { const c = (u0 + OUT) / 2; put(kit.wallWith(OUT - u0, H - F, T, holes.map(([u, ...r]) => [e * (u - c), ...r])), mats.whitewash, c, F, v); };

    slab(BASE, F - 0.012 - BASE, 0.25, mats.stone);
    long(FRONT, HALF - T, [[DOOR.u, 0.001, DOOR.w, DOOR.h], ...ARCHES.map((u): [number, number, number, number] => [u, 1.05, 1.9, 3.5])]);
    long(BACK, -HALF, HIGH.map((u): [number, number, number, number] => [u, 3.35, 0.95, 1.5]));
    put(kit.wallWith(2 * (HALF - T), H - F, T, [[-e * 2.32, 1.05, 1.5, 3.3]]), mats.whitewash, OUT - T, F, 0, (e * Math.PI) / 2);
    for (const u of ARCHES) { put(kit.arched(0, 0, 0.1, 1.9, 3.5, 0.15), mats.whitewash, u, F + 1.05, HALF - 0.02); put(box(2.35, 0.13, 0.4), mats.stone, u, F + 0.98, HALF + 0.04); put(box(2.1, 0.06, 0.3), timber, u, F + 1.05, HALF - T - 0.06); }
    put(kit.arched(0, 0, 0.12, DOOR.w, DOOR.h, 0.2), mats.stone, DOOR.u, F, HALF - 0.02); put(box(DOOR.w, 0.05, T + 0.5), mats.stone, DOOR.u, F + 0.012, HALF - T / 2 + 0.1);
    for (const u of HIGH) put(box(1.25, 0.1, 0.3), mats.stone, u, F + 3.3, -HALF - 0.02);
    put(kit.arched(0, 0, 0.1, 1.5, 3.3, 0.15), mats.whitewash, OUT - 0.02, F + 1.05, 2.32, (e * Math.PI) / 2); put(box(0.4, 0.13, 1.95), mats.stone, OUT + 0.04, F + 0.98, 2.32);

    /* the roof, which runs right into the drum */
    slab(H, 0.3, 0.27, mats.stone);
    const edge = (u0: number, v: number) => { const c = (u0 + OUT) / 2, l = OUT - u0; put(box(l + 0.1, 0.75, 0.32), mats.whitewash, c + 0.05, H + 0.67, v); put(box(l + 0.17, 0.1, 0.46), mats.stone, c + 0.08, H + 1.09, v); };
    edge(FRONT, HALF - 0.06); edge(BACK, 0.06 - HALF); put(box(0.32, 0.75, 2 * HALF - 0.44), mats.whitewash, OUT - 0.06, H + 0.67, 0); put(box(0.46, 0.1, 2 * HALF - 0.58), mats.stone, OUT - 0.06, H + 1.09, 0);

    /* inside: a plank floor, beams, a painted dado with a rail */
    const boards: THREE.BufferGeometry[] = [], beams: THREE.BufferGeometry[] = [], rnd = kit.dice(e + 611);
    /** A piece of timber with the grain along its longest side. */
    const plank = (list: THREE.BufferGeometry[], wu: number, h: number, wv: number, u: number, y: number, v: number) => {
      const o = box(wu, h, wv), p = o.attributes.position, n = o.attributes.normal, t = o.attributes.uv, along = wu > Math.max(wv, h) ? 0 : wv > h ? 2 : 1, off = rnd() * 7;
      for (let i = 0; i < p.count; i++) { const c = [p.getX(i), p.getY(i), p.getZ(i)], face = Math.abs(n.getX(i)) > 0.5 ? 0 : Math.abs(n.getY(i)) > 0.5 ? 1 : 2, other = [0, 1, 2].find((a) => a !== along && a !== face) ?? 1; t.setXY(i, c[other] * 0.62 + off * 0.37, c[along] * 0.55 + off); }
      list.push(o.translate(e * u, y, v));
    };
    const inner = (v: number) => FRONT + ((BACK - FRONT) * (HALF - v)) / (2 * HALF) + 0.2;
    for (let i = 0, v = -HALF + T; v < HALF - T - 0.01; i++, v += 0.25) { let u = inner(v); const cuts = [u + 2.2 + rnd() * 2.6]; while (cuts[cuts.length - 1] < OUT - 2.6) cuts.push(cuts[cuts.length - 1] + 2.4 + rnd() * 1.6); cuts.push(OUT - T + 0.01); for (const c of cuts) { if (c - u > 0.02) plank(boards, c - u - 0.006, 0.02, 0.244, (u + c) / 2, F + 0.004, v + 0.125); u = c; } }
    put(mergeGeometries(boards)!, timber);
    for (let u = -7.2; u < OUT - T; u += 1.32) plank(beams, 0.2, 0.28, 2 * (HALF - T) + 0.06, u, H - 0.17, 0);
    const ceiling = slab(H - 0.02, 0.012, -T - 0.002, mats.whitewash); ceiling.name = "ceiling";
    const RAIL = 0.9, wall = OUT - T - 0.012;
    put(box(wall + 7.2, RAIL, 0.02), teal, (wall - 7.2) / 2, F + RAIL / 2 + 0.02, -HALF + T + 0.012); put(box(0.02, RAIL, 2 * (HALF - T) - 0.04), teal, wall, F + RAIL / 2 + 0.02, 0);
    plank(beams, wall + 7.2, 0.07, 0.05, (wall - 7.2) / 2, F + RAIL + 0.05, -HALF + T + 0.028); plank(beams, 0.05, 0.07, 2 * (HALF - T) - 0.08, wall - 0.016, F + RAIL + 0.05, 0);

    /* the boards in their frames, each with a ledge for the chalk */
    for (const b of BOARDS) if (b.e === e) {
      const { w: bw, h: bh, y } = BOARD, mid = F + y + bh / 2;
      const on = (list: THREE.BufferGeometry[] | THREE.Material, w0: number, h0: number, d0: number, x: number, up: number, out: number) => { const [wu, wv, u, v] = b.end ? [d0, w0, b.u - out, b.v + x] : [w0, d0, b.u + x, b.v + out]; if (Array.isArray(list)) plank(list, wu, h0, wv, u, up, v); else put(box(wu, h0, wv), list, u, up, v); };
      on(slate, bw, bh, 0.03, 0, mid, 0.05);
      for (const s of [-1, 1]) { on(beams, 0.1, bh + 0.2, 0.07, s * (bw / 2 + 0.05), mid, 0.045); on(beams, bw + 0.3, 0.1, 0.08, 0, mid + s * (bh / 2 + 0.05), 0.05); }
      on(beams, bw + 0.1, 0.03, 0.17, 0, mid - bh / 2 - 0.09, 0.12);
      const chalk: THREE.BufferGeometry[] = [], x0 = -bw / 2 + 0.3 + rnd() * 1.4; for (let i = 0; i < 4; i++) { const o = new THREE.CylinderGeometry(0.009, 0.009, 0.05 + rnd() * 0.05, 8).rotateZ(Math.PI / 2).rotateY((b.end ? Math.PI / 2 : 0) + (rnd() - 0.5) * 0.9), x = x0 + i * 0.13, out = 0.13 + rnd() * 0.04; chalk.push(o.translate(e * (b.end ? b.u - out : b.u + x), mid - bh / 2 - 0.066, b.end ? b.v + x : b.v + out)); }
      const c = new THREE.Mesh(mergeGeometries(chalk)!, new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 1 })), g = new THREE.Group(); g.position.copy(w.position); g.rotation.copy(w.rotation); g.add(c); loose.add(g);
    }

    /* a bench to sit and read from, a table, and two lamps under the beams */
    plank(beams, BENCH.long, 0.055, 0.4, BENCH.u, F + 0.46, BENCH.v); plank(beams, BENCH.long - 0.5, 0.09, 0.05, BENCH.u, F + 0.36, BENCH.v);
    for (const s of [-1, 1]) { plank(beams, 0.07, 0.44, 0.34, BENCH.u + s * (BENCH.long / 2 - 0.3), F + 0.22, BENCH.v); }
    seg(seen, e, BENCH.u - BENCH.long / 2 + 0.1, BENCH.v, BENCH.u + BENCH.long / 2 - 0.1, BENCH.v, 0.18);
    const round = (pts: [number, number][], mat: THREE.Material, u: number, y: number, v: number) => put(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 40), mat, u, y, v);
    round([[0.3, 0], [0.3, 0.05], [0.16, 0.11], [0.09, 0.2], [0.075, 0.5], [0.12, 0.68], [0.22, 0.74], [TABLE.r - 0.06, 0.76], [TABLE.r, 0.78], [TABLE.r, 0.81], [TABLE.r - 0.02, 0.825], [0, 0.825]], mats.marble, TABLE.u, F, TABLE.v);
    { const [x, z] = at(e, TABLE.u, TABLE.v); seen.push({ ax: x - 0.01, az: z, bx: x + 0.01, bz: z, r: TABLE.r - 0.05 }); }
    for (const u of [-3.4, 1.9]) { put(new THREE.SphereGeometry(0.15, 20, 14), lamp, u, F + 3.75, 0.2); round([[0.012, 0.14], [0.05, 0.14], [0.06, 0.18], [0.012, 0.22], [0.012, H - F - 3.9]], mats.gold, u, F + 3.75, 0.2); }
    put(mergeGeometries(beams)!, timber);
    const show = e > 0 ? spring(kit) : stage(kit); show.position.set(e * WING.x, F + 0.825, WING.z); { const [lx, lz] = fromWing(e, TABLE.u, TABLE.v); show.position.x = lx; show.position.z = lz; } show.rotation.y = -e * WING.tilt; inRoom(show); loose.add(show);

    /* where nobody can walk */
    for (const v of [-HALF + 1.4, 0, HALF - 1.4]) seg(walls, e, -5.1, v, 5.1, v, 1.75); // while the land is planted: the whole wing
    seg(seen, e, BACK + 2, -HALF + T / 2, OUT - T / 2, -HALF + T / 2, 0.25); seg(seen, e, OUT - T / 2, T / 2 - HALF, OUT - T / 2, HALF - T / 2, 0.25);
    seg(seen, e, FRONT + 1, HALF - T / 2, DOOR.u - DOOR.w / 2 - 0.1, HALF - T / 2, 0.25); seg(seen, e, DOOR.u + DOOR.w / 2 + 0.1, HALF - T / 2, OUT - T / 2, HALF - T / 2, 0.25);
  }
  kit.segs.push(...walls);
  kit.shadowed(all); kit.shadowed(loose); all.traverse((o) => { if (o.name === "ceiling") o.castShadow = false; });
  to.add(all, loose);

  // is a point in one of the rooms, for the shader: 1 well inside, 0 at the outer face of the walls
  const f = (n: number) => n.toFixed(4), c = Math.cos(HOUSE.turn), s = Math.sin(HOUSE.turn), ct = Math.cos(WING.tilt), st = Math.sin(WING.tilt);
  const px = `(vRoom.x - (${f(HOUSE.x)}))`, pz = `(vRoom.z - (${f(HOUSE.z)}))`, a = `(abs(${px} * ${f(c)} - ${pz} * ${f(s)}) - ${f(WING.x)})`, b = `(${px} * ${f(s)} + ${pz} * ${f(c)} + ${f(-WING.z)})`;
  const u = `(${a} * ${f(ct)} + ${b} * ${f(st)})`, v = `(${b} * ${f(ct)} - ${a} * ${f(st)})`;
  return {
    inside: `(vRoom.y < ${f(HOUSE.y + H - 0.005)} && vRoom.y > ${f(HOUSE.y + F - 0.009)} && ${u} > -9.0 ? smoothstep(0.02, 0.4, min(${f(HALF)} - abs(${v}), ${f(OUT)} - ${u})) : 0.0)`,
    /** Everything outside has been planted: from now on only the walls are in the way. */
    planted() { for (const w of walls) kit.segs.splice(kit.segs.indexOf(w), 1); kit.segs.push(...seen); },
    /** What is too small to be seen from afar. */
    loose,
  };
}

/** Give small things the soft warm light of the room they stand in. */
function inRoom(o: THREE.Object3D) {
  const done = new Map<THREE.Material, THREE.Material>();
  o.traverse((x) => {
    const m = x as THREE.Mesh, from = m.material as THREE.MeshStandardMaterial; if (!m.isMesh || !from.isMeshStandardMaterial) return;
    if (!done.has(from)) { const c = from.clone(); c.name = ""; c.onBeforeCompile = from.onBeforeCompile; c.customProgramCacheKey = from.customProgramCacheKey; done.set(from, roomLit(c, "mix(vec3(1.25, 1.05, 0.85), vec3(2.3, 2.1, 1.85), 0.5 + 0.5 * vRoomN.y)")); }
    m.material = done.get(from)!;
  });
}

const flat = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map((o) => (o.index ? o.toNonIndexed() : o)))!;

/** On the table of the first wing: a basin of still dark water, and a small white castle that rises out of it. */
function spring(kit: Kit) {
  const g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: 0x4b3d5c, roughness: 1 });
  g.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.36, 0], [0.42, 0.03], [0.45, 0.09], [0.46, 0.1], [0.43, 0.105], [0.4, 0.06], [0.3, 0.02]].map(([a, b]) => new THREE.Vector2(a, b)), 56), kit.mats.marble));
  g.add(new THREE.Mesh(new THREE.CircleGeometry(0.415, 56).rotateX(-Math.PI / 2).translate(0, 0.082, 0), new THREE.MeshStandardMaterial({ color: 0x0c1626, roughness: 0.06, metalness: 0.2 })));
  const ripples = new THREE.MeshBasicMaterial({ color: 0x9fb4c8, transparent: true, opacity: 0.35 }); for (const r of [0.17, 0.235, 0.32]) g.add(new THREE.Mesh(new THREE.RingGeometry(r, r + 0.004, 64).rotateX(-Math.PI / 2).translate(0, 0.0835, 0), ripples));
  const parts: THREE.BufferGeometry[] = [], roofs: THREE.BufferGeometry[] = [], holes: THREE.BufferGeometry[] = [];
  const tower = (x: number, z: number, r: number, h: number, roof: number) => { // the lowest have only just come up
    parts.push(new THREE.CylinderGeometry(r * 0.9, r, h, 18).translate(x, 0.07 + h / 2, z), new THREE.CylinderGeometry(r * 1.16, r * 0.92, r * 0.4, 18).translate(x, 0.07 + h, z)); roofs.push(new THREE.ConeGeometry(r * 1.2, roof, 18).translate(x, 0.07 + h + r * 0.2 + roof / 2, z));
    for (let i = 0; i < 4; i++) if (h > 0.12) holes.push(new THREE.BoxGeometry(r * 0.24, r * 0.6, r * 0.1).translate(0, 0, r * 0.94).rotateY(i * 1.571 + 0.5).translate(x, 0.07 + h * 0.72, z));
  };
  tower(0, 0, 0.045, 0.36, 0.13); tower(0.075, 0.03, 0.028, 0.22, 0.09); tower(-0.07, 0.045, 0.03, 0.17, 0.09); tower(-0.03, -0.08, 0.026, 0.26, 0.09); tower(0.06, -0.07, 0.022, 0.12, 0.07); tower(0.02, 0.105, 0.022, 0.07, 0.06); tower(-0.115, -0.03, 0.02, 0.03, 0.055); tower(0.135, -0.02, 0.018, 0.0, 0.045);
  g.add(new THREE.Mesh(flat(parts), white), new THREE.Mesh(flat(roofs), kit.mats.gold), new THREE.Mesh(flat(holes), dark)); return g;
}

/** On the table of the other wing: a toy theatre, with cut-out figures on its stage and worlds hung one behind the other. */
function stage(kit: Kit) {
  const g = new THREE.Group(), std = (color: number, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, side: THREE.DoubleSide }), red = std(0x9a2f2a, 0.95), cream = std(0xe9dcc0), gold = kit.mats.gold;
  const shape = (pts: [number, number][]) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; }, card = (s: THREE.Shape, mat: THREE.Material, z: number, d = 0.004) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 16 }), mat); m.position.z = z; g.add(m); return m; };
  const W = 0.36, TOP = 0.56, D = -0.2;
  g.add(new THREE.Mesh(new THREE.BoxGeometry(2 * W + 0.12, 0.07, 0.5).translate(0, 0.035, 0), cream), new THREE.Mesh(new THREE.BoxGeometry(2 * W + 0.14, 0.012, 0.52).translate(0, 0.074, 0), gold));
  { const s = shape([[-W - 0.05, 0.07], [W + 0.05, 0.07], [W + 0.05, TOP], [0, TOP + 0.14], [-W - 0.05, TOP]]), p = new THREE.Path(), r = W - 0.05; p.moveTo(-r, 0.1); p.lineTo(r, 0.1); p.lineTo(r, 0.2); p.absarc(0, 0.2, r, 0, Math.PI, false); p.closePath(); s.holes.push(p); card(s, cream, 0.2, 0.025);
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.01, 8, 40, Math.PI).translate(0, 0.2, 0.225), gold), sun = new THREE.Mesh(new THREE.CircleGeometry(0.035, 24).translate(0, TOP + 0.05, 0.227), gold); g.add(t, sun); }
  for (const e of [-1, 1]) { // curtains, drawn back in folds
    const o = new THREE.PlaneGeometry(0.17, 0.42, 26, 10), p = o.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.085, y = p.getY(i), k = 1 - 0.55 * Math.exp(-(((y + 0.06) / 0.09) ** 2)); p.setXYZ(i, e * (W - 0.03 - x * k), y + 0.29, 0.17 + 0.011 * Math.sin(x * 190)); } o.computeVertexNormals(); g.add(new THREE.Mesh(o, red));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.46, 0.4).translate(e * (W + 0.03), 0.3, 0), cream));
  }
  const hills = (z: number, y: number, a: number, f: number, col: number) => { const pts: [number, number][] = [[W, 0.08], [-W, 0.08]]; for (let i = 0; i <= 30; i++) { const x = -W + (i / 30) * 2 * W; pts.push([x, y + a * Math.sin(x * f + z * 40) + a * 0.5 * Math.sin(x * f * 2.3 + z * 9)]); } card(shape(pts), std(col), z); };
  card(shape([[-W, 0.08], [W, 0.08], [W, TOP], [-W, TOP]]), std(0x4e6f96), D - 0.03); hills(D + 0.02, 0.3, 0.035, 13, 0x7f8fb0); hills(D + 0.09, 0.22, 0.03, 10, 0x6d9a86); hills(D + 0.17, 0.14, 0.018, 12, 0xb9a552);
  { const m = new THREE.Mesh(new THREE.CircleGeometry(0.045, 28).translate(0.09, 0.4, D - 0.022), gold); g.add(m); }
  // a few figures: robe and head, each its own colour and height
  for (const [x, z, h, col, lean] of [[-0.17, 0.06, 0.15, 0x6b3f7a, 0.1], [-0.06, 0.12, 0.12, 0x2f6f7a, -0.06], [0.05, 0.03, 0.17, 0xe6dcc8, 0], [0.16, 0.1, 0.13, 0xb5562f, 0.12], [0.22, -0.02, 0.11, 0x33495f, -0.1]] as const) {
    const m = card(shape([[-0.035, 0], [0.035, 0], [0.02, h * 0.55], [0.045, h * 0.72], [0.015, h * 0.7], [0.012, h * 0.8], [-0.012, h * 0.8], [-0.015, h * 0.7], [-0.04, h * 0.5], [-0.02, h * 0.55]]), std(col), z), head = new THREE.Mesh(new THREE.CircleGeometry(h * 0.11, 18), std(0xe8cfa8)); head.position.set(0, h * 0.88, 0.003); m.add(head); m.position.set(x, 0.08, z); m.rotation.z = lean;
  }
  return g;
}
