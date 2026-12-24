/*
 * The house on the hill, after Ari's painting "Ouranous": a sloping white drum, a band of tall arches, a smooth dome, and a low
 * wing to either side. Only the outside so far; its doors are shut.
 */
import * as THREE from "three";
import { HOUSE, HOUSE_STEPS } from "./far-map";
import type { Kit } from "./kit";

export function makeHouse(to: THREE.Object3D, kit: Kit) {
  const { mats, nm } = kit, g = new THREE.Group(); g.userData.area = "house";
  g.position.set(HOUSE.x, HOUSE.y, HOUSE.z); g.rotation.y = HOUSE.turn; // from here on, the front is +z
  const dusk = kit.surface(nm("dusk", new THREE.MeshStandardMaterial({ color: 0x9a7f9c, roughness: 0.95 })), "plaster"), door = nm("bronze", new THREE.MeshStandardMaterial({ color: 0x3f5f66, roughness: 0.55, metalness: 0.35 }));
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, turn = 0, into: THREE.Object3D = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = turn; into.add(m); return m; };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const turned = (pts: [number, number][], rows: number, mat: THREE.Material = mats.whitewash) => { const m = put(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 128), mat); m.userData.strip = rows; return m; };

  /* five rings of steps, and a terrace */
  const { n, up, from, run } = HOUSE_STEPS, F = n * up, rings: [number, number][] = [[from + 0.02, -1.6]];
  for (let i = 0; i < n; i++) { const r = from - i * run, y = (i + 1) * up; rings.push([r, y - up], [r, y - 0.03], [r - 0.012, y - 0.009], [r - 0.035, y]); }
  turned([...rings, [15, F]], 110, mats.marble);

  /* the drum: thick at the foot and leaning in, as if it had grown there */
  const R0 = 16.9, R1 = 15.35, H1 = 10.4;
  turned([[R0 + 0.55, F], [R0 + 0.55, F + 0.5], [R0 + 0.42, F + 0.62], [R0 + 0.12, F + 0.78], [R0, F + 0.95], [R1 + 0.62, F + 6], [R1 + 0.16, H1 - 0.75], [R1 + 0.12, H1 - 0.6]], 150);
  turned([[R1 + 0.12, H1 - 0.6], [R1 + 0.3, H1 - 0.52], [R1 + 0.36, H1 - 0.36], [R1 + 0.36, H1 - 0.2], [R1 + 0.52, H1 - 0.08], [R1 + 0.52, H1 + 0.06], [R1 + 0.4, H1 + 0.16], [R1 - 3.8, H1 + 0.16]], 44, mats.stone);

  /* the band of arches, with a passage behind it that lies in violet shade */
  const N = 28, AH = 6, arcade = kit.pierced(R1 - 1.0, R1, AH, N, 2.25, 4.6, 0.55);
  put(arcade.outer, mats.whitewash, 0, H1 + 0.16); put(arcade.inner, mats.whitewash, 0, H1 + 0.16);
  turned([[R1 - 3.7, H1 + 0.1], [R1 - 3.7, H1 + AH + 0.2]], 60, dusk);
  turned([[R1 - 3.8, H1 + AH + 0.1], [R1 - 0.9, H1 + AH + 0.1]], 16, dusk); // its ceiling
  for (let k = 0; k < N; k++) { // a slim moulding round every arch, and its sill
    const a = ((k + 0.5) / N) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), r = Math.sqrt(R1 * R1 - 1.27 * 1.27) - 0.02;
    put(kit.arched(0, 0, 0.1, 2.25, 4.6, 0.16), mats.whitewash, x * r, H1 + 0.71, z * r, a);
    put(box(2.75, 0.14, 0.5), mats.stone, x * (R1 - 0.14), H1 + 0.64, z * (R1 - 0.14), a);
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
  {
    const p = new THREE.Group(); p.position.set(0, F, R0 - 0.85); g.add(p);
    put(kit.arched(6.2, 7.2, 2.6, 3.3, 5.6), mats.whitewash, 0, 0, 0, 0, p);
    put(kit.arched(0, 0, 0.16, 3.3, 5.6, 0.34), mats.stone, 0, 0, 2.6, 0, p);
    put(box(6.7, 0.34, 3.0), mats.stone, 0, 7.36, 1.4, 0, p); put(box(6.3, 0.5, 2.7), mats.whitewash, 0, 7.75, 1.3, 0, p);
    put(box(3.3, 0.1, 2.6), mats.stone, 0, 0.03, 1.4, 0, p);
    for (const e of [-1, 1]) {
      const s = new THREE.Shape(), r = 1.65; s.moveTo(0, 0); s.lineTo(e * r, 0); s.lineTo(e * r, 5.6 - r); s.absarc(0, 5.6 - r, r, e > 0 ? 0 : Math.PI, Math.PI / 2, e < 0); s.closePath();
      put(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 20 }), door, 0, 0.06, 1.45, 0, p);
      for (const y of [0.25, 1.62, 3.0]) { put(box(1.2, 1.12, 0.07), door, e * 0.86, y + 0.6, 1.58, 0, p); put(box(0.86, 0.78, 0.07), door, e * 0.86, y + 0.6, 1.63, 0, p); }
      const ring = put(new THREE.TorusGeometry(0.13, 0.025, 10, 28), mats.gold, e * 0.2, 1.95, 1.69, 0, p); ring.rotation.x = 0.12;
    }
    put(box(0.05, 5.5, 0.03), mats.gold, 0, 2.8, 1.58, 0, p);
    const d = R0 + 1.7, sx = Math.sin(HOUSE.turn), cz = Math.cos(HOUSE.turn);
    kit.segs.push({ ax: HOUSE.x + sx * d - cz * 2.6, az: HOUSE.z + cz * d + sx * 2.6, bx: HOUSE.x + sx * d + cz * 2.6, bz: HOUSE.z + cz * d - sx * 2.6, r: 0.35 });
  }
  kit.circs.push({ x: HOUSE.x, z: HOUSE.z, r: R0 + 0.5 });
  to.add(kit.shadowed(g));
}
