/*
 * The house on the hill as a phone sees it across the gap, from the first island: its outline only, in two meshes, with the measures
 * of house.ts. Without it the empty frame behind the chapel looks out on a bare hill, and there is nothing for the painting to match.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { HOUSE, HOUSE_STEPS, WING } from "./house-map";
import type { Kit } from "./kit";

export function makeFarHouse(kit: Kit) {
  const F = HOUSE_STEPS.n * HOUSE_STEPS.up, H1 = 10.4, R1 = 15.35, N = 28, AH = 6, T = H1 + 0.16 + AH, D = R1 - 1.35, white: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [];
  const add = (to: THREE.BufferGeometry[], g: THREE.BufferGeometry) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (k !== "position" && k !== "normal") o.deleteAttribute(k); if (!o.attributes.normal) o.computeVertexNormals(); to.push(o); };
  const turned = (to: THREE.BufferGeometry[], pts: [number, number][]) => add(to, new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 48));

  turned(white, [[HOUSE_STEPS.from, -1.6], [HOUSE_STEPS.from, 0], [19.9, F], [17.4, F]]); // the steps, as one slope
  turned(white, [[17.4, F], [17.3, F + 0.6], [16.9, F + 0.95], [R1 + 0.62, F + 6], [R1 + 0.14, H1 - 0.6], [R1 + 0.5, H1 - 0.1], [R1 + 0.4, H1 + 0.16], [R1 - 1, H1 + 0.16]]);
  add(white, kit.pierced(R1 - 1, R1, AH, N, 2.25, 4.6, 0.55).outer.translate(0, H1 + 0.16, 0));
  turned(dark, [[R1 - 1.1, H1 + 0.1], [R1 - 1.1, T + 0.1]]); // the shade in the arcade
  turned(white, [[R1 - 0.02, T - 0.3], [R1 + 0.18, T - 0.05], [R1 + 0.48, T + 0.22], [R1 + 0.36, T + 0.52], [D + 0.4, T + 0.7], [D, T + 1.2]]);
  turned(white, [[D, T + 1.05], ...Array.from({ length: 13 }, (_, i): [number, number] => { const a = (i / 12) * (Math.PI / 2); return [Math.max(0.01, Math.cos(a) * D), T + 1.85 + Math.sin(a) * D * 1.02]; })]);
  // the porch and its doors
  add(white, new THREE.BoxGeometry(6.3, 8, 3).translate(0, F + 4, 17.5)); add(dark, new THREE.PlaneGeometry(3.3, 3.95).translate(0, F + 1.98, 19.02)); add(dark, new THREE.CircleGeometry(1.65, 12, 0, Math.PI).translate(0, F + 3.95, 19.02));
  // the low wings
  for (const e of [-1, 1]) {
    const put = (g: THREE.BufferGeometry, u: number, y: number, v: number) => g.translate(e * u, y, v).rotateY(-e * WING.tilt).translate(e * WING.x, 0, WING.z), long = WING.end + 7;
    add(white, put(new THREE.BoxGeometry(long, WING.top, WING.half * 2), WING.end - long / 2, WING.top / 2, 0));
    for (const u of [0.95, 4.35]) add(dark, put(new THREE.PlaneGeometry(1.7, 2.7), u, F + 1.4, WING.half + 0.03));
  }

  const g = new THREE.Group(); g.position.set(HOUSE.x, HOUSE.y, HOUSE.z); g.rotation.y = HOUSE.turn;
  g.add(new THREE.Mesh(mergeGeometries(white)!, new THREE.MeshStandardMaterial({ color: 0xfaf5ec, emissive: 0x1c1a1e, roughness: 1 })), new THREE.Mesh(mergeGeometries(dark)!, new THREE.MeshStandardMaterial({ color: 0x5b4c66, roughness: 1, side: THREE.DoubleSide })));
  return g;
}
