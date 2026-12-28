/*
 * Pictures for phones, packed the way their graphics chips read them (ASTC; tools/pack_pictures.py). They take an eighth of the
 * memory, go to the chip as they are, and the page never holds an unpacked copy. Everything else gets the webp.
 */
import * as THREE from "three";
import { spent } from "./lean";
import { BARE, blank } from "./bare";
import { asset } from "../../lib/asset";

/** Whether this is a phone or tablet whose chip reads them. */
export const PACKED = (() => {
  if (typeof matchMedia === "undefined" || !matchMedia("(pointer: coarse)").matches) return false;
  const c = document.createElement("canvas"); c.width = c.height = 1;
  const gl = c.getContext("webgl2"), can = !!gl?.getExtension("WEBGL_compressed_texture_astc");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return can;
})();

const FORMATS: Record<number, THREE.CompressedPixelFormat> = { 6: THREE.RGBA_ASTC_6x6_Format, 8: THREE.RGBA_ASTC_8x8_Format };
/** A texture that fills itself in when its file arrives. Copies made of it before then are filled in too. */
class Packed extends THREE.CompressedTexture {
  copies: Packed[] = [];
  constructor() { super([], 1, 1, THREE.RGBA_ASTC_6x6_Format); this.onUpdate = () => { this.mipmaps = []; }; } // on the chip: our copy can go
  clone() { const c = super.clone(); this.copies.push(c as this); return c; }
  /** Copies are asked to change as soon as they are made, before there is anything to show: that waits until there is. */
  set needsUpdate(v: boolean) { if (this.mipmaps.length) super.needsUpdate = v; }
  fill(sizes: THREE.CompressedTextureMipmap[], format: THREE.CompressedPixelFormat) {
    this.mipmaps = sizes; this.format = format; this.needsUpdate = true;
    for (const c of this.copies) c.fill(sizes, format);
  }
}
/** `path` without its ending, as in /tex/earth_col. The file knows which way up it is wanted. */
export function loadPacked(path: string, done: (t: THREE.Texture) => void, failed: (e: unknown) => void): THREE.Texture {
  if (BARE) { const b = blank(path); setTimeout(() => done(b)); return b; }
  const t = new Packed();
  fetch(asset(`${path}.astcz`)).then(async (res) => {
    if (!res.ok || !res.body) throw new Error(`${path}: ${res.status}`);
    const raw = await res.arrayBuffer(), head = new Uint8Array(raw, 0, 2);
    const all = head[0] === 0x1f && head[1] === 0x8b ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : raw; if (all !== raw) spent(raw);
    const v = new DataView(all), block = v.getUint8(4), n = v.getUint8(5), w = v.getUint16(6, true), h = v.getUint16(8, true), sizes: THREE.CompressedTextureMipmap[] = [];
    for (let i = 0, at = 10; i < n; i++) { const width = Math.max(1, w >> i), height = Math.max(1, h >> i), long = Math.ceil(width / block) * Math.ceil(height / block) * 16; sizes.push({ data: new Uint8Array(all, at, long), width, height } as THREE.CompressedTextureMipmap); at += long; }
    Object.assign(t.image as object, { width: w, height: h, src: path });
    t.fill(sizes, FORMATS[block]); done(t);
  }).catch(failed);
  return t;
}
