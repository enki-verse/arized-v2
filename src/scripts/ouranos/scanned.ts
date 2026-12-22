/*
 * Scanned nature: trees, shrubs, rocks and pots from Poly Haven (CC0), lightened for the web by
 * blender/scan_trees.py and blender/scan_rocks.py. Trees come in three weights and each tree picks
 * its own every frame by distance; trees out of view are not drawn at all.
 */
import * as THREE from "three";
import { asset } from "../../lib/asset";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

export const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** Models are gzipped by tools/pack.mjs, which halves the download; the browser unpacks them here. */
async function unpack(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const raw = await res.arrayBuffer(), head = new Uint8Array(raw, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return raw; // already unpacked on the way
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
/** Load a model's meshes by name. `gently` spreads the work over many frames, for loading while the visitor walks about. */
export async function loadMeshes(name: string, gently = false) {
  const out = new Map<string, THREE.BufferGeometry>();
  const g = await gltf.parseAsync(await unpack(asset(`/models/${name}.glbz`)), "");
  g.scene.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  for (const m of meshes) {
    const work = floatGeometry(m.geometry);
    const geo = gently ? await spread(work) : finish(work);
    if (gently) await nextFrame();
    out.set(m.name, geo.applyMatrix4(m.matrixWorld));
  }
  return out;
}
/* Long jobs are written as generators that pause now and then: run straight through, or a few milliseconds in each frame. */
const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
function finish<T>(job: Generator<void, T>): T { let r = job.next(); while (!r.done) r = job.next(); return r.value; }
async function spread<T>(job: Generator<void, T>): Promise<T> {
  for (;;) {
    await nextFrame();
    const until = performance.now() + 4;
    do { const r = job.next(); if (r.done) return r.value; } while (performance.now() < until);
  }
}
const CHUNK = 2000;
/** Unpack quantised attributes to plain floats, so geometry can be transformed and edited. Colours stay as bytes. */
function* floatGeometry(src: THREE.BufferGeometry): Generator<void, THREE.BufferGeometry> {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(src.attributes)) {
    const at = a as THREE.BufferAttribute, n = at.itemSize;
    if (k.startsWith("color")) {
      const c = new Uint8Array(at.count * 3);
      for (let i = 0; i < at.count; i++) { if (i % CHUNK === 0) yield; c[i * 3] = at.getX(i) * 255; c[i * 3 + 1] = at.getY(i) * 255; c[i * 3 + 2] = at.getZ(i) * 255; }
      g.setAttribute(k, new THREE.BufferAttribute(c, 3, true));
      continue;
    }
    const f = new Float32Array(at.count * n);
    for (let i = 0; i < at.count; i++) { if (i % CHUNK === 0) yield; for (let j = 0; j < n; j++) f[i * n + j] = at.getComponent(i, j); }
    g.setAttribute(k, new THREE.BufferAttribute(f, n));
  }
  g.setIndex(src.index);
  return g;
}

/** Objects drawn only while the shadow map is being redrawn (the sun is fixed, so that is rare). */
export const shadowOnly: THREE.Object3D[] = [];

export type ScanTree = { model: string; ms: THREE.Matrix4[]; leaf: THREE.Material; bark: THREE.Material; twigs?: THREE.Material; radius: number };
/**
 * Plant a scanned tree at each matrix. `hiTo` and `midTo` are the distances where it steps down in weight.
 * The two lighter weights are planted at once. The finest is much the largest file, so it comes when `refine` is called.
 */
export async function plantScanned(scene: THREE.Scene, t: ScanTree, hiTo: number, midTo: number) {
  type Lod = THREE.InstancedMesh[];
  const lods: Lod[] = [[], [], []];
  let fine = false;
  const add = (name: string, geo: THREE.BufferGeometry) => {
    const kind = name.replace(/\d+$/, ""), lod = +name.slice(-1);
    const mat = kind === "leaves" ? t.leaf : kind === "twigs" ? t.twigs ?? t.bark : t.bark;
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
  };
  for (const [name, geo] of await loadMeshes(t.model)) { if (name.startsWith("leaves")) finish(softenNormals(geo)); add(name, geo); }
  const refine = async () => {
    const geos = await loadMeshes(`${t.model}-hi`, true);
    for (const [name, geo] of geos) if (name.startsWith("leaves")) await spread(softenNormals(geo));
    for (const [name, geo] of geos) { await nextFrame(); add(name, geo); }
    fine = true;
  };
  const at = t.ms.map((m) => { const p = new THREE.Vector3().setFromMatrixPosition(m), s = m.getMaxScaleOnAxis(); return { m, s: new THREE.Sphere(p.clone().setY(p.y + t.radius * s * 0.8), t.radius * s), p }; });
  const fr = new THREE.Frustum(), pv = new THREE.Matrix4();
  const update = (cam: THREE.PerspectiveCamera) => {
    cam.updateMatrixWorld();
    fr.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const n = [0, 0, 0];
    for (const a of at) {
      if (!fr.intersectsSphere(a.s)) continue;
      const d = a.p.distanceTo(cam.position), l = d < hiTo && fine ? 0 : d < midTo ? 1 : 2;
      for (const im of lods[l]) im.setMatrixAt(n[l], a.m);
      n[l]++;
    }
    lods.forEach((ims, l) => { for (const im of ims) { im.count = n[l]; im.visible = n[l] > 0; im.instanceMatrix.needsUpdate = true; } });
  };
  return { update, refine };
}
/** Blend each leaf's own facing with the direction out of the crown, so the canopy shades as a body. */
function* softenNormals(g: THREE.BufferGeometry): Generator<void, void> {
  g.computeBoundingBox();
  const c = g.boundingBox!.getCenter(new THREE.Vector3()), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    if (i % CHUNK === 0) yield;
    v.set(p.getX(i) - c.x, (p.getY(i) - c.y) * 0.7 + 0.3, p.getZ(i) - c.z).normalize();
    w.set(n.getX(i), n.getY(i), n.getZ(i));
    if (w.dot(v) < 0) w.negate();
    w.multiplyScalar(0.55).addScaledVector(v, 0.45).normalize();
    n.setXYZ(i, w.x, w.y, w.z);
  }
}
