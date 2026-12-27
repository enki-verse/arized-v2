/*
 * Five ponds stepping down the hill from the house, one for each step of active imagination on the Philosophy page. A spring feeds the
 * first; each spills over a ledge into the next. By every pond stands a stone with the step's name, to be read from the stairs beside it.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FAR_GROUND, groundLit } from "./baked";
import { farGround } from "./far-map";
import { fallSkin, type Mirror, pool, sheet, waterSkin } from "./flow";
import { hillAt, pondEdge, PONDS, WRITINGS } from "./garden-map";
import type { Kit } from "./kit";
import type { Readable } from "./reader";

const at = (i: number, s: number, o = 0) => { const p = PONDS[i]; return new THREE.Vector3(p.x - 0.4226 * s + 0.9063 * o, 0, p.z + 0.9063 * s + 0.4226 * o); }; // s metres further down the hill, o to the side
/** Boulders that hold the ponds and make their ledges: added to the scanned ones that lie about the land. */
export function pondStones(kit: Kit, ms: THREE.Matrix4[], cs: THREE.Color[]) {
  const rnd = kit.dice(121), put = (x: number, y: number, z: number, s: number, flat = 1) => {
    ms.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.5, rnd() * 6.28, (rnd() - 0.5) * 0.5)), new THREE.Vector3(s, s * flat, s))); cs.push(ms.length % 3 === 0 ? new THREE.Color(1.15, 1.1, 1.05).multiplyScalar(0.75 + rnd() * 0.4) : new THREE.Color(1.5, 1.6, 1.7).multiplyScalar(0.8 + rnd() * 0.45)); // the scans differ in colour: brought closer together
  };
  PONDS.forEach((p, i) => {
    for (let k = 0; k < 24; k++) { // round the water, but not where it leaves nor before the writing
      const a = (k / 24) * 6.283 + rnd() * 0.12, c = new THREE.Vector3(p.x + Math.sin(a) * p.r, 0, p.z + Math.cos(a) * p.r), [s, o] = hillAt(c.x, c.z), u = s - p.s, w = o - p.o; if (u > 1.3 && Math.abs(w) < 0.95) continue; if (w > 1.5 && u > 0.2 && u < 2) continue;
      const big = (0.2 + rnd() * 0.24) * (o > 2 ? 0.7 : 1), d = p.r + 0.18 + rnd() * 0.3, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; put(x, p.y - 0.02, z, big, 0.8);
    }
    // the ledge below it: a face of broken rock, in courses
    if (i < 4) { const c = at(i, 3.0); put(c.x, p.y - 0.4, c.z, 0.62, 0.62); } // the sill the water runs over
    if (i < 4) for (let k = 0; k < 46; k++) { const u = rnd() * 2 - 1, v = (k + rnd()) / 46, o = u * 2.85 - 0.15, s = 3.0 + v * 1.15 + rnd() * 0.1, c = at(i, s, o), lip = k < 9; if (Math.abs(o) < 0.7 && v < 0.12) continue; put(c.x, p.y - 0.12 - v * 2.75 + (lip ? 0.06 : 0), c.z, (lip ? 0.42 : 0.5) + rnd() * 0.32, 0.75 + rnd() * 0.3); }
    else for (let k = -2; k <= 2; k++) { const c = at(i, 3.1 + rnd() * 0.3, k * 0.7); put(c.x, p.y - (Math.abs(k) < 1 ? 0.36 : 0.12), c.z, 0.35 + rnd() * 0.15, 0.7); }
  });
  // the spring comes out between two larger ones
  for (const [s, o, y, k] of [[-3.3, -0.75, 0.95, 0.95], [-3.4, 0.85, 0.8, 0.85], [-3.9, 0.05, 1.35, 0.95], [-2.8, -1.5, 0.25, 0.55], [-2.75, 1.6, 0.3, 0.6]]) { const c = at(0, s, o); put(c.x, PONDS[0].y + y - 0.4, c.z, k); }
}

