/*
 * The house on the hill, after Ari's painting "Ouranous": a sloping white drum, a band of tall arches, a smooth dome, and a low
 * wing to either side. This is the outside and its doors; the room within comes later, from house-room.ts, when somebody is near.
 */
import * as THREE from "three";
import { GREAT, HOUSE, HOUSE_STEPS, HOUSE_TREES, EYE } from "./house-map";
import type { Kit } from "./kit";

export function makeHouse(to: THREE.Object3D, kit: Kit) {
  const { mats, nm } = kit, g = new THREE.Group(), leaves = new THREE.Group(), plug = new THREE.Group(); g.userData.area = "house";
  for (const o of [g, leaves, plug]) { o.position.set(HOUSE.x, HOUSE.y, HOUSE.z); o.rotation.y = HOUSE.turn; } // from here on, the front is +z
  const dusk = kit.surface(nm("dusk", new THREE.MeshStandardMaterial({ color: 0x9a7f9c, roughness: 0.95 })), "plaster"), door = nm("bronze", new THREE.MeshStandardMaterial({ color: 0x3f5f66, roughness: 0.55, metalness: 0.35 }));
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, turn = 0, into: THREE.Object3D = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = turn; into.add(m); return m; };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const turned = (pts: [number, number][], rows: number, mat: THREE.Material = mats.whitewash, a0 = 0, a1 = Math.PI * 2, into: THREE.Object3D = g) => { const m = put(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), Math.round((128 * (a1 - a0)) / (Math.PI * 2)), a0, a1 - a0), mat, 0, 0, 0, 0, into); m.userData.strip = rows; return m; };

  /* five rings of steps, and a terrace */
  const { n, up, from, run } = HOUSE_STEPS, F = n * up, rings: [number, number][] = [[from + 0.02, -1.6]];
  for (let i = 0; i < n; i++) { const r = from - i * run, y = (i + 1) * up; rings.push([r, y - up], [r, y - 0.03], [r - 0.012, y - 0.009], [r - 0.035, y]); }
  turned([...rings, [15, F]], 110, mats.marble);

  /* the drum: thick at the foot and leaning in, as if it had grown there */
  const R0 = 16.9, R1 = 15.35, H1 = 10.4;
  const lean = (y: number) => R0 + ((R1 + 0.62 - R0) * (y - F - 0.95)) / 5.05, GAP = 0.142; // cut away behind the porch, for the way in
  turned([[R0 + 0.55, F], [R0 + 0.55, F + 0.5], [R0 + 0.42, F + 0.62], [R0 + 0.12, F + 0.78], [R0, F + 0.95], [lean(F + 5.75), F + 5.75]], 120, mats.whitewash, GAP, Math.PI * 2 - GAP);
  turned([[lean(F + 5.75), F + 5.75], [R1 + 0.62, F + 6], [R1 + 0.16, H1 - 0.75], [R1 + 0.12, H1 - 0.6]], 60);
  turned([[R1 + 0.12, H1 - 0.6], [R1 + 0.3, H1 - 0.52], [R1 + 0.36, H1 - 0.36], [R1 + 0.36, H1 - 0.2], [R1 + 0.52, H1 - 0.08], [R1 + 0.52, H1 + 0.06], [R1 + 0.4, H1 + 0.16], [R1 - 0.3, H1 + 0.16]], 30, mats.stone);

  /* the band of arches, with a passage behind it that lies in violet shade */
  const N = 28, AH = 6, arcade = kit.pierced(R1 - 1.0, R1, AH, N, 2.25, 4.6, 0.55);
  put(arcade.outer, mats.whitewash, 0, H1 + 0.16); put(arcade.inner, mats.whitewash, 0, H1 + 0.16);
  // until the room is there, a plain dark wall and floor close the passage
  const shut = new THREE.MeshStandardMaterial({ color: 0x5b4c66, roughness: 1 });
  turned([[R1 - 3.7, H1 + 0.1], [R1 - 3.7, H1 + AH + 0.2]], 0, shut, 0, Math.PI * 2, plug); turned([[R1 - 0.98, H1 + 0.14], [R1 - 3.8, H1 + 0.14]], 0, shut, 0, Math.PI * 2, plug);
  turned([[R1 - 3.8, H1 + AH + 0.1], [R1 - 0.9, H1 + AH + 0.1]], 16, dusk); // its ceiling
  for (let k = 0; k < N; k++) { // a slim moulding round every arch, and its sill
    const a = ((k + 0.5) / N) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), r = Math.sqrt(R1 * R1 - 1.27 * 1.27) - 0.02;
    put(kit.arched(0, 0, 0.1, 2.25, 4.6, 0.16), mats.whitewash, x * r, H1 + 0.71, z * r, a);
    put(box(2.75, 0.14, 0.18), mats.stone, x * (R1 + 0.03), H1 + 0.64, z * (R1 + 0.03), a); // hardly any of it is buried in the wall, or its light would be dark
  }
  const T = H1 + 0.16 + AH;
  turned([[R1 - 0.02, T - 0.3], [R1 + 0.14, T - 0.22], [R1 + 0.18, T - 0.05], [R1 + 0.42, T + 0.1], [R1 + 0.48, T + 0.22], [R1 + 0.48, T + 0.42], [R1 + 0.36, T + 0.52], [R1 - 0.9, T + 0.66], [R1 - 0.95, T + 1.1], [R1 - 1.1, T + 1.18], [R1 - 1.6, T + 1.2]], 60);

  /* the dome */
  const D = R1 - 1.35, dy = T + 1.15, line: [number, number][] = [[D, dy - 0.1], [D, dy + 0.7]];
  for (let i = 1; i <= 40; i++) { const a = (i / 40) * (Math.PI / 2); line.push([Math.max(0.01, Math.cos(a) * D), dy + 0.7 + Math.sin(a) * D * 1.02]); }
  turned(line, 230);
  const crown = dy + 0.7 + D * 1.02;
  turned([[1.7, crown - 0.16], [1.62, crown + 0.1], [1.3, crown + 0.2], [0.62, crown + 0.26], [0.5, crown + 0.5], [0.36, crown + 0.62], [0.01, crown + 0.66]], 18, mats.stone);
  put(new THREE.SphereGeometry(0.34, 28, 18), mats.gold, 0, crown + 0.96);

  /* the wings: long low loggias with a flat roof. `u` runs outward from the drum, and every arch stands clear of it */
  for (const e of [-1, 1]) {
    const TILT = -e * 0.16, w = new THREE.Group(); w.position.set(e * 22.2, 0, -2.6); w.rotation.y = TILT; g.add(w);
    const W = 13, H = 6.3, Dp = 8, base = -4.6, T = 0.5, ARCHES = [-1.95, 1.35, 4.65], back = 1.2; // the passage runs from `back` to the front wall
    put(box(W + 0.5, F - base, Dp + 0.5), mats.stone, 0, (F + base) / 2, 0, 0, w);
    put(kit.wallWith(W, H - F, T, ARCHES.map((u) => [e * u, 1.05, 1.9, 3.5])), mats.whitewash, 0, F, Dp / 2 - T, 0, w);
    put(kit.wallWith(Dp - 2 * T, H - F, T, [[-e * 2.32, 1.05, 1.5, 3.3]]), mats.whitewash, e * (W / 2 - T), F, 0, (e * Math.PI) / 2, w); // an arch at the end of the passage too
    put(kit.wallWith(W, H - F, T, ARCHES.map((u) => [-e * u, 2.5, 0.95, 1.9])), mats.whitewash, 0, F, T - Dp / 2, Math.PI, w);
    put(box(W - 2 * T, H - F, back + Dp / 2 - T - 0.24), dusk, 0, (H + F) / 2, (back - Dp / 2 + T + 0.24) / 2, 0, w); // the rooms: dark behind the little windows, violet along the passage
    put(box(W - 0.2, 0.12, Dp / 2 - back), dusk, 0, H - 0.05, (Dp / 2 + back) / 2 - 0.1, 0, w);
    put(box(W - 0.2, 0.3, Dp / 2 - back), mats.whitewash, 0, F + 0.1, (Dp / 2 + back) / 2 - 0.1, 0, w);
    for (const u of ARCHES) {
      put(kit.arched(0, 0, 0.1, 1.9, 3.5, 0.15), mats.whitewash, e * u, F + 1.05, Dp / 2 - 0.02, 0, w); put(box(2.35, 0.13, 0.4), mats.stone, e * u, F + 0.98, Dp / 2 + 0.04, 0, w);
      put(box(1.25, 0.1, 0.3), mats.stone, e * u, F + 2.45, -Dp / 2 - 0.02, 0, w);
    }
    put(kit.arched(0, 0, 0.1, 1.5, 3.3, 0.15), mats.whitewash, e * (W / 2 - 0.02), F + 1.05, 2.32, (e * Math.PI) / 2, w); put(box(0.4, 0.13, 1.95), mats.stone, e * (W / 2 + 0.04), F + 0.98, 2.32, 0, w);
    put(box(W + 0.55, 0.3, Dp + 0.55), mats.stone, 0, H + 0.15, 0, 0, w);
    for (const s of [-1, 1]) { put(box(W + 0.2, 0.75, 0.32), mats.whitewash, 0, H + 0.67, s * (Dp / 2 - 0.06), 0, w); put(box(0.32, 0.75, Dp - 0.44), mats.whitewash, s * (W / 2 - 0.06), H + 0.67, 0, 0, w); }
    for (const s of [-1, 1]) put(box(W + 0.34, 0.1, 0.46), mats.stone, 0, H + 1.09, s * (Dp / 2 - 0.06), 0, w);
    put(box(0.46, 0.1, Dp - 0.58), mats.stone, e * (W / 2 - 0.06), H + 1.09, 0, 0, w);
    const at = (x: number, z: number) => { const p = new THREE.Vector3(x, 0, z).applyMatrix4(new THREE.Matrix4().makeRotationY(TILT)).add(w.position).applyMatrix4(new THREE.Matrix4().makeRotationY(HOUSE.turn)); return [HOUSE.x + p.x, HOUSE.z + p.z]; };
    for (const z of [-Dp / 2 + 1.4, 0, Dp / 2 - 1.4]) { const [ax, az] = at(-W / 2 + 1.4, z), [bx, bz] = at(W / 2 - 1.4, z); kit.segs.push({ ax, az, bx, bz, r: 1.75 }); }
  }

  /* the great doors, in a deep porch */
  const hinges: THREE.Group[] = [];
  {
    const p = new THREE.Group(); p.position.set(0, F, R0 - 0.85); g.add(p);
    put(kit.arched(6.2, 7.2, 2.46, 3.3, 5.6), mats.whitewash, 0, 0, 0.14, 0, p); // the passage from the room ends where it begins
    put(kit.arched(0, 0, 0.16, 3.3, 5.6, 0.34), mats.stone, 0, 0, 2.6, 0, p);
    put(box(6.7, 0.34, 3.0), mats.stone, 0, 7.36, 1.4, 0, p); put(box(6.3, 0.5, 2.7), mats.whitewash, 0, 7.75, 1.3, 0, p);
    put(box(3.3, 0.1, 2.6), mats.stone, 0, 0.03, 1.4, 0, p);
    // two leaves that turn inwards on their outer edges
    for (const e of [-1, 1]) {
      const hinge = new THREE.Group(); hinge.position.set(e * GREAT.door, F, R0 - 0.85 + 1.45); leaves.add(hinge); hinges.push(hinge);
      const s = new THREE.Shape(), r = GREAT.door; s.moveTo(0, 0); s.lineTo(e * r, 0); s.lineTo(e * r, 5.6 - r); s.absarc(0, 5.6 - r, r, e > 0 ? 0 : Math.PI, Math.PI / 2, e < 0); s.closePath();
      const on = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => put(geo, mat, x - e * r, y, z, 0, hinge);
      on(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 20 }), door, 0, 0.06, 0);
      for (const y of [0.25, 1.62, 3.0]) for (const [w, h, d, z] of [[1.2, 1.12, 0.07, 0.13], [0.86, 0.78, 0.07, 0.18], [1.2, 1.12, 0.07, -0.01]]) on(box(w, h, d), door, e * 0.86, y + 0.6, z);
      for (const z of [0.24, -0.1]) { const ring = on(new THREE.TorusGeometry(0.13, 0.025, 10, 28), mats.gold, e * 0.2, 1.95, z); ring.rotation.x = z > 0 ? 0.12 : -0.12; }
      if (e > 0) on(box(0.05, 5.5, 0.03), mats.gold, 0, 2.8, 0.13);
    }
  }

  /* where nobody can walk: the drum's outer face, the porch, and inside it the walls of the room, the stair and the balcony */
  const at = (a: number, r: number) => { const t = a + HOUSE.turn; return [HOUSE.x + Math.sin(t) * r, HOUSE.z + Math.cos(t) * r] as const; };
  const seg = (p: readonly [number, number], q: readonly [number, number], r: number) => kit.segs.push({ ax: p[0], az: p[1], bx: q[0], bz: q[1], r });
  const ring = (r: number, a0: number, a1: number, thick: number) => { const n = Math.ceil(((a1 - a0) * r) / 2); for (let i = 0; i < n; i++) seg(at(a0 + ((a1 - a0) * i) / n, r), at(a0 + ((a1 - a0) * (i + 1)) / n, r), thick); };
  const flat = (x: number, z: number) => at(Math.atan2(x, z), Math.hypot(x, z)), G = GREAT, turn = Math.PI * 2, step = turn / G.sides;
  ring(R0 - 0.1, 0.2, turn - 0.2, 0.5);
  for (const e of [-1, 1]) seg(flat(e * 2.35, 12.2), flat(e * 2.35, 18.2), 0.62);
  ring(12.03, 0.185, step - 0.085, 0.3); ring(12.03, step + 0.085, turn - 0.185, 0.3); // the room's side of the wall, with the doorway to the stair
  ring(14.55, G.from - 0.02, G.end + 0.02, 0.33); // the outer side of stair and balcony
  seg(at(G.from - 0.03, 12.3), at(G.from - 0.03, 14.4), 0.12); seg(at(G.end + 0.03, 12.3), at(G.end + 0.03, 14.4), 0.12);
  for (const a of [Math.PI / 2, Math.PI, 1.5 * Math.PI]) ring(6.55, a - 0.33, a + 0.33, 0.32); // three seats
  const [p, q] = [flat(-1.8, R0 + 0.72), flat(1.8, R0 + 0.72)], gate = { ax: p[0], az: p[1], bx: q[0], bz: q[1], r: 0.3, shut: true };
  const solid = { x: HOUSE.x, z: HOUSE.z, r: R0 + 0.5 }; kit.circs.push(solid); // while the land is planted, nothing may grow here
  kit.gates.push(gate);
  to.add(kit.shadowed(g), kit.shadowed(leaves), kit.shadowed(plug));

  let open = 0;
  const c = Math.cos(HOUSE.turn).toFixed(4), s = Math.sin(HOUSE.turn).toFixed(4), east = `(vRoom.x - (${HOUSE.x.toFixed(1)}))`, south = `(vRoom.z - (${HOUSE.z.toFixed(1)}))`;
  return {
    /** How the eye settles in those parts of the house that are seen from within: the arches along the balcony, and the porch. As in the room itself. */
    eye: `mix(1.0, ${EYE}, abs(${east} * ${c} - ${south} * ${s}) < 1.67 && ${east} * ${s} + ${south} * ${c} > 0.0 && vRoom.y < ${(HOUSE.y + 7).toFixed(1)} ? smoothstep(18.8, 16.2, length(vec2(${east}, ${south}))) : smoothstep(15.3, 14.5, length(vec2(${east}, ${south}))))`,
    plug,
    /** The small trees in the room. They are planted with the land's, and stay behind closed doors until somebody comes. */
    trees: HOUSE_TREES.map((k) => { const [x, z] = at(k * step, G.wall - 0.66); return new THREE.Matrix4().compose(new THREE.Vector3(x, HOUSE.y + G.floor + 0.62, z), new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, k * 1.9), new THREE.Vector3(1.15, 1.75, 1.15)); }),
    /** Everything outside has been planted: from now on only the walls are in the way, and the trees in the room. */
    planted() { kit.circs.splice(kit.circs.indexOf(solid), 1); for (const k of HOUSE_TREES) { const [x, z] = at(k * step, 11.05); kit.circs.push({ x, z, r: 0.42 }); } },
    /** Turn the leaves: `near` asks for them to be open. Answers whether they moved. */
    swing(near: boolean, dt: number) {
      const to = near ? 1 : 0; if (open === to) return false;
      open = Math.min(1, Math.max(0, open + Math.sign(to - open) * dt / 1.9)); gate.shut = open < 0.55;
      const a = 1.62 * open * open * (3 - 2 * open); hinges.forEach((h, i) => { h.rotation.y = (i ? -1 : 1) * a; }); return true;
    },
  };
}
