/*
 * `?stats`: a readout of what the page holds, for measuring a phone. It is written down every second, so that after a phone
 * closes the page and loads it again, the readout shows what it held just before.
 */
import * as THREE from "three";

const KEY = "ouranos-gauge";
const read = () => { try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; } };
const keep = (s: string) => { try { localStorage.setItem(KEY, s); } catch { /* private window */ } };

/** Megabytes a picture takes on the graphics chip, packed or not. */
function pictureMB(t: THREE.Texture) {
  const i = (t.image ?? {}) as { width?: number; height?: number }, px = (i.width ?? 0) * (i.height ?? 0);
  const c = t as THREE.CompressedTexture, perPx = c.isCompressedTexture ? (c.format === THREE.RGBA_ASTC_8x8_Format ? 16 / 64 : 16 / 36) : 4;
  return (px * perPx * (t.generateMipmaps || c.isCompressedTexture ? 1.33 : 1)) / 1048576;
}

export function makeGauge(renderer: THREE.WebGLRenderer, scene: THREE.Scene, where: () => string) {
  const before = read(), box = document.createElement("div"), t0 = performance.now();
  box.style.cssText = "position:fixed;left:6px;bottom:6px;z-index:9999;max-width:96vw;padding:6px 8px;border-radius:6px;background:rgba(0,0,0,.62);color:#fff;font:11px/1.35 ui-monospace,monospace;white-space:pre-wrap;pointer-events:none";
  document.body.append(box);
  // for a probe: which shaders the page has made, by kind of material
  (window as unknown as { __gauge: unknown }).__gauge = { programs: () => (renderer.info.programs ?? []).map((p) => { const q = p as unknown as { name: string; cacheKey: string }; return q.name || "~" + q.cacheKey.split(",")[0].slice(0, 40) + " " + (q.cacheKey.match(/(USE_INSTANCING|USE_MAP|VERTEX_COLORS|DOUBLE_SIDED)/g) ?? []).length; }) };
  let due = 0, peak = 0, line = "", notes = ""; // notes: what happened, kept below each reading from then on
  const measure = () => {
    const seen = new Set<object>(); let shapes = 0, pictures = 0;
    scene.traverse((ob) => {
      const m = ob as THREE.InstancedMesh; if (!m.isMesh) return;
      for (const a of [...Object.values(m.geometry.attributes), m.geometry.index, m.isInstancedMesh ? m.instanceMatrix : null, m.isInstancedMesh ? m.instanceColor : null]) {
        const d = a && (((a as THREE.InterleavedBufferAttribute).data ?? a) as unknown as THREE.BufferAttribute); if (!d || seen.has(d)) continue; seen.add(d);
        shapes += d.count * ((d as unknown as THREE.InterleavedBuffer).stride ?? d.itemSize) * (d.array as Uint8Array).BYTES_PER_ELEMENT;
      }
      for (const mat of [m.material].flat()) for (const t of [...Object.values(mat), ...Object.values((mat as THREE.ShaderMaterial).uniforms ?? {}).map((u) => (u as { value: unknown }).value)]) {
        const x = t as THREE.Texture; if (x?.isTexture && !seen.has(x.source)) { seen.add(x.source); pictures += pictureMB(x); }
      }
    });
    const s = shapes / 1048576, total = s + pictures; peak = Math.max(peak, total);
    const i = renderer.info, heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    line = `${Math.round((performance.now() - t0) / 1000)}s · ${where()}\nshapes ${s.toFixed(0)} MB · pictures ${pictures.toFixed(0)} MB · total ${total.toFixed(0)} MB (most ${peak.toFixed(0)})\n` +
      `${i.memory.geometries} shapes · ${i.memory.textures} pictures · ${i.programs?.length ?? 0} shaders · ${i.render.calls} draws · ${Math.round(i.render.triangles / 1000)}k triangles` +
      (heap ? ` · page ${Math.round(heap.usedJSHeapSize / 1048576)} MB` : "") + ` · ${renderer.getPixelRatio().toFixed(2)}x`;
    keep(line + notes);
    box.textContent = (before ? "Before the last reload:\n" + before + "\n\n" : "") + "Now:\n" + line + notes;
  };
  return {
    update(now: number) { if (now >= due) { due = now + 1000; measure(); } },
    /** Something happened that the readout should remember, such as the graphics chip giving up. */
    note(what: string) { notes += "\n" + what; keep(line + notes); },
  };
}
