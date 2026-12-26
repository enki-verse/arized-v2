/*
 * The islands drift, a very little, and these hold them together: great iron chains from cliff to cliff, bolted deep into the rock.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BRIDGES } from "./bridges";
import { farGround, land, MID } from "./far-map";
import type { Kit } from "./kit";
import { cliff } from "./land";

/** Beside which bridge, how far to its side, and how far below the turf at either end. */
const CHAINS: [bridge: number, side: number, downA: number, downB: number][] = [[0, 13, 4.5, 3.6], [0, -12, 3.8, 5], [1, 10, 3.6, 3.2], [1, -10, 4.4, 4.2], [2, 12, 3.2, 3], [2, -13, 4, 3.6]];
const R = 0.44, LONG = 1.05, BAR = 0.165, PITCH = LONG + 2 * R - 2 * BAR; // one link: its bends, its straight sides, its thickness, and what it adds to the chain

function linkShape(fancy: boolean) {
  class Loop extends (THREE.Curve as unknown as new () => THREE.Curve<THREE.Vector3>) {
    getPoint(t: number, o = new THREE.Vector3()) {
      const arc = Math.PI * R, all = 2 * (LONG + arc); let d = (t % 1) * all; const h = LONG / 2;
      if (d < LONG) return o.set(d - h, R, 0); d -= LONG;
      if (d < arc) return o.set(h + Math.sin(d / R) * R, Math.cos(d / R) * R, 0); d -= arc;
      if (d < LONG) return o.set(h - d, -R, 0); d -= LONG;
      return o.set(-h - Math.sin(d / R) * R, -Math.cos(d / R) * R, 0);
    }
  }
  const loop = new THREE.TubeGeometry(new Loop(), fancy ? 32 : 18, BAR, fancy ? 9 : 6, true), stud = new THREE.CylinderGeometry(BAR * 0.62, BAR * 0.62, 2 * R, fancy ? 8 : 5, 1, true); // a bar across the middle keeps heavy links from closing up
  { const p = stud.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) > 0.2) { p.setX(i, p.getX(i) * 1.6); p.setZ(i, p.getZ(i) * 1.3); } }
  return mergeGeometries([loop.toNonIndexed(), stud.toNonIndexed()])!;
}

export function makeChains(kit: Kit) {
  const g = new THREE.Group(), rnd = kit.dice(62);
  const rust = kit.picture(256, (c, D) => {
    c.fillStyle = "#5d5048"; c.fillRect(0, 0, D, D);
    for (let i = 0; i < 700; i++) { const v = rnd(), x = rnd() * D, y = rnd() * D, r = 2 + rnd() * 16; c.fillStyle = v < 0.45 ? `rgba(128,70,38,${0.05 + rnd() * 0.16})` : v < 0.75 ? `rgba(46,42,44,${0.08 + rnd() * 0.2})` : `rgba(150,140,130,${0.03 + rnd() * 0.08})`; c.beginPath(); c.ellipse(x, y, r, r * (0.4 + rnd() * 0.6), rnd() * 3, 0, 7); c.fill(); }
  });
  rust.wrapS = rust.wrapT = THREE.RepeatWrapping; rust.repeat.set(4, 1);
  const iron = new THREE.MeshStandardMaterial({ map: rust, roughness: 0.62, metalness: 0.35, envMapIntensity: 0.8 }), link = linkShape(kit.fancy);
  const plate = mergeGeometries([
    new THREE.CylinderGeometry(1.15, 1.25, 0.16, 8).rotateX(Math.PI / 2).translate(0, 0, 0.42), new THREE.CylinderGeometry(0.95, 1.2, 2.4, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.8), // it stands on a stub let into the rock
    new THREE.CylinderGeometry(0.42, 0.55, 0.3, 16).rotateX(Math.PI / 2).translate(0, 0, 0.6), new THREE.TorusGeometry(0.52, 0.19, 10, 24).rotateY(Math.PI / 2).translate(0, 0, 1.05),
    ...Array.from({ length: 8 }, (_, i) => new THREE.CylinderGeometry(0.11, 0.13, 0.16, 6).rotateX(Math.PI / 2).translate(Math.sin((i + 0.5) * 0.7854) * 0.88, Math.cos((i + 0.5) * 0.7854) * 0.88, 0.56)),
  ].map((o) => o.toNonIndexed()))!;
  const plates: THREE.Matrix4[] = [], one = new THREE.Vector3(1, 1, 1), z = new THREE.Vector3(0, 0, 1), m = new THREE.Matrix4(), home = kit.homeGround;
  for (const [k, side, da, db] of CHAINS) {
    const b = BRIDGES[k], place = (p: [number, number], far: boolean, down: number) => {
      const x = p[0] - b.dz * side, y = p[1] + b.dx * side, c = far ? land.cliff((u, v) => farGround(u + MID.x, v + MID.z), x - MID.x, y - MID.z, down) : cliff(home, x, y, down);
      if (far) { c.at.x += MID.x; c.at.z += MID.z; }
      return c;
    };
    const A = place(b.a, false, da), B = place(b.b, true, db);
    // the plates face each other as far as the rock allows
    for (const [p, to] of [[A, B], [B, A]]) { p.out.multiplyScalar(0.8).add(to.at.clone().sub(p.at).normalize().multiplyScalar(0.9)).normalize(); plates.push(new THREE.Matrix4().compose(p.at, new THREE.Quaternion().setFromUnitVectors(z, p.out), one)); }
    const P = A.at.clone().addScaledVector(A.out, 1.45), Q = B.at.clone().addScaledVector(B.out, 1.45), span = P.distanceTo(Q), sag = span * 0.13;
    const hang = (t: number) => P.clone().lerp(Q, t).setY(P.y + (Q.y - P.y) * t - sag * 4 * t * (1 - t)), N = 400, len = [0];
    for (let i = 1; i <= N; i++) len.push(len[i - 1] + hang(i / N).distanceTo(hang((i - 1) / N)));
    const n = Math.round(len[N] / PITCH), im = new THREE.InstancedMesh(link, iron, n), Y = new THREE.Vector3(), Z = new THREE.Vector3();
    for (let i = 0, j = 0; i < n; i++) {
      const want = ((i + 0.5) / n) * len[N]; while (len[j + 1] < want) j++;
      const t = (j + (want - len[j]) / (len[j + 1] - len[j])) / N, X = hang(Math.min(1, t + 0.004)).sub(hang(Math.max(0, t - 0.004))).normalize();
      // every other link stands across the last, and none hangs quite true
      const roll = (i % 2 ? Math.PI / 2 : 0) + 0.55 + (rnd() - 0.5) * 0.16; Z.set(-X.z, 0, X.x).normalize(); Y.crossVectors(Z, X);
      const y = Y.clone().multiplyScalar(Math.cos(roll)).addScaledVector(Z, Math.sin(roll)), w = new THREE.Vector3().crossVectors(X, y);
      im.setMatrixAt(i, m.makeBasis(X, y, w).setPosition(hang(t))); im.setColorAt(i, new THREE.Color().setScalar(0.8 + rnd() * 0.45));
    }
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.name = "chain"; g.add(im);
  }
  const im = new THREE.InstancedMesh(plate, iron, plates.length); plates.forEach((p, i) => im.setMatrixAt(i, p)); im.castShadow = im.receiveShadow = true; g.add(im);
  return g;
}
