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
/** Let go of our copy of all that is planted by the hundred. Of single pieces the bare shape is kept, since taps are tested against it. */
export function letGo(scene: THREE.Scene) {
  const kept = new Set<object>(), parts = (g: THREE.BufferGeometry) => [...Object.values(g.attributes), g.index].filter((a) => !!a).map((a) => (a as THREE.InterleavedBufferAttribute).data ?? a) as unknown as THREE.BufferAttribute[], many: THREE.InstancedMesh[] = [], single: THREE.BufferGeometry[] = [];
  scene.traverse((o) => { const m = o as THREE.InstancedMesh; if (!m.isMesh) return; if (m.isInstancedMesh) many.push(m); else { single.push(m.geometry); const { position, uv } = m.geometry.attributes; for (const a of [position, uv, m.geometry.index]) if (a) kept.add((a as THREE.InterleavedBufferAttribute).data ?? a); } });
  let bytes = 0;
  const drop = (a: THREE.BufferAttribute) => { bytes += a.array.byteLength; a.array = new (a.array.constructor as Uint8ArrayConstructor)(0); Object.defineProperty(a, "needsUpdate", { set() { console.warn("Ouranos: a shape that was given up is asked to change; mark it as dynamic"); } }); };
  const offer = (a: THREE.BufferAttribute | null) => {
    if (!a || kept.has(a) || a.version > 0 || a.usage !== THREE.StaticDrawUsage || a.array.byteLength < 4096) return;
    kept.add(a); if (uploaded.has(a)) drop(a); else if (!waiting.has(a)) { waiting.add(a); a.onUpload(() => drop(a)); }
  };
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
  const d = t.source.data as { width: number; height: number } | null; if (!(d instanceof HTMLImageElement || d instanceof HTMLCanvasElement) || !d.width) return;
  init(t); t.source.data = { width: d.width, height: d.height };
  if (d instanceof HTMLCanvasElement) d.width = d.height = 0; // Safari keeps a canvas's memory until it is swept up; this gives it back now
}
export function forgetAll(scene: THREE.Scene, init: (t: THREE.Texture) => void) {
  const by = new Map<unknown, Set<THREE.Texture>>(), put = (t: THREE.Texture) => { const k = t.source.data; if (k) by.set(k, (by.get(k) ?? new Set()).add(t)); };
  scene.traverse((o) => { for (const m of [(o as THREE.Mesh).material ?? []].flat()) for (const t of Object.values(m)) if ((t as THREE.Texture | null)?.isTexture) put(t as THREE.Texture); });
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
