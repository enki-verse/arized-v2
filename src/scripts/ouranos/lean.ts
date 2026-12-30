/*
 * Keeping the gallery small in a phone's memory. A phone closes a page that holds too much, and then loads it again from the start.
 */
import * as THREE from "three";

/** The sun's shadow map without the colour picture that three.js would keep beside it, and with depths of two bytes instead of four. */
export function lightShadow(sun: THREE.DirectionalLight, wide: number, tall: number) {
  const map = new THREE.WebGLRenderTarget(wide, tall, { format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false }), depth = new THREE.DepthTexture(wide, tall, THREE.UnsignedShortType);
  map.texture.name = "sun.shadowMap"; depth.name = "sun.shadowMapDepth"; depth.format = THREE.DepthFormat;
  depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
  map.depthTexture = depth; sun.shadow.map = map; sun.shadow.camera.updateProjectionMatrix();
}

/* ---------- shapes ---------- */
const uploaded = new WeakSet<object>(), waiting = new WeakSet<object>();
/** From now on, note which shapes the graphics chip has its own copy of. */
export function watchUploads() {
  for (const kind of [THREE.BufferAttribute, THREE.InterleavedBuffer]) (kind.prototype as { onUploadCallback: () => void }).onUploadCallback = function (this: object) { uploaded.add(this); };
}
let back = 0;
/** Bytes given back since this was last asked. */
export const givenBack = () => { const n = back; back = 0; return n; };
/** A working copy that nobody reads any more: give its memory back now, not when the browser next sweeps up. */
export function spent(...all: (ArrayBufferLike | ArrayBufferView)[]) {
  for (const x of all) { const b = (ArrayBuffer.isView(x) ? x.buffer : x) as ArrayBuffer & { transfer?: (n: number) => ArrayBuffer }; back += b.byteLength; try { b.transfer?.(0); } catch { /* then it goes with the next sweep */ } }
}
const slimmed = new WeakSet<object>(), swapped = new WeakMap<object, THREE.BufferAttribute>(), readers = new WeakMap<object, Set<object>>();
/** Give a shape's numbers back to the system now, not when the browser next sweeps up; only once no other shape reads them. */
function giveBack(a: object, numbers: THREE.TypedArray, alone = false) {
  const b = numbers.buffer, all = readers.get(b); all?.delete(a);
  if ((all ? !all.size : alone) && numbers.byteLength === b.byteLength) queueMicrotask(() => spent(b));
}
/**
 * Shapes in fewer bytes, before they are drawn for the first time: the way a surface faces in four bytes instead of twelve, places in a
 * light map in four instead of eight, and corners counted in two bytes where that is enough. Nobody can see the difference.
 */
export function slim(scene: THREE.Object3D) {
  const still = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined | null): a is THREE.BufferAttribute => !!a && (a as THREE.BufferAttribute).isBufferAttribute && !(a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute && !uploaded.has(a) && (a as THREE.BufferAttribute).usage === THREE.StaticDrawUsage; // one that was turned or moved while it was being built counts too: only `usage` says that a shape will change
  /** Put the small one in place of the large one, which goes back to the system at once; shapes that share a large one share the small one too. */
  const swap = (big: THREE.BufferAttribute, small: THREE.BufferAttribute) => { swapped.set(big, small); giveBack(big, big.array as THREE.TypedArray, true); return small; };
  scene.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (!g || slimmed.has(g)) return; slimmed.add(g);
    for (const name of ["normal", "uv1"]) { const now = g.attributes[name] && swapped.get(g.attributes[name]); if (now) g.setAttribute(name, now); }
    if (g.index && swapped.has(g.index)) g.setIndex(swapped.get(g.index)!);
    const { normal, uv1 } = g.attributes, index = g.index;
    if (still(normal) && normal.array instanceof Float32Array && normal.itemSize === 3) {
      const f = normal.array, b = new Int8Array(normal.count * 4); for (let i = 0, j = 0; i < f.length; i += 3, j += 4) { b[j] = Math.round(f[i] * 127); b[j + 1] = Math.round(f[i + 1] * 127); b[j + 2] = Math.round(f[i + 2] * 127); }
      g.setAttribute("normal", swap(normal, new THREE.BufferAttribute(b, 4, true)));
    }
    if (still(uv1) && uv1.array instanceof Float32Array && uv1.array.every((v) => v >= 0 && v <= 1)) g.setAttribute("uv1", swap(uv1, new THREE.BufferAttribute(Uint16Array.from(uv1.array, (v) => Math.round(v * 65535)), 2, true)));
    if (still(index) && index.array instanceof Uint32Array && g.attributes.position?.count < 65536) g.setIndex(swap(index, new THREE.BufferAttribute(new Uint16Array(index.array), 1)));
  });
}
/** Let go of our copy of all that is planted by the hundred. Of single pieces the bare shape is kept, since taps are tested against it, unless they are too airy to hide a painting. */
export function letGo(scene: THREE.Scene) {
  const kept = new Set<object>(), parts = (g: THREE.BufferGeometry) => [...Object.values(g.attributes), g.index].filter((a) => !!a).map((a) => (a as THREE.InterleavedBufferAttribute).data ?? a) as unknown as THREE.BufferAttribute[], many: THREE.InstancedMesh[] = [], single: THREE.BufferGeometry[] = [];
  scene.traverse((o) => { const m = o as THREE.InstancedMesh; if (!m.isMesh) return; if (m.isInstancedMesh) many.push(m); else { single.push(m.geometry); if (!m.userData.work && (!m.receiveShadow || m.userData.airy)) { m.raycast = () => {}; return; } const { position, uv } = m.geometry.attributes; for (const a of [position, m.userData.work ? uv : null, m.geometry.index]) if (a) kept.add((a as THREE.InterleavedBufferAttribute).data ?? a); } });
  let bytes = 0;
  const drop = (a: THREE.BufferAttribute) => { const was = a.array as THREE.TypedArray; bytes += was.byteLength; a.array = new (was.constructor as Uint8ArrayConstructor)(0); giveBack(a, was); Object.defineProperty(a, "needsUpdate", { set() { console.warn("Ouranos: a shape that was given up is asked to change; mark it as dynamic"); } }); };
  const offer = (a: THREE.BufferAttribute | null) => {
    if (!a || kept.has(a) || a.usage !== THREE.StaticDrawUsage || a.array.byteLength < 4096) return;
    kept.add(a); if (uploaded.has(a)) drop(a); else if (!waiting.has(a)) { waiting.add(a); a.onUpload(() => drop(a)); }
  };
  const reads = (a: THREE.BufferAttribute | null) => { const b = a?.array.buffer; if (!b) return; if (!readers.has(b)) readers.set(b, new Set()); readers.get(b)!.add(a); };
  scene.traverse((o) => { const m = o as THREE.InstancedMesh; if (m.geometry) parts(m.geometry).forEach(reads); if (m.isInstancedMesh) { reads(m.instanceMatrix); reads(m.instanceColor); } });
  for (const g of single) { if (!g.boundingSphere) g.computeBoundingSphere(); parts(g).forEach(offer); }
  for (const m of many) {
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    if (m.frustumCulled && !m.boundingSphere) m.computeBoundingSphere();
    for (const a of [...parts(m.geometry), m.instanceMatrix, m.instanceColor]) offer(a);
  }
  return bytes;
}

