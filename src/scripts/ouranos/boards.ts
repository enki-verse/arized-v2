/*
 * What is written on the blackboards of the house on the hill: Ari's philosophy, in the words of the site's Philosophy page, each part
 * with a drawing in chalk. The words come from the page's own copy (`#ideas` in gallery.astro), so there is only one to look after.
 * The boards themselves belong to the house (wings.ts); the writing comes with the great room and goes with it.
 */
import * as THREE from "three";
import { BOARD, BOARDS, EASEL, fromWing, GREAT, HOUSE_STEPS, WING } from "./house-map";
import type { Kit } from "./kit";

const F = HOUSE_STEPS.n * HOUSE_STEPS.up, HAND = '"Kalam", "Bradley Hand", "Segoe Print", cursive', TURN = Math.PI * 2;
type P = [number, number];
type Words = { title: string; paras: { lead?: string; text: string }[] };
const words = (idea: string): Words | null => {
  const from = document.querySelector<HTMLTemplateElement>(`#ideas template[data-idea="${idea}"]`)?.content; if (!from) return null;
  return { title: from.querySelector("h2")?.textContent ?? "", paras: [...from.querySelectorAll("p, li")].map((p) => ({ lead: p.querySelector("b")?.textContent ?? undefined, text: (p.textContent ?? "").replace(/\s+/g, " ").trim() })) };
};