export function makeCascade(to: THREE.Object3D, kit: Kit, mirror: Mirror) {
  const across = new THREE.Vector3(0.9063, 0, 0.4226), falls: THREE.BufferGeometry[] = [], group = new THREE.Group(); to.add(group);
  const pour = (a: THREE.Vector3, b: THREE.Vector3, w: number, steps = 1) => { // over the lip, and down the ledge: tumbling from shelf to shelf of the rock, if it has shelves, and spreading as it goes
    const n = 14 * steps + 4, H = a.y - b.y, S = (x: number) => x * x * (3 - 2 * x), at = (u: number) => { const k = Math.min(steps - 1e-6, u * steps), f = k - Math.floor(k), o0 = k < 1 ? 0.03 : 0.18, drop = (Math.floor(k) + S(Math.min(1, Math.max(0, (f - o0) / (1 - o0))) ** 1.6)) / steps; return new THREE.Vector3().lerpVectors(a, b, 0.06 + 0.94 * u).setY(a.y - 0.02 - H * drop); };
    falls.push(sheet(Array.from({ length: n + 1 }, (_, i) => (i === 0 ? a.clone().setY(a.y - 0.01) : at(i / n))), across, (t) => w * (0.85 + 0.75 * t), (t) => (steps > 1 ? 0.9 - 0.25 * t : 1 - 0.55 * t), 6, 0.1)); };
  const lip = (i: number) => { let s = 1.5; while (s < 4 && pondEdge(i, at(i, s).x, at(i, s).z) < 0) s += 0.02; return s + 0.05; }; // just past the pond's own rim, downhill
  PONDS.forEach((p, i) => {
    const land = i ? at(i, -1.45, PONDS[i - 1].o - p.o) : at(0, -1.5);
    const m = new THREE.Mesh(pool(p.x, p.z, p.y, (x, z) => pondEdge(i, x, z), farGround, p.r), waterSkin(kit, mirror, { drop: [land.x, land.z, 1] })); m.renderOrder = 1; group.add(m); m.name = "pool";
    pour(i ? at(i - 1, lip(i - 1)).setY(PONDS[i - 1].y + 0.01) : at(0, -2.9).setY(p.y + 1.15), land.setY(p.y - 0.03), i ? 0.42 : 0.3, i ? 3 : 1);
  });
  pour(at(4, lip(4)).setY(PONDS[4].y), at(4, 4.6).setY(PONDS[4].y - 1.2), 0.3);
  const fall = new THREE.Mesh(mergeGeometries(falls)!, fallSkin({ pace: 3.2, fine: 1.7, bright: 1.12 })); fall.renderOrder = 3; group.add(fall);

  /* the writing */
  const words = PONDS.map((_, i) => document.querySelector<HTMLTemplateElement>(`#ideas template[data-idea="step${i + 1}"]`)?.content.querySelector("h2")?.textContent ?? ""), S = 512;
  const cut = kit.picture(S, (c, D) => { c.clearRect(0, 0, D, D); c.textAlign = "center"; c.textBaseline = "middle"; const h = D / 5; words.forEach((w, i) => { for (const [dx, dy, ink] of [[0.9, 1.4, "rgba(255,240,210,0.75)"], [0, 0, "rgba(48,34,24,0.92)"]] as const) { c.fillStyle = ink; c.font = `500 ${h * 0.4}px "Playfair Display", Georgia, serif`; c.fillText(w, D / 2 + dx, h * (i + 0.6) + dy); c.font = `400 ${h * 0.22}px "Playfair Display", Georgia, serif`; c.fillText(["I", "II", "III", "IV", "V"][i], D / 2 + dx, h * (i + 0.2) + dy); } }); }); cut.anisotropy = 4;
  const rock = groundLit(kit.surface(new THREE.MeshStandardMaterial({ color: 0xc8b594, roughness: 0.95 }), "marble"), FAR_GROUND), ink = groundLit(new THREE.MeshStandardMaterial({ map: cut, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), FAR_GROUND), rnd = kit.dice(122), blocks: THREE.BufferGeometry[] = [], faces: THREE.BufferGeometry[] = [];
  const readables: Readable[] = WRITINGS.map((w, i) => {
    const y = farGround(w.x, w.z), g = new THREE.BoxGeometry(0.86, 0.72, 0.2, 8, 7, 2), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const u = p.getX(k) / 0.43, v = p.getY(k) / 0.36, top = 1 - 0.13 * u * u * (v > 0 ? v : 0) + 0.03 * Math.sin(u * 4 + i * 2); p.setY(k, p.getY(k) * (v > 0 ? top : 1)); p.setX(k, p.getX(k) * (1 + 0.04 * Math.sin(v * 5 + i))); if (p.getZ(k) < 0.09) p.setZ(k, p.getZ(k) + 0.03 * Math.sin(u * 7 + v * 5 + i)); }
    g.computeVertexNormals(); const m = new THREE.Matrix4().makeRotationY(w.turn + (rnd() - 0.5) * 0.12).multiply(new THREE.Matrix4().makeRotationX(-0.26)).setPosition(w.x, y + 0.27, w.z); blocks.push(g.applyMatrix4(m));
    const f = new THREE.PlaneGeometry(0.76, 0.152 * 2).translate(0, 0.02, 0.103), uv = f.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / 5); faces.push(f.applyMatrix4(m));
    kit.circs.push({ x: w.x, z: w.z, r: 0.42 });
    return { kind: "stone", idea: `step${i + 1}`, x: w.x, z: w.z, y: y + 0.4, near: 2.9 };
  });
  group.add(kit.shadowed(new THREE.Mesh(mergeGeometries(blocks)!, rock)), new THREE.Mesh(mergeGeometries(faces)!, ink));
  for (const p of PONDS) kit.circs.push({ x: p.x, z: p.z, r: p.r + 0.15 });
  return {
    readables,
    /** Where the water lands, and which note it has: each a step higher than the one above it. */
    notes: PONDS.map((p, i) => { const l = i ? at(i, -1.4) : at(0, -1.5); return { x: l.x, z: l.z, hz: [293.66, 329.63, 392, 440, 523.25][i] }; }),
    /** What its water mirrors is seen from here. */
    eye: new THREE.Vector3(PONDS[2].x, PONDS[2].y + 1.2, PONDS[2].z),
    update(cam: THREE.Vector3) { group.visible = Math.hypot(cam.x - PONDS[2].x, cam.z - PONDS[2].z) < 170; },
  };
}
