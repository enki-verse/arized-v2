/*
 * Where the two long halls end: a half-round colonnade with seats between its columns, and a stair up through the meadow to a lookout
 * at the cliff. The east end is shade and water, a still pool with gilded rings under a wisteria. The west end is sun and stone: its
 * floor is a sundial, and because the sun of Ouranos never moves, it always tells the same hour.
 * Inside a hall's group, +z points away from the rotunda and the floor's middle line is x = 0.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Kit } from "./kit";

export const HALL_X = 15, HALL_Z = 27, HALL_IN = 22.375, HALL_W = 9.5, HALL_H = 6, FLOOR = 0.32;
const Z0 = HALL_IN + 0.5, MID = Z0 + 1.2, R = 5, RIM = HALL_W / 2 + 0.8, FOOT = MID + RIM + 1.05; // the wall, the half round's centre, the ring of columns, the floor's edge, the foot of its steps
const CENTRE = MID + 0.9; // what stands in the middle
/** The lookouts, as (metres out from the hall's door, height of the floor). Both lie on the hall's own line. */
const LOOK = { e: { z: 37, y: 1.36 }, w: { z: 40.6, y: 2.16 } }, LR = 2.6, STAIR = 1.3;
const lookOf = (x: number) => (x > 0 ? LOOK.e : LOOK.w);

/** Height of the floor beyond a hall's last room, or -1 where there is only meadow. */
export function endFloor(x: number, z: number) {
  const s = z - HALL_Z, d = Math.abs(x) - HALL_X, l = lookOf(x);
  if (d < Z0 - 0.6) return -1;
  const r = d > MID ? Math.hypot(s, d - MID) : Math.abs(s), top = Math.min(1, (RIM + 1.15 - r) / 1.1);
  if (top > 0) return FLOOR * top;
  if (Math.hypot(s, d - l.z) < LR) return l.y;
  if (Math.abs(s) < STAIR && d < l.z) return Math.max(0.02, stairY(d, l));
  return -1;
}
const stairY = (d: number, l: { z: number; y: number }) => (l.y * (d - FOOT - 0.5)) / (l.z - LR - 0.1 - FOOT - 0.5);
/** Where no grass can grow: the steps, the stair and the lookout. */
export const underEnd = (x: number, z: number) => {
  const s = Math.abs(z - HALL_Z), d = Math.abs(x) - HALL_X, l = lookOf(x);
  return d > Z0 && (Math.hypot(s, d - MID) < RIM + 1 || Math.hypot(s, d - l.z) < LR + 0.15 || (s < STAIR + 0.12 && d < l.z));
};
/** Places to walk by, for finding the way: round the middle, down the steps and up to the lookout. */
export const endPlaces = (side: 1 | -1): [number, number][] => {
  const l = lookOf(side), q = (d: number, s: number): [number, number] => [side * (HALL_X + d), HALL_Z + s];
  return [q(Z0 + 0.6, 0), q(CENTRE - 0.4, 2.5), q(CENTRE - 0.4, -2.5), q(CENTRE + 2.4, 1.5), q(CENTRE + 2.4, -1.5), q(MID + RIM - 0.4, 0), q(FOOT + 0.3, 0), q(FOOT + 0.7, -3.4),
    ...[0.3, 0.6, 0.9].map((t) => q(FOOT + (l.z - LR - FOOT) * t, 0)), q(l.z - 1.6, 0), q(l.z + 0.4, 0), q(l.z, 1.3), q(l.z, -1.3)];
};

type Tools = Pick<Kit, "scene" | "fancy" | "mats" | "nm" | "scan" | "shadowed" | "segs" | "circs" | "sun" | "dice" | "homeGround" | "arched"> & {
  column: (h: number, r: number) => THREE.Object3D; frieze: THREE.Material; pool: (r: number, depth: number) => THREE.Mesh;
};