/* ---------- pictures ---------- */
/** Let go of the unpacked picture behind a texture that is on the graphics chip. Its size stays known. */
export function forget(t: THREE.Texture, init: (t: THREE.Texture) => void) {
  const raw = (t as THREE.DataTexture).isDataTexture ? (t.image as { data: THREE.TypedArray | null; width: number; height: number }) : null;
  if (raw?.data && raw.data.byteLength > 65536) { init(t); t.source.data = { data: null, width: raw.width, height: raw.height }; return; } // one that was drawn here number by number
  const d = t.source.data as { width: number; height: number } | null; if (!(d instanceof HTMLImageElement || d instanceof HTMLCanvasElement) || !d.width) return;
  init(t); t.source.data = { width: d.width, height: d.height };
  if (d instanceof HTMLCanvasElement) d.width = d.height = 0; // Safari keeps a canvas's memory until it is swept up; this gives it back now
}
export function forgetAll(scene: THREE.Scene, init: (t: THREE.Texture) => void) {
  const by = new Map<unknown, Set<THREE.Texture>>(), put = (t: THREE.Texture) => { const k = t.source.data; if (k) by.set(k, (by.get(k) ?? new Set()).add(t)); };
  scene.traverse((o) => { for (const m of [(o as THREE.Mesh).material ?? []].flat()) for (const t of [...Object.values(m), ...Object.values((m as THREE.ShaderMaterial).uniforms ?? {}).map((u) => u?.value)]) if ((t as THREE.Texture | null)?.isTexture) put(t as THREE.Texture); });
  for (const all of by.values()) { const list = [...all]; list.forEach((t) => init(t)); const size = list[0].source.data as { width: number; height: number }, small = { width: size.width, height: size.height }; forget(list[0], init); if (list[0].source.data !== size) for (const t of list) t.source.data = small; } // one picture can serve several textures
}

/* ---------- paintings ---------- */
export type Hung = { face: THREE.Mesh; /** Its picture at the size it hangs at. */ url: string; glance: THREE.Texture | null };
/**
 * Every painting hangs as a small picture, sharp enough from the next room. Those around the visitor get their full picture, a
 * few at a time, and give it back when left behind.
 */
export function makeWalls(hung: Hung[], loader: THREE.TextureLoader, o: { most: number; reach: number; lean: boolean; /** The painting that is being looked at closely, which has its own picture. */ held: () => THREE.Mesh | null; init: (t: THREE.Texture) => void }) {
  const at = hung.map((h) => h.face.getWorldPosition(new THREE.Vector3())), full = new Map<Hung, THREE.Texture>(), coming = new Set<Hung>(), failed = new Set<Hung>(); let due = 0;
  const put = (h: Hung, t: THREE.Texture) => { (h.face.material as THREE.MeshStandardMaterial).map = t; };
  return {
    update(eye: THREE.Vector3, now: number) {
      if (now < due) return; due = now + 0.3;
      const order = hung.map((h, i) => ({ h, d: at[i].distanceTo(eye) })).filter((x) => x.h.glance).sort((a, b) => a.d - b.d), held = o.held();
      order.forEach(({ h, d }, i) => {
        const t = full.get(h); if (!t || h.face === held || (i < o.most + 3 && d < o.reach + 6)) return;
        put(h, h.glance!); t.dispose(); full.delete(h);
      });
      for (const { h, d } of order.slice(0, o.most)) {
        if (d > o.reach || coming.size >= 3) break;
        if (full.has(h) || coming.has(h) || failed.has(h) || h.face === held) continue;
        coming.add(h);
        loader.loadAsync(h.url).then((t) => {
          coming.delete(h);
          if (h.face === o.held() || at[hung.indexOf(h)].distanceTo(eye) > o.reach + 6) { t.dispose(); return; }
          t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = h.glance!.anisotropy; if (o.lean) forget(t, o.init); else o.init(t); full.set(h, t); put(h, t);
        }).catch(() => { coming.delete(h); failed.add(h); });
      }
    },
    get full() { return full.size; },
  };
}
