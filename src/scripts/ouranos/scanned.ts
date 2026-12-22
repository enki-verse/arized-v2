/*
 * Scanned nature: trees, shrubs, rocks and pots from Poly Haven (CC0), lightened for the web by
 * blender/scan_trees.py and blender/scan_rocks.py. Trees come in three weights and each tree picks
 * its own every frame by distance; trees out of view are not drawn at all.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

export const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export async function loadMeshes(url: string) {
  const out = new Map<string, THREE.BufferGeometry>();
  const g = await gltf.loadAsync(url);
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    out.set(m.name, floatGeometry(m.geometry).applyMatrix4(m.matrixWorld));
  });
  return out;
}
/** Unpack quantised attributes to plain floats, so geometry can be transformed and edited. Colours stay as bytes. */
function floatGeometry(src: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(src.attributes)) {
    const at = a as THREE.BufferAttribute, n = at.itemSize;
    if (k.startsWith("color")) {
      const c = new Uint8Array(at.count * 3);
      for (let i = 0; i < at.count; i++) { c[i * 3] = at.getX(i) * 255; c[i * 3 + 1] = at.getY(i) * 255; c[i * 3 + 2] = at.getZ(i) * 255; }
      g.setAttribute(k, new THREE.BufferAttribute(c, 3, true));
      continue;
    }
    const f = new Float32Array(at.count * n);
    for (let i = 0; i < at.count; i++) for (let j = 0; j < n; j++) f[i * n + j] = at.getComponent(i, j);
    g.setAttribute(k, new THREE.BufferAttribute(f, n));
  }
  g.setIndex(src.index);
  return g;
}

/** Objects drawn only while the shadow map is being redrawn (the sun is fixed, so that is rare). */
export const shadowOnly: THREE.Object3D[] = [];

export type ScanTree = { model: string; ms: THREE.Matrix4[]; leaf: THREE.Material; bark: THREE.Material; twigs?: THREE.Material; radius: number };
/** Plant a scanned tree at each matrix. `hiTo` and `midTo` are the distances where it steps down in weight. */
export async function plantScanned(scene: THREE.Scene, t: ScanTree, hiTo: number, midTo: number) {
  const [lo, hi] = await Promise.all([loadMeshes(`/models/${t.model}.glb`), hiTo > 0 ? loadMeshes(`/models/${t.model}-hi.glb`) : null]);
  const geos = new Map([...lo, ...(hi ?? [])]);
  type Lod = THREE.InstancedMesh[];
  const lods: Lod[] = [[], [], []];
  for (const [name, geo] of geos) {
    const kind = name.replace(/\d+$/, ""), lod = +name.slice(-1);
    const mat = kind === "leaves" ? t.leaf : kind === "twigs" ? t.twigs ?? t.bark : t.bark;
    if (kind === "leaves") softenNormals(geo);
    // the baked crown shade, lifted so that deep leaves stay green rather than black
    const c = geo.attributes.color as THREE.BufferAttribute;
    if (c) for (let i = 0; i < c.array.length; i++) c.array[i] = 255 * Math.min(1, 0.38 + 0.95 * (c.array[i] / 255));
    const im = new THREE.InstancedMesh(geo, mat, t.ms.length);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false; im.receiveShadow = true; im.count = 0;
    scene.add(im);
    lods[lod].push(im);
    if (lod === 1) {
      const sh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), t.ms.length);
      t.ms.forEach((m, i) => sh.setMatrixAt(i, m));
      sh.castShadow = true; sh.frustumCulled = false;
      scene.add(sh); shadowOnly.push(sh);
    }
  }
  const at = t.ms.map((m) => { const p = new THREE.Vector3().setFromMatrixPosition(m), s = m.getMaxScaleOnAxis(); return { m, s: new THREE.Sphere(p.clone().setY(p.y + t.radius * s * 0.8), t.radius * s), p }; });
  const fr = new THREE.Frustum(), pv = new THREE.Matrix4();
  return (cam: THREE.PerspectiveCamera) => {
    cam.updateMatrixWorld();
    fr.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const n = [0, 0, 0];
    for (const a of at) {
      if (!fr.intersectsSphere(a.s)) continue;
      const d = a.p.distanceTo(cam.position), l = d < hiTo ? 0 : d < midTo ? 1 : 2;
      for (const im of lods[l]) im.setMatrixAt(n[l], a.m);
      n[l]++;
    }
    lods.forEach((ims, l) => { for (const im of ims) { im.count = n[l]; im.visible = n[l] > 0; im.instanceMatrix.needsUpdate = true; } });
  };
}
/** Blend each leaf's own facing with the direction out of the crown, so the canopy shades as a body. */
function softenNormals(g: THREE.BufferGeometry) {
  g.computeBoundingBox();
  const c = g.boundingBox!.getCenter(new THREE.Vector3()), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) - c.x, (p.getY(i) - c.y) * 0.7 + 0.3, p.getZ(i) - c.z).normalize();
    w.set(n.getX(i), n.getY(i), n.getZ(i));
    if (w.dot(v) < 0) w.negate();
    w.multiplyScalar(0.55).addScaledVector(v, 0.45).normalize();
    n.setXYZ(i, w.x, w.y, w.z);
  }
}
