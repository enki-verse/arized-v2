/*
 * Things that lie about by the hundred are drawn square by square, so that only those in view and close enough to make out cost
 * anything; and columns seen from afar are drawn without their flutes and scrolls.
 */
import * as THREE from "three";
import { detail } from "./pace";

type Square = { o: THREE.Object3D; x: number; z: number; half: number; from: number; to: number; share: "plants" | "trees" };
const squares: Square[] = [];
/** Phones see less far than computers. */
const SEE = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches ? 0.62 : 1;

/** The same buffers under a new name, so that instances can be told apart without a second copy of the shape. */
export function sameShape(g: THREE.BufferGeometry) {
  const n = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) n.setAttribute(k, a); n.setIndex(g.index); return n;
}
/** Sort places on the ground into squares: the numbers of those in each. */
export function sortPlaces(at: THREE.Matrix4[], cell: number) {
  const by = new Map<string, number[]>();
  at.forEach((m, i) => { const k = `${Math.floor(m.elements[12] / cell)},${Math.floor(m.elements[14] / cell)}`; by.set(k, [...(by.get(k) ?? []), i]); });
  return [...by.values()];
}
/** Show this only between two distances from the visitor, in metres. */
export function between(o: THREE.InstancedMesh, from: number, to: number, share: Square["share"] = "plants") {
  o.computeBoundingSphere(); const s = o.boundingSphere!;
  squares.push({ o, x: s.center.x, z: s.center.z, half: s.radius, from: from * SEE, to: to * SEE, share });
}
/** Break up one large set of instances. `to`: how far off each can still be made out, by its size. */
export function inSquares(all: THREE.InstancedMesh, cell: number, to: (scale: number) => number) {
  const g = new THREE.Group(), ms = Array.from({ length: all.count }, (_, i) => { const m = new THREE.Matrix4(); all.getMatrixAt(i, m); return m; }), c = new THREE.Color();
  for (const big of [false, true]) {
    const mine = ms.map((_, i) => i).filter((i) => Number.isFinite(to(ms[i].getMaxScaleOnAxis())) !== big);
    for (const list of sortPlaces(mine.map((i) => ms[i]), cell)) {
      const im = new THREE.InstancedMesh(all.geometry, all.material, list.length); let far = 0;
      list.forEach((j, k) => { const i = mine[j]; im.setMatrixAt(k, ms[i]); if (all.instanceColor) { all.getColorAt(i, c); im.setColorAt(k, c); } far = Math.max(far, to(ms[i].getMaxScaleOnAxis())); });
      im.castShadow = all.castShadow; im.receiveShadow = all.receiveShadow; im.name = all.name; g.add(im);
      if (big) im.computeBoundingSphere(); else between(im, 0, far);
    }
  }
  return g;
}
/** `all`: show everything for one picture, as when the sun's shadows are drawn. */
export function showSquares(eye: THREE.Vector3, all = false) {
  for (const s of squares) { const d = Math.max(0, Math.hypot(s.x - eye.x, s.z - eye.z) - s.half); s.o.visible = all ? s.from === 0 : d >= s.from * detail[s.share] && d < s.to * detail[s.share]; }
}