export function makeHallEnd(g: THREE.Group, side: 1 | -1, kit: Tools) {
  const { mats, nm } = kit, { marble, stone, gold } = mats, H = HALL_H, F = FLOOR, V = (a: number, b: number) => new THREE.Vector2(a, b);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, turn = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = turn; g.add(m); return m; };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  /** Part of a round thing: a profile (radius, height) carried from one angle to another, 0 being straight out from the hall. */
  const swept = (pts: [number, number][], a0: number, a1: number, rows: number, mat: THREE.Material = marble, x = 0, z = MID) => {
    const m = add(new THREE.LatheGeometry(pts.map(([a, b]) => V(a, b)), Math.max(8, Math.round((a1 - a0) * 26)), a0, a1 - a0), mat, x, 0, z); m.userData.strip = rows; return m;
  };
  const Q = Math.PI / 2, deg = Math.PI / 180, world = new THREE.Vector3();
  const at = (x: number, z: number) => { world.set(x, 0, z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, g.rotation.y).add(g.position); return [world.x, world.z] as const; };
  const seg = (ax: number, az: number, bx: number, bz: number, r = 0.3) => { const [a, b] = at(ax, az), [c, d] = at(bx, bz); kit.segs.push({ ax: a, az: b, bx: c, bz: d, r }); };
  const arcWall = (cz: number, r: number, a0: number, a1: number, thick: number) => { const n = Math.ceil((a1 - a0) / 0.2), p = (i: number) => { const a = a0 + ((a1 - a0) * i) / n; return [Math.sin(a) * r, cz + Math.cos(a) * r] as const; }; for (let i = 0; i < n; i++) seg(...p(i), ...p(i + 1), thick); };

  /* the floor, and three steps all the way round */
  const plan = new THREE.Shape(); plan.moveTo(-RIM, Z0 - 0.1); plan.lineTo(RIM, Z0 - 0.1); plan.lineTo(RIM, MID); plan.absarc(0, MID, RIM, 0, Math.PI, false); plan.closePath();
  add(new THREE.ExtrudeGeometry(plan, { depth: F, bevelEnabled: false, curveSegments: 64 }).rotateX(Q), marble, 0, F);
  const step: [number, number][] = [[RIM + 1.05, -0.3]]; for (let i = 0; i < 3; i++) { const r = RIM + 0.7 - i * 0.35, y = (i + 1) * 0.107; step.push([r + 0.35, y - 0.107], [r + 0.35, y - 0.02], [r + 0.33, y], [r, y]); }
  swept(step, -Q, Q, 56);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) add(box(1.05 - i * 0.35, 0.107, 1.3), marble, sx * (RIM + (1.05 - i * 0.35) / 2), 0.0535 + i * 0.107, MID - 0.65);

  /* the columns and what they carry, the same mouldings as the front of the hall */
  const E = H - 0.95, spots = [22, 56, 90].flatMap((a) => [-a * deg, a * deg]);
  for (const a of spots) { const c = kit.column(E - F - 0.62, 0.3); c.position.set(Math.sin(a) * R, F, MID + Math.cos(a) * R); c.rotation.y = a; g.add(c); }
  const beam: [number, number][] = [[-0.36, 0], [0.36, 0], [0.36, 0.2], [0.4, 0.215], [0.4, 0.38], [0.47, 0.41], [0.47, 0.46], [0.36, 0.47]], crown: [number, number][] = [[0.36, 0.9], [0.44, 0.93], [0.5, 1], [0.66, 1.03], [0.66, 1.16], [0.6, 1.22], [-0.5, 1.22], [-0.5, 1.1], [-0.4, 1.04], [-0.36, 0.9], [-0.36, 0]];
  swept(beam.map(([a, b]) => [R + a, E + b]), -Q, Q, 40); swept(crown.map(([a, b]) => [R + a, E + b]), -Q, Q, 66);
  const band = swept([[R + 0.36, E + 0.47], [R + 0.36, E + 0.9]], -Q, Q, 24, kit.frieze), uv = band.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * Math.PI * (R + 0.36)) / (HALL_W + 1.6));
  for (const sx of [-1, 1]) { // the short straight pieces back to the wall, on a pilaster
    const s = new THREE.Shape([...beam, ...crown].map(([a, b]) => V(sx * (R + a), E + b))); add(new THREE.ExtrudeGeometry(s, { depth: MID - Z0, bevelEnabled: false }), marble, 0, 0, Z0);
    add(box(0.56, E - F, 0.3), marble, sx * R, F + (E - F) / 2, Z0 + 0.15); add(box(0.68, 0.3, 0.42), marble, sx * R, F + 0.15, Z0 + 0.2); add(box(0.68, 0.2, 0.42), marble, sx * R, E - 0.1, Z0 + 0.2);
  }
  add(box(2 * R - 0.7, 0.42, 0.24), marble, 0, E + 0.21, Z0 + 0.12); add(box(2 * R - 0.7, 0.12, 0.4), marble, 0, E + 0.48, Z0 + 0.2);

  /* curved seats with a low back between the outer columns */
  const seat: [number, number][] = [[5.16, F], [5.16, 1.2], [5.13, 1.25], [5.05, 1.25], [5.01, 1.2], [4.95, 0.79], [4.44, 0.79], [4.41, 0.76], [4.41, 0.71], [4.52, 0.68], [4.52, F]];
  for (const [a0, a1] of [[27.5, 50.5], [61.5, 84.5]]) for (const s of [-1, 1]) {
    const [p, q] = s < 0 ? [-a1 * deg, -a0 * deg] : [a0 * deg, a1 * deg]; swept(seat, p, q, 44, marble);
    for (const a of [p, q]) { add(box(0.16, 0.72, 0.8), marble, Math.sin(a) * 4.8, F + 0.36, MID + Math.cos(a) * 4.8, a); add(box(0.22, 0.08, 0.86), marble, Math.sin(a) * 4.8, F + 0.76, MID + Math.cos(a) * 4.8, a); }
    arcWall(MID, 4.85, Math.min(p, q) - 0.12, Math.max(p, q) + 0.12, 0.36);
  }
  for (const s of [-1, 1]) { arcWall(MID, R, s * 22 * deg - 0.06, s * 22 * deg + 0.06, 0.32); seg(s * R, Z0, s * R, MID, 0.4); }

  /* the way out: a keystone, a niche with an urn to either side, and the gable dressed like the one in front */
  add(box(0.4, 0.62, 0.3), marble, 0, F + 3.85 + 0.16, Z0 + 0.12);
  const urn = [[0.17, 0], [0.17, 0.05], [0.07, 0.1], [0.055, 0.17], [0.11, 0.24], [0.24, 0.42], [0.29, 0.62], [0.27, 0.78], [0.17, 0.89], [0.14, 0.95], [0.21, 1.02], [0.2, 1.05], [0.12, 1.04]] as [number, number][];
  for (const sx of [-1, 1]) {
    const x = sx * 3.32; add(kit.arched(0, 0, 0.1, 1.15, 2.5, 0.16), marble, x, F + 0.95, Z0); add(box(1.6, 0.1, 0.34), marble, x, F + 0.92, Z0 + 0.1);
    const hollow = nm("niche", new THREE.MeshStandardMaterial({ color: side > 0 ? 0x8f7fb0 : 0xc79a5a, roughness: 0.95 }));
    const back = new THREE.Shape(); back.moveTo(-0.575, 0); back.lineTo(0.575, 0); back.lineTo(0.575, 1.925); back.absarc(0, 1.925, 0.575, 0, Math.PI, false); back.closePath();
    add(new THREE.ShapeGeometry(back, 20), hollow, x, F + 0.95, Z0 + 0.012);
    const u = add(new THREE.LatheGeometry(urn.map(([a, b]) => V(a, b * 1.15)), 32), marble, x, F + 0.97, Z0 + 0.2); u.scale.z = 0.62; u.userData.strip = 40;
    for (const h of [-1, 1]) { const ear = add(new THREE.TorusGeometry(0.12, 0.02, 8, 18, Math.PI), marble, x + h * 0.245, F + 0.97 + 0.98, Z0 + 0.2); ear.rotation.z = -h * Q; }
  }

  if (side > 0) shade(); else dial();
  lookout();
  return;

  /* ---- the east end: a pool, gilded rings above it, and beams for the wisteria ---- */
  function shade() {
    swept([[1.42, F], [1.42, F + 0.06], [1.34, F + 0.09], [1.3, F + 0.14], [1.32, F + 0.34], [1.4, F + 0.4], [1.42, F + 0.46], [1.39, F + 0.5], [1.12, F + 0.5], [1.08, F + 0.47], [1.08, F + 0.05]], -Math.PI, Math.PI, 70, marble, 0, CENTRE);
    const water = kit.pool(1.09, 0.3); water.position.set(0, F + 0.36, CENTRE); g.add(water);
    swept([[0.2, F], [0.17, F + 0.42], [0.09, F + 0.5], [0.07, F + 0.62], [0.12, F + 0.72], [0.055, F + 0.8], [0.045, F + 0.98], [0.1, F + 1.02], [0.001, F + 1.04]], -Math.PI, Math.PI, 30, marble, 0, CENTRE);
    { // the rings of the sky: meridian, horizon, equator, the two tropics and the sun's own road, round a small golden Ouranos
      const s = new THREE.Group(), r = 0.66; s.position.set(0, F + 1.04 + r, CENTRE); s.rotation.y = 0.5; g.add(s);
      const hoop = (q: number, w: number, t: number, up = 0) => new THREE.LatheGeometry([V(q - t, -w), V(q, -w), V(q, w), V(q - t, w), V(q - t, -w)], 72).translate(0, up, 0);
      const put = (geo: THREE.BufferGeometry, turn: [number, number, number] = [0, 0, 0]) => { const m = new THREE.Mesh(geo, gold); m.rotation.set(...turn); s.add(m); return m; };
      put(hoop(r, 0.022, 0.016), [Q, 0, 0]); put(hoop(r + 0.03, 0.02, 0.05));
      const tilt = new THREE.Group(); tilt.rotation.z = 0.56; s.add(tilt); const lean = (m: THREE.Mesh) => tilt.add(m);
      lean(put(hoop(r - 0.03, 0.026, 0.012))); lean(put(hoop(r - 0.03, 0.02, 0.012), [Q, 0, 0])); lean(put(hoop(r - 0.03, 0.02, 0.012), [Q, 0, Q]));
      for (const y of [-0.25, 0.25]) lean(put(hoop(Math.sqrt((r - 0.03) ** 2 - y * y), 0.012, 0.012, y)));
      lean(put(hoop(r - 0.045, 0.05, 0.01), [0.41, 0, 0])); lean(put(new THREE.CylinderGeometry(0.011, 0.011, 2 * r + 0.34, 10)));
      lean(put(new THREE.ConeGeometry(0.035, 0.12, 12).translate(0, r + 0.2, 0))); lean(put(new THREE.SphereGeometry(0.1, 28, 18)));
    }
    const [cx, cz] = at(0, CENTRE); kit.circs.push({ x: cx, z: cz, r: 1.45 });

    const beams = nm("timber", new THREE.MeshStandardMaterial({ map: kit.scan("old_planks_02_col", true), color: new THREE.Color(1.9, 1.75, 1.6), roughness: 0.9 })), top = E + 1.22, long: THREE.BufferGeometry[] = [];
    const reach = (x: number) => MID + Math.sqrt(Math.max(0, (R + 1.0) ** 2 - x * x));
    const piece = (w: number, h: number, d: number, x: number, y: number, z: number) => { const o = box(w, h, d).translate(x, y, z), p = o.attributes.position, n = o.attributes.normal, t = o.attributes.uv, lengthways = d > w; for (let i = 0; i < p.count; i++) { const across = Math.abs(n.getY(i)) > 0.5 ? (lengthways ? p.getX(i) : p.getZ(i)) : p.getY(i); t.setXY(i, 0.03 + ((across * 0.6 + x * 0.37 + z * 0.21) % 0.2 + 0.2) % 0.2, (lengthways ? p.getZ(i) : p.getX(i)) * 0.5); } long.push(o); };
    for (let i = -3; i <= 3; i++) { const x = i * 1.42, z1 = reach(x); piece(0.15, 0.22, z1 - Z0 - 0.35, x, top + 0.11, (z1 + Z0 + 0.35) / 2); }
    for (let z = Z0 + 0.8; z < MID + R + 0.6; z += 0.62) { const half = z < MID ? R + 0.7 : Math.sqrt(Math.max(0.6, (R + 0.72) ** 2 - (z - MID) ** 2)); piece(2 * half, 0.09, 0.07, 0, top + 0.265, z); }
    add(mergeGeometries(long)!, beams);
    for (const sx of [-1, 1]) { add(box(0.62, 0.46, 0.7), stone, sx * 4.32, F + 0.23, Z0 + 0.42); add(box(0.7, 0.07, 0.78), marble, sx * 4.32, F + 0.48, Z0 + 0.42); }
    wisteria(top + 0.3, reach);
  }

  /** Stems that climb from two stone tubs, leaves over the beams, and long clusters of violet flowers hanging through them. */
  function wisteria(y: number, reach: (x: number) => number) {
    const rnd = kit.dice(4107), v = new THREE.Group(); v.position.copy(g.position); v.rotation.copy(g.rotation); kit.scene.add(v); // not part of the hall: living things take no baked light
    const bark = new THREE.MeshStandardMaterial({ color: 0x7d6a55, roughness: 1 }), P = (x: number, h: number, z: number) => new THREE.Vector3(x, h, z), stems: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
      const turn = k * 2.1, pts = [P(sx * 4.32, F + 0.45, Z0 + 0.42)];
      for (let i = 1; i <= 9; i++) { const t = i / 9, a = turn + t * 7; pts.push(P(sx * (4.55 + 0.1 * t) + Math.cos(a) * 0.13, F + 0.45 + t * (y - F - 0.5), Z0 + 0.42 + Math.sin(a) * 0.12)); }
      const zEnd = MID + 1 + k * 1.4; for (let i = 1; i <= 7; i++) { const t = i / 7; pts.push(P(sx * (4.5 - t * (0.8 + k * 1.5)) + Math.sin(t * 8 + k) * 0.14, y + 0.04 + Math.sin(t * 11 + k) * 0.03, Z0 + 0.5 + (zEnd - Z0) * t)); }
      const c = new THREE.CatmullRomCurve3(pts), n = 70, o = new THREE.TubeGeometry(c, n, 0.05 - k * 0.008, 7), p = o.attributes.position; // thinner and thinner, and never quite round
      for (let i = 0; i <= n; i++) { const m = c.getPointAt(i / n), w = 1 - 0.65 * (i / n) + Math.sin(i * 1.7 + k) * 0.1; for (let j = 0; j <= 7; j++) { const q = i * 8 + j; p.setXYZ(q, m.x + (p.getX(q) - m.x) * w, m.y + (p.getY(q) - m.y) * w, m.z + (p.getZ(q) - m.z) * w); } }
      stems.push(o);
    }
    v.add(new THREE.Mesh(mergeGeometries(stems)!, bark));

    // one cluster: small two-lipped flowers round a thread, wide and pale where they are open, narrow and dark at the tip
    const florets = kit.fancy ? 44 : 22, pos: number[] = [], col: number[] = [], nor: number[] = [], c = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3(), n = new THREE.Vector3();
    const tri = (...q: THREE.Vector3[]) => { for (const w of q) { pos.push(w.x, w.y, w.z); nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b); } };
    for (let i = 0; i < florets; i++) {
      const t = (i + rnd() * 0.8) / florets, an = i * 2.4 + rnd() * 0.6, r = 0.075 * (1 - t) ** 0.7 + 0.008, s = (kit.fancy ? 0.034 : 0.05) * (1 - 0.55 * t) * (0.85 + rnd() * 0.3);
      o.set(Math.cos(an) * r, -t * 0.5 - 0.02, Math.sin(an) * r); a.set(-Math.sin(an), 0, Math.cos(an)); b.set(Math.cos(an) * 0.45, 0.9, Math.sin(an) * 0.45); n.set(Math.cos(an), 0.35, Math.sin(an)).normalize();
      c.setHSL(0.735 + rnd() * 0.02, 0.42 + t * 0.2, 0.78 - t * 0.26 + rnd() * 0.05); const p = (u: number, w: number, out = 0) => o.clone().addScaledVector(a, u * s).addScaledVector(b, w * s).addScaledVector(n, out * s);
      tri(p(-1, 0.15), p(0, 0, 0.35), p(-0.55, 1)); tri(p(0, 0, 0.35), p(0.55, 1), p(-0.55, 1)); tri(p(0, 0, 0.35), p(1, 0.15), p(0.55, 1)); // the raised petal
      c.offsetHSL(0.01, 0.12, -0.14); tri(p(-0.45, -0.1, 0.3), p(0, -0.75, 0.75), p(0.45, -0.1, 0.3)); // and the lip under it
    }
    const bunch = new THREE.BufferGeometry(); for (const [k, arr] of [["position", pos], ["normal", nor], ["color", col]] as const) bunch.setAttribute(k, new THREE.Float32BufferAttribute(arr, 3));
    const flower = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x3a2a58, emissiveIntensity: 0.25 });
    const many = kit.fancy ? 240 : 130, fl = new THREE.InstancedMesh(bunch, flower, many), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    /** Somewhere over the beams, thicker near the stems and the outer edge than in the middle, where the sky shows. */
    const over = () => { for (;;) { const x = (rnd() * 2 - 1) * 5.5, z = Z0 + 0.5 + rnd() * 6.4; if (z > reach(x) - 0.25) continue; const d = Math.hypot(x, z - CENTRE), clump = 0.5 + 0.5 * Math.sin(x * 2.1 + 1.3) * Math.cos(z * 1.7 + x * 0.6); if (rnd() < Math.min(1, Math.max(0.05, (d - 0.9) / 2.6)) * (0.25 + 0.75 * clump)) return [x, z] as const; } };
    for (let i = 0; i < many; i++) { const [x, z] = over(), s = 0.9 + rnd() * 0.8; fl.setMatrixAt(i, M.compose(P(x, y - 0.02 - rnd() * 0.12, z), q.setFromEuler(e.set((rnd() - 0.5) * 0.16, rnd() * 6.28, (rnd() - 0.5) * 0.16)), P(s, s * (0.9 + rnd() * 0.4), s))); }
    fl.name = "wisteria"; v.add(fl);

    // a leaf: a stalk with pairs of pointed leaflets
    pos.length = nor.length = col.length = 0;
    for (let i = 0; i < 11; i++) {
      const pair = Math.min(5, Math.floor(i / 2)), s = i === 10 ? 0 : i % 2 ? 1 : -1, z = 0.05 + pair * 0.042, L = 0.085 - Math.abs(pair - 2) * 0.008; c.setHSL(0.23 + rnd() * 0.03, 0.45, 0.24 + rnd() * 0.09);
      const base = P(0, -z * z * 1.6, z), dir = P(s * 0.92, -0.25, s ? 0.4 : 1).normalize(), wide = P(-dir.z, 0, dir.x).multiplyScalar(0.019); n.set(s * 0.2, 1, 0).normalize();
      const m = base.clone().addScaledVector(dir, L * 0.42), end = base.clone().addScaledVector(dir, L); tri(base, m.clone().add(wide), m.clone().sub(wide)); tri(m.clone().add(wide), end, m.clone().sub(wide));
    }
    const leaf = new THREE.BufferGeometry(); for (const [k, arr] of [["position", pos], ["normal", nor], ["color", col]] as const) leaf.setAttribute(k, new THREE.Float32BufferAttribute(arr, 3));
    const lots = kit.fancy ? 1500 : 700, lv = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), lots);
    for (let i = 0; i < lots; i++) { const [x, z] = over(), s = (kit.fancy ? 1.25 : 1.7) + rnd() * 0.7; lv.setMatrixAt(i, M.compose(P(x, y + (rnd() - 0.25) * 0.3, z), q.setFromEuler(e.set(0.35 + rnd() * 0.8, rnd() * 6.28, (rnd() - 0.5) * 0.9, "YXZ")), P(s, s, s))); }
    lv.name = "wisteria leaves"; v.add(lv); kit.shadowed(v);
  }

  /* ---- the west end: a tall pointer, and the hours set in the floor round its foot ---- */
  function dial() {
    const foot: [number, number][] = [[0.78, F], [0.78, F + 0.13], [0.76, F + 0.15], [0.62, F + 0.15], [0.62, F + 0.28], [0.6, F + 0.3], [0.001, F + 0.3]]; swept(foot, -Math.PI, Math.PI, 30, marble, 0, CENTRE);
    const rose = nm("rosestone", new THREE.MeshStandardMaterial({ color: 0xb4715c, roughness: 0.6 })), tall = 2.55, y0 = F + 0.3, set = 0.7;
    add(box(0.56, 0.4, 0.56), marble, 0, y0 + 0.2, CENTRE, set); add(box(0.64, 0.07, 0.64), marble, 0, y0 + 0.42, CENTRE, set);
    const shaft = new THREE.CylinderGeometry(0.165, 0.275, tall, 4, 1).rotateY(Math.PI / 4).toNonIndexed(); shaft.computeVertexNormals(); add(shaft, rose, 0, y0 + 0.455 + tall / 2, CENTRE, set);
    const tip = new THREE.ConeGeometry(0.165, 0.24, 4).rotateY(Math.PI / 4).toNonIndexed(); tip.computeVertexNormals(); add(tip, gold, 0, y0 + 0.455 + tall + 0.12, CENTRE, set);
    const top = y0 + 0.455 + tall + 0.24, ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), gold); ball.position.set(0, top + 0.07, CENTRE); g.add(ball);
    const [cx, cz] = at(0, CENTRE); kit.circs.push({ x: cx, z: cz, r: 0.85 });
    // where the shadow falls, seen from inside this hall's group; every other hour is a twelfth of a turn away from it
    const s = kit.sun.clone().normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, -g.rotation.y), now = Math.atan2(-s.x, -s.z), reach = ((top - F) * Math.hypot(s.x, s.z)) / s.y;
    const dark = nm("inlay", new THREE.MeshStandardMaterial({ color: 0x6d5a78, roughness: 0.5 })), inlaid: THREE.BufferGeometry[] = [], gilt: THREE.BufferGeometry[] = [];
    const inside = (x: number, z: number) => z > Z0 + 0.35 && (z < MID ? Math.abs(x) < 4.3 : Math.hypot(x, z - MID) < 4.3);
    const strip = (to: THREE.BufferGeometry[], a: number, r0: number, r1: number, w0: number, w1 = w0) => {
      let r = r1; while (r > r0 && !inside(Math.sin(a) * r, CENTRE + Math.cos(a) * r)) r -= 0.05; if (r - r0 < 0.2) return;
      const u = [Math.cos(a), -Math.sin(a)], d = [Math.sin(a), Math.cos(a)], p = (q: number, w: number) => [d[0] * q + u[0] * w, 0, CENTRE + d[1] * q + u[1] * w], k = new THREE.BufferGeometry(), A = p(r0, -w0), B = p(r0, w0), C = p(r, w1), D = p(r, -w1);
      k.setAttribute("position", new THREE.Float32BufferAttribute([...A, ...C, ...B, ...A, ...D, ...C], 3)); k.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3)); k.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(12), 2)); to.push(k);
    };
    const hoop = (to: THREE.BufferGeometry[], r: number, w: number) => { for (let i = 0; i < 180; i++) { const a = (i / 180) * 2 * Math.PI, b = ((i + 1) / 180) * 2 * Math.PI, p = (t: number, q: number) => [Math.sin(t) * q, 0, CENTRE + Math.cos(t) * q]; if (!inside(...([0, 2].map((k) => p(a, r + w)[k]) as [number, number])) || !inside(...([0, 2].map((k) => p(b, r + w)[k]) as [number, number]))) continue; const k = new THREE.BufferGeometry(); k.setAttribute("position", new THREE.Float32BufferAttribute([...p(a, r), ...p(a, r + w), ...p(b, r + w), ...p(a, r), ...p(b, r + w), ...p(b, r)], 3)); k.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3)); k.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(12), 2)); to.push(k); } };
    for (let i = 1; i < 24; i++) strip(inlaid, now + (i / 24) * 2 * Math.PI, 1.05, i % 2 ? 2.0 : 6, i % 2 ? 0.012 : 0.02, i % 2 ? 0.012 : 0.034);
    strip(gilt, now, 0.9, reach + 0.1, 0.05, 0.05); hoop(inlaid, 0.95, 0.07); hoop(inlaid, 2.05, 0.05); hoop(inlaid, reach, 0.06); hoop(gilt, 2.13, 0.025);
    for (let i = 0; i < 24; i += 2) { const a = now + (i / 24) * 2 * Math.PI, x = Math.sin(a) * 2.6, z = CENTRE + Math.cos(a) * 2.6; if (inside(x, z) && i) gilt.push(new THREE.CircleGeometry(0.075, 7).rotateX(-Q).rotateY(a).translate(x, 0, z).toNonIndexed()); }
    add(mergeGeometries(inlaid)!, dark, 0, F + 0.004); add(mergeGeometries(gilt.map((k) => { const n = new THREE.BufferGeometry(); for (const w of ["position", "normal", "uv"]) n.setAttribute(w, k.attributes[w]); return n; }))!, gold, 0, F + 0.005);
  }

  /* ---- out through the meadow: broad steps up to a round floor at the cliff, with a low wall to lean on ---- */
  function lookout() {
    const l = side > 0 ? LOOK.e : LOOK.w, end = l.z - LR + 0.25, rise = 0.14, n = Math.ceil((l.y - 0.02) / rise), z0 = FOOT + 0.35, run = (end - z0) / n;
    for (let i = 0; i < n; i++) { const y = ((i + 1) / n) * l.y - 0.012, z = z0 + i * run; add(box(2 * STAIR, 0.1, run + 0.05), marble, 0, y - 0.05, z + run / 2); add(box(2 * STAIR - 0.1, 0.9, run), stone, 0, y - 0.55, z + run / 2 + 0.03); }
    swept([[LR + 0.02, l.y - 2.6], [LR + 0.02, l.y - 0.16], [LR + 0.1, l.y - 0.12], [LR + 0.1, l.y - 0.02], [LR + 0.08, l.y], [0.001, l.y]], -Math.PI, Math.PI, 70, marble, 0, l.z);
    const gap = 0.62, wall: [number, number][] = [[LR, l.y], [LR, l.y + 0.62], [LR + 0.05, l.y + 0.65], [LR + 0.05, l.y + 0.74], [LR + 0.03, l.y + 0.76], [LR - 0.43, l.y + 0.76], [LR - 0.45, l.y + 0.74], [LR - 0.45, l.y + 0.65], [LR - 0.38, l.y + 0.62], [LR - 0.38, l.y]];
    swept(wall, -Math.PI + gap, Math.PI - gap, 44, marble, 0, l.z);
    for (const s of [-1, 1]) { const a = Math.PI - s * gap, x = Math.sin(a) * (LR - 0.19), z = l.z + Math.cos(a) * (LR - 0.19); add(box(0.5, 0.98, 0.5), marble, x, l.y + 0.49, z, a); add(box(0.58, 0.08, 0.58), marble, x, l.y + 1.02, z, a); const ball = add(new THREE.SphereGeometry(0.19, 24, 16), marble, x, l.y + 1.24, z); ball.userData.strip = 14; }
    arcWall(l.z, LR - 0.2, -Math.PI + gap - 0.05, Math.PI - gap + 0.05, 0.36);
    const star: THREE.BufferGeometry[] = []; // seven points in the floor, the longest one pointing out to the clouds
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 2 * Math.PI, r = i ? 1.25 : 1.75, p = (t: number, q: number) => [Math.sin(t) * q, 0, Math.cos(t) * q], k = new THREE.BufferGeometry(); k.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, ...p(a - 0.45, 0.42), ...p(a, r), 0, 0, 0, ...p(a, r), ...p(a + 0.45, 0.42)], 3)); k.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3)); k.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(12), 2)); star.push(k); }
    add(mergeGeometries(star)!, nm("inlay", new THREE.MeshStandardMaterial({ color: 0x6d5a78, roughness: 0.5 })), 0, l.y + 0.004, l.z);
  }
}
