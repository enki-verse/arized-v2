/*
 * Scanned nature: trees, shrubs, rocks and pots from Poly Haven (CC0), lightened for the web by
 * blender/scan_trees.py and blender/scan_rocks.py. Trees come in three weights and each tree picks
 * its own every frame by distance; trees out of view are not drawn at all.
 */
import * as THREE from "three";
import { asset } from "../../lib/asset";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { spent } from "./lean";
import { detail } from "./pace";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

export const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** Models are gzipped by tools/pack.mjs, which halves the download; the browser unpacks them here. */
async function unpack(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const raw = await res.arrayBuffer(), head = new Uint8Array(raw, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return raw; // already unpacked on the way
  const all = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); spent(raw); return all;
}
/** Load a model's meshes by name. `gently` spreads the work over many frames, for loading while the visitor walks about. */
export async function loadMeshes(name: string, gently = false) {
  const out = new Map<string, THREE.BufferGeometry>();
  const file = await unpack(asset(`/models/${name}.glbz`)), g = await gltf.parseAsync(file, "");
  g.scene.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  for (const m of meshes) {
    const work = floatGeometry(m.geometry);
    const geo = gently ? await spread(work) : atOnce(work);
    if (gently) await nextFrame();
    out.set(m.name, geo.applyMatrix4(m.matrixWorld));
  }
  const parts = (q: THREE.BufferGeometry) => [...Object.values(q.attributes), q.index].filter((x) => !!x).map((x) => ((x as THREE.InterleavedBufferAttribute).data ?? x).array.buffer);
  const kept = new Set([...out.values()].flatMap(parts)); spent(...[file, ...meshes.flatMap((m) => parts(m.geometry))].filter((b) => !kept.has(b)));
  return out;
}
/* Long jobs are written as generators that pause now and then: run straight through, or a few milliseconds in each frame. */
export const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
export function atOnce<T>(job: Generator<void, T>): T { let r = job.next(); while (!r.done) r = job.next(); return r.value; }
export async function spread<T>(job: Generator<void, T>): Promise<T> {
  for (let was = performance.now(); ;) {
    await nextFrame();
    const now = performance.now(), until = now + Math.min(24, Math.max(4, (now - was) * 0.2)); was = now; // a slow device gets a longer share of its longer frames, or the work would never end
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

export type ScanTree = { model: string; ms: THREE.Matrix4[]; leaf: THREE.Material; bark: THREE.Material; twigs?: THREE.Material; radius: number; /** At most this many at once in the finest weight, the nearest ones. */ finest?: number };
/**
 * Plant a scanned tree at each matrix. `hiTo` and `midTo` are the distances where it steps down in weight.
 * The two lighter weights are planted at once. The finest is much the largest file, so it comes when `refine` is called.
 * `grow` plants more of the same later on, from the pieces already loaded.
 */
export async function plantScanned(scene: THREE.Scene, t: ScanTree, hiTo: number, midTo: number, lightTo = midTo * 2.4) {
  type Lod = THREE.InstancedMesh[];
  const lods: Lod[] = [[], [], [], []]; // finest, middle, light, and for the far side of the clouds
  let fine = false;
  const add = (name: string, geo: THREE.BufferGeometry, lod = +name.slice(-1)) => {
    const kind = name.replace(/\d+$/, "");
    const mat = kind === "leaves" ? t.leaf : kind === "twigs" ? t.twigs ?? t.bark : t.bark;
    // the baked crown shade, lifted so that deep leaves stay green rather than black
    const c = geo.attributes.color as THREE.BufferAttribute;
    if (c && lod < 3) for (let i = 0; i < c.array.length; i++) c.array[i] = 255 * Math.min(1, 0.38 + 0.95 * (c.array[i] / 255));
    const im = new THREE.InstancedMesh(geo, mat, at.length);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false; im.receiveShadow = true; im.count = 0; im.name = `${t.model} ${name}`;
    scene.add(im);
    lods[lod].push(im);
    if (lod === 1) { casters.push(geo); shade(geo, t.ms); }
    if (lod === 2) add(name, kind === "leaves" ? thinned(geo, 5, 2.1) : geo, 3);
  };
  const casters: THREE.BufferGeometry[] = [];
  const shade = (geo: THREE.BufferGeometry, ms: THREE.Matrix4[]) => {
    const sh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), ms.length);
    ms.forEach((m, i) => sh.setMatrixAt(i, m));
    sh.castShadow = true; sh.frustumCulled = false; sh.visible = false;
    scene.add(sh); shadowOnly.push(sh);
  };
  const place = (m: THREE.Matrix4) => { const p = new THREE.Vector3().setFromMatrixPosition(m), s = m.getMaxScaleOnAxis(); return { m, s: new THREE.Sphere(p.clone().setY(p.y + t.radius * s * 0.8), t.radius * s), p }; };
  const at = t.ms.map(place);
  const grow = (ms: THREE.Matrix4[]) => {
    if (!ms.length) return;
    at.push(...ms.map(place));
    for (const im of lods.flat()) { im.dispose(); im.count = 0; im.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(at.length * 16), 16).setUsage(THREE.DynamicDrawUsage); }
    for (const geo of casters) shade(geo, ms);
  };
  for (const [name, geo] of await loadMeshes(t.model)) { if (name.startsWith("leaves")) atOnce(softenNormals(geo)); add(name, geo); }
  const refine = async () => {
    const geos = await loadMeshes(`${t.model}-hi`, true);
    for (const [name, geo] of geos) if (name.startsWith("leaves")) await spread(softenNormals(geo));
    for (const [name, geo] of geos) { await nextFrame(); add(name, geo); }
    fine = true;
  };
  const fr = new THREE.Frustum(), pv = new THREE.Matrix4();
  /** `all`: also those out of its view, for a picture of everything around it. */
  const update = (cam: THREE.PerspectiveCamera, all = false) => {
    cam.updateMatrixWorld();
    fr.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const n = [0, 0, 0, 0], most = Math.min(t.finest ?? 4, hiTo < 10 ? 1 : 4); // a phone draws one tree at its finest, the nearest
    let hi = hiTo * detail.trees; const mid = midTo * detail.trees, light = lightTo * (0.4 + 0.6 * detail.trees);
    if (fine) { const close = at.filter((a) => a.p.distanceTo(cam.position) < hi && fr.intersectsSphere(a.s)).map((a) => a.p.distanceTo(cam.position)).sort((a, b) => a - b); if (close.length > most) hi = close[most]; }
    for (const a of at) {
      if (!all && !fr.intersectsSphere(a.s)) continue;
      const d = a.p.distanceTo(cam.position), l = d < hi && fine ? 0 : d < mid ? 1 : d < light ? 2 : 3;
      for (const im of lods[l]) im.setMatrixAt(n[l], a.m);
      n[l]++;
    }
    lods.forEach((ims, l) => { for (const im of ims) { im.count = n[l]; im.visible = n[l] > 0; im.instanceMatrix.needsUpdate = true; } });
  };
  return { update, refine, grow };
}
/** One leaf in `every`, grown by `by` about its own middle: from far away the crown looks the same. */
function thinned(g: THREE.BufferGeometry, every: number, by: number) {
  const ix = g.index!.array, pos = g.attributes.position, to = Array.from({ length: pos.count }, (_, i) => i);
  const root = (i: number) => { while (to[i] !== i) i = to[i] = to[to[i]]; return i; };
  for (let i = 0; i < ix.length; i += 3) { const a = root(ix[i]); to[root(ix[i + 1])] = a; to[root(ix[i + 2])] = a; }
  const leaves = new Map<number, number[]>();
  for (let i = 0; i < ix.length; i += 3) { const r = root(ix[i]), l = leaves.get(r); if (l) l.push(ix[i], ix[i + 1], ix[i + 2]); else leaves.set(r, [ix[i], ix[i + 1], ix[i + 2]]); }
  const out = new THREE.BufferGeometry(), index: number[] = [], P = Float32Array.from({ length: pos.count * 3 }, (_, i) => pos.getComponent(Math.floor(i / 3), i % 3)), mid = [0, 0, 0];
  let n = 0;
  for (const l of leaves.values()) {
    if (n++ % every) continue;
    const own = [...new Set(l)]; index.push(...l);
    for (let k = 0; k < 3; k++) { mid[k] = own.reduce((s, i) => s + P[i * 3 + k], 0) / own.length; for (const i of own) P[i * 3 + k] = mid[k] + (P[i * 3 + k] - mid[k]) * by; }
  }
  for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, a);
  out.setAttribute("position", new THREE.BufferAttribute(P, 3)); out.setIndex(index);
  return out;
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
