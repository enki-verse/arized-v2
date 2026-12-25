/*
 * The thick of the grass, only where the visitor stands: a ring of short, close turf that is sown anew as they walk and
 * sinks away towards its rim, where the thinner grass of the whole meadow is enough. It costs next to no memory, however large the land.
 */
import * as THREE from "three";
import { detail } from "./pace";

const CELL = 4;
type Sow = {
  geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial;
  /** How far it reaches, in metres, and how many clumps stand on a square metre. */
  reach: number; perM2: number;
  /** Is there grass at this spot? */
  grows: (x: number, z: number) => boolean;
  /** Set one clump's place and colour. */
  dress: (x: number, z: number, rnd: () => number, m: THREE.Matrix4, c: THREE.Color) => void;
  dice: (seed: number) => () => number;
};

export function sowUnderfoot(scene: THREE.Object3D, o: Sow) {
  const across = 2 * Math.ceil(o.reach / CELL) + 1, most = Math.round(CELL * CELL * o.perM2), foot = { value: new THREE.Vector2() };
  const before = o.mat.onBeforeCompile, key = o.mat.customProgramCacheKey();
  o.mat.onBeforeCompile = (sh, r) => {
    before.call(o.mat, sh, r);
    sh.uniforms.uFoot = foot;
    sh.vertexShader = "uniform vec2 uFoot;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      transformed *= 1.0 - smoothstep(${(o.reach * 0.55).toFixed(1)}, ${o.reach.toFixed(1)}, distance(instanceMatrix[3].xz, uFoot));`);
  };
  o.mat.customProgramCacheKey = () => `${key}|underfoot${o.reach}`;
  const m = new THREE.Matrix4(), c = new THREE.Color();
  const cells = Array.from({ length: across * across }, () => {
    const im = new THREE.InstancedMesh(o.geo, o.mat, most);
    im.setColorAt(0, c); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor!.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.receiveShadow = true; im.visible = false; im.boundingSphere = new THREE.Sphere(); scene.add(im);
    return { im, i: NaN, j: NaN, n: 0 };
  });
  const sow = (cell: (typeof cells)[number], i: number, j: number) => {
    const rnd = o.dice((i * 73856093) ^ (j * 19349663)), { im } = cell; let n = 0, low = Infinity, high = -Infinity;
    for (let k = 0; k < most; k++) {
      const x = (i + rnd()) * CELL, z = (j + rnd()) * CELL;
      if (!o.grows(x, z)) continue;
      o.dress(x, z, rnd, m, c); im.setMatrixAt(n, m); im.setColorAt(n++, c); low = Math.min(low, m.elements[13]); high = Math.max(high, m.elements[13]);
    }
    Object.assign(cell, { i, j, n });
    if (!n) return;
    im.instanceMatrix.needsUpdate = true; im.instanceColor!.needsUpdate = true;
    im.boundingSphere!.set(new THREE.Vector3((i + 0.5) * CELL, (low + high) / 2 + 0.3, (j + 0.5) * CELL), Math.hypot(CELL * 0.75, (high - low) / 2 + 0.6) + 0.4);
  };
  const half = (across - 1) / 2, near = Array.from({ length: across * across }, (_, k) => [(k % across) - half, Math.floor(k / across) - half]).sort((a, b) => Math.hypot(...(a as [number, number])) - Math.hypot(...(b as [number, number])));
  const wrap = (v: number) => ((v % across) + across) % across;
  /** Once a frame. `all` sows everything at once, for a still picture. */
  return (cam: THREE.Vector3, on: boolean, all = false) => {
    foot.value.set(cam.x, cam.z);
    const ci = Math.floor(cam.x / CELL), cj = Math.floor(cam.z / CELL); let left = all ? Infinity : 2;
    for (const [a, b] of near) {
      const i = ci + a, j = cj + b, cell = cells[wrap(j) * across + wrap(i)];
      if (on && left > 0 && (cell.i !== i || cell.j !== j)) { sow(cell, i, j); left--; }
      cell.im.count = Math.ceil(cell.n * detail.grass); cell.im.visible = on && cell.n > 0 && cell.i === i && cell.j === j;
    }
  };
}