/** Chalk on a board: white in the red channel, yellow in the green one. */
class Chalk {
  c: CanvasRenderingContext2D; private r: () => number;
  constructor(readonly w: number, readonly h: number, rnd: () => number) { const c = document.createElement("canvas"); c.width = w; c.height = h; this.c = c.getContext("2d", { willReadFrequently: true })!; this.c.fillStyle = "#000"; this.c.fillRect(0, 0, w, h); this.c.lineCap = this.c.lineJoin = "round"; this.c.globalCompositeOperation = "lighter"; this.r = rnd; }
  private ink(yellow: boolean, a = 1) { return yellow ? `rgba(0,255,0,${a})` : `rgba(255,0,0,${a})`; }
  /** A line by hand: it wavers a little, and is gone over a second time. */
  line(pts: P[], o: { w?: number; yellow?: boolean; shut?: boolean; a?: number } = {}) {
    const { c, r } = this, { w = 3, yellow = false, shut = false, a = 0.8 } = o;
    for (let k = 0; k < 2; k++) {
      c.strokeStyle = this.ink(yellow, k ? a * 0.4 : a); c.lineWidth = w * (k ? 0.7 : 1); c.beginPath();
      const q = (shut ? [...pts, pts[0]] : pts).map(([x, y]) => [x + (r() - 0.5) * 1.8, y + (r() - 0.5) * 1.8]); c.moveTo(q[0][0], q[0][1]);
      for (let i = 1; i < q.length - 1; i++) { if (pts.length > 8) c.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); else c.lineTo(q[i][0], q[i][1]); }
      c.lineTo(q[q.length - 1][0], q[q.length - 1][1]); c.stroke();
    }
  }
  curve(n: number, f: (t: number) => P, o = {}) { this.line(Array.from({ length: n + 1 }, (_, i) => f(i / n)), o); }
  arc(x: number, y: number, r: number, a0 = 0, a1 = TURN, o = {}, ry = r) { this.curve(28, (t) => [x + Math.cos(a0 + (a1 - a0) * t) * r, y + Math.sin(a0 + (a1 - a0) * t) * ry], o); }
  /** Shading with the side of the chalk. */
  rub(pts: P[], a = 0.13, yellow = false) { const { c } = this; c.fillStyle = this.ink(yellow, a); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); }
  arrow(a: P, b: P, bend = 0, o: object = {}) {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(dx, dy), m: P = [(a[0] + b[0]) / 2 - (dy / l) * bend, (a[1] + b[1]) / 2 + (dx / l) * bend];
    this.curve(14, (t) => [a[0] * (1 - t) ** 2 + 2 * m[0] * t * (1 - t) + b[0] * t * t, a[1] * (1 - t) ** 2 + 2 * m[1] * t * (1 - t) + b[1] * t * t], o);
    const d = Math.atan2(b[1] - m[1], b[0] - m[0]); for (const s of [2.6, -2.6]) this.line([b, [b[0] + Math.cos(d + s) * 13, b[1] + Math.sin(d + s) * 13]], o);
  }
  figure(x: number, y: number, s: number, o: object = {}) { this.arc(x, y - s * 0.86, s * 0.14, 0, TURN, o); this.line([[x, y - s * 0.7], [x - s * 0.2, y], [x + s * 0.2, y]], { ...o, shut: true }); this.line([[x - s * 0.28, y - s * 0.32], [x, y - s * 0.62], [x + s * 0.28, y - s * 0.36]], o); }
  /** A castle whose foot is at x, y. */
  castle(x: number, y: number, s: number, o: { yellow?: boolean; w?: number } = {}) {
    const tower = (u: number, w: number, h: number, roof: number) => {
      const l = x + (u - w / 2) * s, r = x + (u + w / 2) * s, t = y - h * s; this.line([[l, y], [l, t]], o); this.line([[r, y], [r, t]], o); this.line([[l - 0.03 * s, t], [r + 0.03 * s, t]], o);
      this.line([[l - 0.03 * s, t], [x + u * s, t - roof * s], [r + 0.03 * s, t]], { ...o, yellow: true }); this.line([[x + u * s, t + 0.09 * s], [x + u * s, t + 0.16 * s]], { ...o, w: 4 });
    };
    tower(0, 0.2, 0.74, 0.26); tower(-0.3, 0.16, 0.46, 0.2); tower(0.3, 0.16, 0.52, 0.2);
    for (const e of [-1, 1]) { this.line([[x + e * 0.1 * s, y - 0.3 * s], [x + e * 0.14 * s, y - 0.3 * s], [x + e * 0.14 * s, y - 0.26 * s], [x + e * 0.18 * s, y - 0.26 * s], [x + e * 0.18 * s, y - 0.3 * s], [x + e * 0.22 * s, y - 0.3 * s]], o); }
    this.arc(x, y, 0.06 * s, Math.PI, TURN, o, 0.13 * s);
  }
  write(text: string, x: number, y: number, size: number, o: { yellow?: boolean; bold?: boolean; a?: number } = {}) { const { c } = this; c.font = `${o.bold ? 700 : 400} ${size}px ${HAND}`; c.fillStyle = this.ink(!!o.yellow, o.a ?? 0.95); c.fillText(text, x, y); return c.measureText(text).width; }
  /** Write paragraphs as large as they fit, up to `most`. */
  fill(list: Words["paras"], x: number, y: number, w: number, h: number, most: number) {
    const { c } = this; type Bit = { s: string; yellow: boolean }; let lines: { bits: Bit[]; gap: boolean }[] = [], size = most;
    for (; size > 14; size -= 0.5) {
      lines = [];
      for (const p of list) {
        const all: Bit[] = p.text.split(" ").map((s) => ({ s, yellow: false })); if (p.lead) p.lead.split(" ").forEach((_, i) => { all[i].yellow = true; });
        let now: Bit[] = [], first = true, wide = 0;
        for (const b of all) { c.font = `${b.yellow ? 700 : 400} ${size}px ${HAND}`; const l = c.measureText(`${b.s} `).width; if (now.length && wide + l > w) { lines.push({ bits: now, gap: first && lines.length > 0 }); now = []; wide = 0; first = false; } now.push(b); wide += l; }
        lines.push({ bits: now, gap: first && lines.length > 0 });
      }
      if (lines.length * size * 1.27 + lines.filter((l) => l.gap).length * size * 0.42 <= h) break;
    }
    let v = y + size * 0.85; for (const l of lines) { if (l.gap) v += size * 0.42; let u = x + (this.r() - 0.5) * 3; for (const b of l.bits) u += this.write(`${b.s} `, u, v + (this.r() - 0.5) * 1.2, size, { yellow: b.yellow, bold: b.yellow }); v += size * 1.27; }
    return v;
  }
  /** The board's grain breaks up the chalk, and yesterday's writing has left a haze. */
  texture() {
    const { w, h, r } = this, d = this.c.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 2), coarse = Array.from({ length: 40 * 26 }, () => r()), soft = (x: number, y: number) => { const u = (x / w) * 38, v = (y / h) * 24, i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * 40 + i; return (coarse[k] * (1 - a) + coarse[k + 1] * a) * (1 - b) + (coarse[k + 40] * (1 - a) + coarse[k + 41] * a) * b; };
    for (let j = 0, i = 0; j < h; j++) for (let x = 0; x < w; x++, i++) {
      const grain = r(), keep = grain < 0.1 ? 0.45 : 0.84 + grain * 0.16, haze = 9 + 9 * soft(x * 0.35, j * 0.4) + 3 * soft(w - 1 - x, j) + 4 * grain, k = (h - 1 - j) * w + x;
      out[k * 2] = Math.min(255, d[i * 4] * keep + haze); out[k * 2 + 1] = Math.min(255, d[i * 4 + 1] * keep);
    }
    const t = new THREE.DataTexture(out, w, h, THREE.RGFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.unpackAlignment = 2; t.needsUpdate = true; t.onUpdate = () => { t.image = { data: null as unknown as Uint8Array, width: w, height: h }; t.onUpdate = null; };
    this.c.canvas.width = this.c.canvas.height = 0; // phones keep a tight count of canvases
    return t;
  }
}

