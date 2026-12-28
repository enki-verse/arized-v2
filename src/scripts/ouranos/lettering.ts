/* Words cut in stone or written on paper: one picture with a single channel for all of a place's inscriptions, and pictures that can be let go again. */
import * as THREE from "three";
import { blank, NO_PAINTINGS } from "./bare";
import { spent } from "./lean";

export type Line = [text: string, size: number, bold?: boolean];
/** A sheet divided into cells, `across` by `down`. */
export class Lettering {
  private c: CanvasRenderingContext2D; private w: number; private h: number;
  constructor(readonly W: number, readonly H: number, readonly across: number, readonly down: number, private font = '"Playfair Display", Georgia, serif') { const c = document.createElement("canvas"); c.width = W; c.height = H; this.c = c.getContext("2d", { willReadFrequently: true })!; this.c.fillStyle = "#000"; this.c.fillRect(0, 0, W, H); this.w = W / across; this.h = H / down; }
  private corner(k: number) { return [(k % this.across) * this.w, Math.floor(k / this.across) * this.h]; }
  /** Lines one under the other in the middle of a cell, each made smaller until it fits. */
  block(k: number, lines: Line[]) {
    const { c, w, h } = this, [x, y] = this.corner(k), room = w - 24, sizes = lines.map(([s, z, b]) => { for (let q = z; ; q -= 1) { c.font = `${b ? 600 : 500} ${q}px ${this.font}`; if (c.measureText(s).width <= room || q < 12) return q; } }), tall = sizes.reduce((t, z) => t + z * 1.02, 0); let v = y + (h - tall) / 2;
    c.fillStyle = "#f00"; c.textAlign = "center"; c.textBaseline = "alphabetic"; lines.forEach(([s, , b], i) => { const z = sizes[i]; c.font = `${b ? 600 : 500} ${z}px ${this.font}`; v += z * 1.02; c.fillText(s, x + w / 2, v - z * 0.24); });
  }
  /** A page of writing: a heading, then its words as far as the page goes. */
  page(k: number, title: string, text: string, size = 15) {
    const { c, w, h } = this, [x, y] = this.corner(k), m = w * 0.09; c.fillStyle = "#f00"; c.textAlign = "left"; c.textBaseline = "alphabetic"; c.font = `600 ${size * 1.9}px ${this.font}`; c.fillText(title, x + m, y + m + size * 1.5, w - 2 * m); c.font = `500 ${size}px ${this.font}`;
    let v = y + m + size * 3.6, now = ""; for (const s of text.split(/\s+/)) { if (now && c.measureText(`${now} ${s}`).width > w - 2 * m) { c.fillText(now, x + m, v); v += size * 1.3; now = s; if (v > y + h - m) return; } else now = now ? `${now} ${s}` : s; } c.fillText(now, x + m, v);
  }
  texture() {
    const { W, H } = this, d = this.c.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H); for (let i = 0; i < out.length; i++) out[i] = d[i * 4]; spent(d);
    const t = new THREE.DataTexture(out, W, H, THREE.RedFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.unpackAlignment = 1; t.needsUpdate = true;
    this.c.canvas.width = this.c.canvas.height = 0; return t;
  }
  /** A plane `wide` metres across that shows one cell. */
  cell(k: number, wide: number) {
    const g = new THREE.PlaneGeometry(wide, (wide * this.h) / this.w), u = g.attributes.uv, [x, y] = this.corner(k);
    for (let i = 0; i < u.count; i++) u.setXY(i, (x + u.getX(i) * this.w) / this.W, (y + (1 - u.getY(i)) * this.h) / this.H); return g;
  }
}
/** Ink, or shadow in a cut letter, laid thinly on whatever is behind it. */
export function ink(t: THREE.Texture, color: number) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, alphaMap: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <alphamap_fragment>", "diffuseColor.a *= texture2D(alphaMap, vAlphaMapUv).r;"); };
  m.customProgramCacheKey = () => "ink"; return m;
}
const loader = new THREE.TextureLoader();
export async function picture(url: string) { if (NO_PAINTINGS) return blank(url); const t = await loader.loadAsync(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