/** The drawings, each in a square of side s whose middle is x, y. */
const DRAW: Record<string, (c: Chalk, x: number, y: number, s: number) => void> = {
  reality(c, x, y, s) { // an eye that looks at the world, in which it stands itself
    const eye = (e: number) => c.curve(24, (t) => [x + (t - 0.5) * s * 0.96, y - e * Math.sin(t * Math.PI) ** 1.1 * s * 0.3], { w: 4 }); eye(1); eye(-1);
    c.arc(x, y, s * 0.215, 0, TURN, { w: 3 }); c.arc(x, y, s * 0.205, 0, TURN, { w: 2, yellow: true }); c.curve(20, (t) => [x + (t - 0.5) * s * 0.4, y + s * 0.07 + Math.sin(t * 9) * s * 0.014], {}); c.figure(x - s * 0.02, y + s * 0.07, s * 0.14); c.arc(x + s * 0.1, y - s * 0.09, s * 0.03, 0, TURN, { yellow: true });
    for (let i = 0; i < 13; i++) { const a = Math.PI + (i / 12) * Math.PI, r = s * 0.4, q = s * (i % 2 ? 0.45 : 0.5); c.line([[x + Math.cos(a) * r, y + Math.sin(a) * r * 0.92], [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.92]], { yellow: true }); }
  },
  ground(c, x, y, s) { // a castle drawn up out of an endless sea
    for (let k = 0; k < 6; k++) c.curve(40, (t) => { const u = (t - 0.5) * s, near = Math.exp(-((u / (s * 0.17)) ** 2)); return [x + u, y + s * (0.16 + k * 0.065) - near * s * 0.13 * Math.max(0, 1 - k * 0.3) + Math.sin(t * (17 - k) + k * 2) * s * 0.012]; }, { w: 3.2 - k * 0.3, a: 0.85 - k * 0.1 });
    c.castle(x, y + s * 0.04, s * 0.5); for (const e of [-1, 1]) c.arrow([x + e * s * 0.32, y + s * 0.1], [x + e * s * 0.27, y - s * 0.16], e * 12, { yellow: true });
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = s * (0.3 + 0.17 * ((i * 0.37) % 1)); c.arc(x + Math.cos(a) * r, y - s * 0.28 + Math.sin(a) * r * 0.4, 1.6, 0, TURN, { w: 3 }); }
  },
  castle(c, x, y, s) { // much of it lies below the ground
    c.castle(x, y + s * 0.02, s * 0.62); c.curve(26, (t) => [x + (t - 0.5) * s, y + s * 0.02 + Math.sin(t * 11) * s * 0.008], { w: 4 });
    const cell = (u: number, v: number, w: number, h: number) => { for (const [a, b] of [[[u, v], [u + w, v]], [[u + w, v], [u + w, v + h]], [[u + w, v + h], [u, v + h]], [[u, v + h], [u, v]]] as [P, P][]) for (let i = 0; i < 6; i += 1) { const p = (t: number): P => [x + (a[0] + (b[0] - a[0]) * t) * s, y + (a[1] + (b[1] - a[1]) * t) * s]; c.line([p(i / 6 + 0.02), p(i / 6 + 0.11)], { a: 0.6 }); } };
    cell(-0.27, 0.05, 0.25, 0.13); cell(0.02, 0.05, 0.25, 0.13); cell(-0.36, 0.21, 0.22, 0.12); cell(-0.11, 0.21, 0.23, 0.12); cell(0.15, 0.21, 0.2, 0.12); cell(-0.2, 0.36, 0.4, 0.1);
    c.arc(x + s * 0.005, y + s * 0.27, s * 0.03, 0, TURN, { yellow: true }); for (let i = 0; i < 8; i++) { const a = i * 0.785; c.line([[x + s * 0.005 + Math.cos(a) * s * 0.045, y + s * 0.27 + Math.sin(a) * s * 0.045], [x + s * 0.005 + Math.cos(a) * s * 0.06, y + s * 0.27 + Math.sin(a) * s * 0.06]], { yellow: true, w: 2 }); }
  },
  magician(c, x, y, s) { // the magician, and below, the monkey going round and round
    const b = y + s * 0.16; c.line([[x - s * 0.17, b], [x - s * 0.06, b - s * 0.36], [x + s * 0.06, b - s * 0.36], [x + s * 0.17, b]], { w: 4, shut: true }); c.arc(x, b - s * 0.42, s * 0.058, 0, TURN, { w: 3 }); c.line([[x - s * 0.1, b - s * 0.455], [x + s * 0.02, b - s * 0.68], [x + s * 0.1, b - s * 0.455]], { w: 4, shut: true });
    c.line([[x - s * 0.05, b - s * 0.3], [x - s * 0.21, b - s * 0.37]], { w: 4 }); c.line([[x + s * 0.05, b - s * 0.3], [x + s * 0.22, b - s * 0.42]], { w: 4 }); c.line([[x + s * 0.2, b - s * 0.36], [x + s * 0.28, b - s * 0.56]], { w: 4 });
    const star = (u: number, v: number, r: number) => c.line(Array.from({ length: 14 }, (_, i): P => { const a = (i / 14) * TURN - Math.PI / 2, q = i % 2 ? r * 0.45 : r; return [u + Math.cos(a) * q, v + Math.sin(a) * q]; }).slice(0, 14), { yellow: true, shut: true, w: 2.5 }); star(x + s * 0.3, b - s * 0.62, s * 0.06); star(x - s * 0.27, b - s * 0.44, s * 0.03); star(x - s * 0.34, b - s * 0.56, s * 0.02); star(x + s * 0.4, b - s * 0.48, s * 0.022);
    const m = y + s * 0.37; c.arc(x, m, s * 0.3, 0, TURN, { w: 2.5, a: 0.55 }, s * 0.085); c.arrow([x + s * 0.27, m - s * 0.045], [x + s * 0.12, m - s * 0.082], 4, { a: 0.6 }); // the round it runs
    const u = x - s * 0.02, v = m - s * 0.005; c.arc(u, v, s * 0.036, 0, TURN, { w: 3 }, s * 0.045); c.arc(u + s * 0.045, v - s * 0.055, s * 0.028, 0, TURN, { w: 3 }); c.arc(u + s * 0.018, v - s * 0.062, s * 0.011); c.arc(u + s * 0.073, v - s * 0.062, s * 0.011); c.curve(14, (t) => [u - s * 0.03 - t * s * 0.08, v + s * 0.03 - Math.sin(t * 4) * s * 0.05], { w: 3 }); c.line([[u + s * 0.02, v + s * 0.035], [u + s * 0.045, v + s * 0.07]], {}); c.line([[u - s * 0.015, v + s * 0.04], [u - s * 0.02, v + s * 0.075]], {});
  },
  theatre(c, x, y, s) { // a stage within the castle, with whole worlds on it
    const b = y + s * 0.34, t = y - s * 0.12; c.line([[x - s * 0.44, b], [x + s * 0.44, b]], { w: 4 }); c.line([[x - s * 0.36, b], [x - s * 0.36, t]], { w: 4 }); c.line([[x + s * 0.36, b], [x + s * 0.36, t]], { w: 4 }); c.arc(x, t, s * 0.36, Math.PI, TURN, { w: 4 }, s * 0.24); c.arc(x, t, s * 0.31, Math.PI, TURN, { yellow: true, w: 2 }, s * 0.2);
    for (const e of [-1, 1]) { for (let i = 0; i < 4; i++) c.curve(12, (k) => [x + e * s * (0.34 - i * 0.045 * (1 - 0.6 * Math.sin(k * 2.6))), t - s * 0.02 + k * (b - t)], { w: 2.5, a: 0.7 }); c.castle(x + e * s * 0.47, t - s * 0.02, s * 0.12); }
    for (const [u, v, r] of [[-0.09, -0.08, 0.055], [0.11, -0.13, 0.075], [0.02, 0.06, 0.035]]) { c.arc(x + u * s, y + v * s, r * s, 0, TURN, { w: 2.5 }); c.arc(x + u * s, y + v * s, r * 1.6 * s, 0.4, 3.6, { yellow: true, w: 2 }, r * 0.45 * s); }
    c.figure(x - s * 0.12, b - 3, s * 0.17); c.figure(x + s * 0.02, b - 3, s * 0.14, { yellow: true }); c.figure(x + s * 0.14, b - 3, s * 0.18);
    for (let i = 0; i < 6; i++) c.arc(x + (i - 2.5) * s * 0.13, b + s * 0.1, s * 0.03, Math.PI, TURN, { a: 0.6 }); 
  },
  avatars(c, x, y, s) { // two castles that send each other figures through the ground they share
    const b = y - s * 0.02; for (const e of [-1, 1]) c.castle(x + e * s * 0.3, b, s * 0.36);
    for (let k = 0; k < 4; k++) c.curve(36, (t) => [x + (t - 0.5) * s, b + s * (0.03 + k * 0.105) + Math.sin(t * (15 - k * 2) + k) * s * 0.012], { a: 0.75 - k * 0.13 });
    c.arrow([x - s * 0.3, b + s * 0.05], [x + s * 0.28, b + s * 0.05], -s * 0.44, { yellow: true }); c.arrow([x + s * 0.2, b - s * 0.2], [x - s * 0.18, b - s * 0.2], s * 0.2 * -1, { yellow: true });
    c.figure(x - s * 0.13, b + s * 0.29, s * 0.12); c.figure(x + s * 0.02, b + s * 0.32, s * 0.1); c.figure(x + s * 0.15, b + s * 0.28, s * 0.12); c.figure(x + s * 0.01, b - s * 0.24, s * 0.1, { yellow: true });
  },
  transformation(c, x, y, s) { // the same castle, built anew
    c.castle(x - s * 0.3, y + s * 0.12, s * 0.32); c.arrow([x - s * 0.1, y - s * 0.02], [x + s * 0.07, y - s * 0.02], -14, { yellow: true, w: 4 });
    const o = { w: 3 }, X = x + s * 0.29, Y = y + s * 0.12; for (const [u, w, h, r] of [[0, 0.09, 0.42, 0.13], [-0.1, 0.06, 0.25, 0.09], [0.1, 0.07, 0.31, 0.1], [-0.17, 0.05, 0.14, 0.07], [0.18, 0.05, 0.19, 0.08]]) { c.line([[X + (u - w / 2) * s, Y], [X + (u - w / 2) * s, Y - h * s], [X + (u + w / 2) * s, Y - h * s], [X + (u + w / 2) * s, Y]], o); c.line([[X + (u - w * 0.65) * s, Y - h * s], [X + u * s, Y - (h + r) * s], [X + (u + w * 0.65) * s, Y - h * s]], { yellow: true }); }
    c.line([[x - s * 0.5, y + s * 0.12], [x + s * 0.5, y + s * 0.12]], { w: 3 });
    c.curve(60, (t) => { const a = t * 13; return [x + Math.cos(a) * s * 0.21 * (1 - t * 0.86), y + s * 0.31 + Math.sin(a) * s * 0.12 * (1 - t * 0.86)]; }, { w: 2.5, a: 0.75 }); // what comes up from the deep
    c.arrow([x - s * 0.2, y + s * 0.26], [x - s * 0.3, y + s * 0.15], 8, { yellow: true }); c.arrow([x + s * 0.2, y + s * 0.26], [x + s * 0.29, y + s * 0.15], -8, { yellow: true });
  },
  imagination(c, x, y, s) { // five steps round a circle
    const r = s * 0.37, at = (i: number): P => [x + Math.sin((i / 5) * TURN) * r, y - Math.cos((i / 5) * TURN) * r], k = s * 0.095;
    for (let i = 0; i < 5; i++) { c.arc(...at(i), k * 1.12, 0, TURN, { w: 2.5 }); if (i < 4) { const a = ((i + 0.31) / 5) * TURN, b = ((i + 0.69) / 5) * TURN; c.arrow([x + Math.sin(a) * r, y - Math.cos(a) * r], [x + Math.sin(b) * r, y - Math.cos(b) * r], 9, { yellow: true }); } }
    { const [u, v] = at(0); c.figure(u - k * 0.25, v + k * 0.6, k * 1.15); c.arrow([u + k * 0.1, v], [u + k * 0.75, v], 0, { w: 2 }); }
    { const [u, v] = at(1); for (const e of [1, -1]) c.curve(12, (t) => [u + (t - 0.5) * k * 1.7, v - e * Math.sin(t * Math.PI) * k * 0.5], {}); c.arc(u, v, k * 0.24, 0, TURN, { yellow: true }); }
    { const [u, v] = at(2); for (const e of [-1, 1]) { c.arc(u + e * k * 0.27, v - e * k * 0.24, k * 0.44, 0, TURN, { w: 2.5, yellow: e > 0 }, k * 0.3); c.line([[u + e * k * 0.5, v - e * k * 0.24 + k * 0.24], [u + e * k * 0.72, v - e * k * 0.24 + k * 0.52]], { w: 2.5 }); } }
    { const [u, v] = at(3); c.curve(30, (t) => { const a = t * TURN; return [u + k * 0.043 * 16 * Math.sin(a) ** 3, v - k * 0.043 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; }, { yellow: true, w: 3 }); }
    { const [u, v] = at(4); c.line([[u - k * 0.62, v + k * 0.55], [u - k * 0.62, v - k * 0.5], [u + k * 0.3, v - k * 0.5], [u + k * 0.3, v + k * 0.55]], { shut: true, w: 2.5 }); c.line([[u - k * 0.45, v + k * 0.35], [u - k * 0.2, v - k * 0.05], [u, v + k * 0.2], [u + k * 0.15, v + k * 0.05]], { w: 2 }); c.line([[u + k * 0.05, v + k * 0.1], [u + k * 0.72, v - k * 0.62]], { yellow: true, w: 4 }); }
  },
  bridge(c, x, y, s) { // from a painting on its easel, over the gap, to somebody
    const y0 = y + s * 0.08; c.line([[x - s * 0.5, y0 + s * 0.2], [x - s * 0.28, y0 + s * 0.2], [x - s * 0.24, y0 + s * 0.34]], { w: 4 }); c.line([[x + s * 0.5, y0 + s * 0.2], [x + s * 0.28, y0 + s * 0.2], [x + s * 0.24, y0 + s * 0.34]], { w: 4 });
    const deck = (t: number): P => [x + (t - 0.5) * s * 0.58, y0 + s * 0.2 - Math.sin(t * Math.PI) * s * 0.1]; c.curve(20, deck, { w: 4, yellow: true }); c.curve(20, (t) => [deck(t)[0], deck(t)[1] - s * 0.075], { w: 2.5, yellow: true }); for (let i = 1; i < 10; i++) { const [u, v] = deck(i / 10); c.line([[u, v], [u, v - s * 0.075]], { yellow: true, w: 2 }); }
    c.line([[x - s * 0.47, y0 - s * 0.2], [x - s * 0.29, y0 - s * 0.2], [x - s * 0.29, y0 + s * 0.03], [x - s * 0.47, y0 + s * 0.03]], { shut: true, w: 4 }); c.line([[x - s * 0.44, y0 + s * 0.03], [x - s * 0.47, y0 + s * 0.2]], {}); c.line([[x - s * 0.32, y0 + s * 0.03], [x - s * 0.3, y0 + s * 0.2]], {}); c.castle(x - s * 0.38, y0 + s * 0.01, s * 0.15);
    c.figure(x + s * 0.39, y0 + s * 0.2, s * 0.24); for (let i = 0; i < 5; i++) c.arc(x - s * 0.1 + i * s * 0.09, y0 - s * (0.12 + 0.05 * Math.sin(i * 1.3)), 2, 0, TURN, { yellow: true, w: 4 });
  },
};

const shader = (map: THREE.Texture) => { // white and yellow chalk, in the soft light of the rooms
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "vec2 dust = texture2D(map, vMapUv).rg; diffuseColor = vec4(mix(vec3(0.86, 0.85, 0.8), vec3(0.98, 0.72, 0.24), dust.g / max(dust.r + dust.g, 0.01)), min(1.0, dust.r + dust.g));"); };
  m.customProgramCacheKey = () => "chalk"; return m;
};

export type Written = { idea: string; x: number; y: number; z: number; near: number };
/** Write on all the boards. `into` is a group with the house's own directions. */
export async function writeBoards(into: THREE.Group, kit: Kit) {
  await Promise.race([Promise.all(["400 30px Kalam", "700 30px Kalam"].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
  const maps: THREE.Texture[] = [], spots: Written[] = [], W = kit.fancy ? 1280 : 1024, rest = () => new Promise<void>((r) => setTimeout(r));
  const write = (idea: string, w: number, h: number) => {
    const what = words(idea); if (!what) return null;
    const tall = h > w, X = tall ? Math.round(W * 0.62) : W, Y = Math.round((X * h) / w), c = new Chalk(X, Y, kit.dice(idea.length * 97 + idea.charCodeAt(0))), pad = X * (tall ? 0.07 : 0.035);
    if (tall) {
      DRAW[idea]?.(c, X / 2, Y * 0.24, X * 0.56);
      const size = X * 0.072, wide = (c.c.font = `700 ${size}px ${HAND}`, c.c.measureText(what.title).width), fit = Math.min(1, (X - 2 * pad) / wide); c.write(what.title, (X - wide * fit) / 2, pad + size * 0.8, size * fit, { bold: true, yellow: true }); c.curve(12, (t) => [pad + t * (X - 2 * pad), pad + size * 1.15 + Math.sin(t * 5) * 2], { yellow: true, w: 3, a: 0.6 });
      c.fill(what.paras, pad, Y * 0.455, X - 2 * pad, Y * 0.515, X * 0.06);
    } else {
      const size = X * 0.052, side = X * (idea === "imagination" ? 0.34 : 0.36); const end = c.write(what.title, pad, pad + size * 0.86, size, { bold: true, yellow: true }); c.curve(12, (t) => [pad + t * end, pad + size * 1.2 + Math.sin(t * 5) * 2], { yellow: true, w: 3, a: 0.6 });
      const top = pad + size * 1.62; c.fill(what.paras, pad, top, X - side - 2.6 * pad, Y - top - pad * 0.8, X * 0.0395); DRAW[idea]?.(c, X - pad - side / 2, Y * 0.52, side);
    }
    const t = c.texture(); maps.push(t); const m = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), shader(t)); m.renderOrder = 1; return m;
  };
  const place = (m: THREE.Mesh, idea: string, near: number) => { into.add(m); m.updateWorldMatrix(true, false); const p = m.getWorldPosition(new THREE.Vector3()); spots.push({ idea, x: p.x, y: p.y, z: p.z, near }); };
  for (const b of BOARDS) {
    const m = write(b.idea, BOARD.w, BOARD.h); await rest(); if (!m) continue;
    const [x, z] = b.end ? fromWing(b.e, b.u - 0.068, b.v) : fromWing(b.e, b.u, b.v + 0.068); m.position.set(x, F + BOARD.y + BOARD.h / 2, z); m.rotation.y = -b.e * WING.tilt + (b.end ? (-b.e * Math.PI) / 2 : 0); place(m, b.idea, 3.3);
  }
  { // the easel by the way in
    const e = new THREE.Group(), { w, h, y } = EASEL, wood = new THREE.MeshStandardMaterial({ color: 0x8a5f3c, roughness: 0.75 }), bar = (a: [number, number, number], b: [number, number, number], r = 0.024) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.BoxGeometry(r * 2, p.distanceTo(q), r * 1.5), wood); m.position.copy(p).lerp(q, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize()); m.castShadow = true; e.add(m); };
    e.position.set(Math.sin(EASEL.a) * EASEL.r, GREAT.floor, Math.cos(EASEL.a) * EASEL.r); e.rotation.y = EASEL.turn; into.add(e);
    for (const s of [-1, 1]) bar([s * (w / 2 - 0.12), 0, 0.12], [s * 0.2, y + h + 0.2, -0.24]); bar([0, 0, -0.95], [0, y + h + 0.1, -0.26]); bar([-w / 2 - 0.05, y - 0.05, 0.08], [w / 2 + 0.05, y - 0.05, 0.08], 0.032);
    const b = new THREE.Group(); b.position.set(0, y + h / 2, -0.03); b.rotation.x = -0.12; e.add(b);
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), new THREE.MeshStandardMaterial({ color: 0x2c3632, roughness: 0.82 })); back.castShadow = true; b.add(back); for (const s of [-1, 1]) { b.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, h + 0.12, 0.05).translate(s * (w / 2 + 0.03), 0, 0), wood), new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.06, 0.05).translate(0, s * (h / 2 + 0.03), 0), wood)); }
    const m = write(EASEL.idea, w, h); if (m) { m.position.z = 0.019; b.add(m); e.updateMatrixWorld(true); const p = m.getWorldPosition(new THREE.Vector3()); spots.push({ idea: EASEL.idea, x: p.x, y: p.y, z: p.z, near: 3 }); }
  }
  return { spots, dispose() { for (const t of maps) t.dispose(); } };
}
