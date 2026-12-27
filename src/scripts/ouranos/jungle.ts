/*
 * The glasshouse's jungle: fetched when somebody comes to its door and let go when they leave, so that it can be thick. Tree ferns with
 * fibrous trunks and new fronds still curled, bananas with torn paddles and a hanging bud, monsteras split and holed, elephant ears with
 * silver veins that turn to whoever is near, birds of paradise in flower, a pair of tall palms against the back, calatheas, ferns along every
 * bed, bromeliads and orchids perched on the trunks, pothos hanging from the ribs of the roof, and moss over the soil. Every leaf is painted
 * once, into one sheet with its veins in relief, and bent in three dimensions.
 * Built in the glasshouse's own measure: `u` across, `v` from the door inwards, the floor at `floor`.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GLASSHOUSE as G, GLASS_AISLE, GLASS_BEDS, GLASS_POTS, GLASS_ROUND, GLASS_STANDS } from "./below-map";
import { spent } from "./lean";
import type { Kit } from "./kit";
import { loadMeshes } from "./scanned";

const V = THREE.Vector3, TAU = Math.PI * 2, GOLD = 2.39996;
type Pose = { p: THREE.Vector3; yaw: number; tilt: number; roll: number; s: number; now: number; lift: number };
type R = { x: number; y: number; w: number; h: number };
type Opt = { arch?: number; fold?: number; cup?: number; wave?: number; waves?: number; twist?: number; attach?: number; sx?: number; sy?: number };

/* ---------- painting ---------- */
function hash(i: number, j: number) { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x: number, y: number) { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return (hash(i, j) * (1 - s) + hash(i + 1, j) * s) * (1 - t) + (hash(i, j + 1) * (1 - s) + hash(i + 1, j + 1) * s) * t; }

/** Two canvases painted together: the colours, and how high each point stands (for the relief of the veins). */
function sheet(S: number) {
  const mk = () => { const k = document.createElement("canvas"); k.width = k.height = S; return k; };
  const col = mk(), hi = mk(), c = col.getContext("2d", { willReadFrequently: true })!, h = hi.getContext("2d", { willReadFrequently: true })!;
  h.fillStyle = "rgb(128,128,128)"; h.fillRect(0, 0, S, S);
  return { col, hi, c, h };
}
/** In a region: `u` across from -0.5 to 0.5, `v` from the stalk (0) to the tip (1). */
const X = (r: R, u: number) => r.x + (u + 0.5) * r.w, Y = (r: R, v: number) => r.y + (1 - v) * r.h;
/** A smooth closed outline through points given in a region's measure. */
function outline(r: R, pts: [number, number][]) {
  const p = new Path2D(), n = pts.length, P = pts.map(([u, v]) => [X(r, u), Y(r, v)] as [number, number]);
  const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as [number, number];
  const m0 = mid(P[n - 1], P[0]); p.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const m = mid(P[i], P[(i + 1) % n]); p.quadraticCurveTo(P[i][0], P[i][1], m[0], m[1]); }
  p.closePath(); return p;
}
/** A blade from a half-width along its length (`hw(v)`, in the region's width), with a wavy margin. */
function blade(r: R, hw: (v: number) => number, n = 48, ripple = 0, rippleN = 9, v0 = 0) {
  const right: [number, number][] = [], left: [number, number][] = [];
  for (let i = 0; i <= n; i++) { const v = v0 + (1 - v0) * (i / n), w = Math.max(0, hw(v)) * (1 + ripple * Math.sin(v * rippleN * TAU)); right.push([w, v]); left.unshift([-w, v]); }
  return outline(r, [...right, ...left]);
}
function stroke(g: CanvasRenderingContext2D, style: string, width: number, pts: [number, number][]) {
  g.strokeStyle = style; g.lineWidth = width; g.lineCap = "round"; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) { const m = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]; g.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); }
  const l = pts[pts.length - 1]; g.lineTo(l[0], l[1]); g.stroke();
}
/** A vein from the midrib at `v` out to the margin, curving towards the tip; the points in pixels. */
function vein(r: R, v: number, side: number, reach: number, rise: number, bow = 0.3, n = 8): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k <= n; k++) { const t = k / n; out.push([X(r, side * reach * t), Y(r, v + rise * (t + bow * t * t - bow * t))]); }
  return out;
}

/* ---------- bending a leaf ---------- */
/**
 * A leaf blade `w` wide and `h` long, its texture the region `r` of a sheet `S` pixels square; the stalk joins at `attach` of its length
 * (0 at the foot of the blade), at the origin. The blade rises along +y and bows out towards +z by `arch`; `fold` creases it along the
 * midrib, `cup` curls its sides, `wave` ripples its margin.
 */
function leafGeo(S: number, r: R, w: number, h: number, o: Opt = {}) {
  const sx = o.sx ?? 6, sy = o.sy ?? 12, arch = o.arch ?? 0.6, fold = o.fold ?? 0.06, cup = o.cup ?? 0, wave = o.wave ?? 0, waves = o.waves ?? 5, twist = o.twist ?? 0, at = o.attach ?? 0;
  const P: number[] = [], UV: number[] = [], I: number[] = [], spine: THREE.Vector3[] = [], tan: THREE.Vector3[] = [];
  // the midrib: bending more and more towards the tip
  let y = 0, z = 0; const dl = h / sy;
  for (let j = 0; j <= sy; j++) { const t = j / sy, a = arch * Math.pow(t, 1.4); spine.push(new V(0, y, z)); tan.push(new V(0, Math.cos(a), Math.sin(a))); y += Math.cos(a) * dl; z += Math.sin(a) * dl; }
  const base = spine[Math.round(at * sy)].clone(), side = new V(), up = new V(), q = new THREE.Quaternion();
  const u0 = r.x / S, u1 = (r.x + r.w) / S, v0 = 1 - (r.y + r.h) / S, v1 = 1 - r.y / S;
  for (let j = 0; j <= sy; j++) {
    const t = j / sy; q.setFromAxisAngle(tan[j], twist * t); side.set(1, 0, 0).applyQuaternion(q); up.crossVectors(side, tan[j]).normalize().negate(); // up: the leaf's upper face
    for (let i = 0; i <= sx; i++) {
      const s = i / sx - 0.5, x = s * w, e = Math.abs(s) * 2, lift = fold * e * w * 0.5 + cup * e * e * w * 0.5 + wave * e * e * Math.sin(t * waves * TAU + (s > 0 ? 0 : 1.7)) * w * 0.5;
      P.push(spine[j].x + side.x * x + up.x * lift - base.x, spine[j].y + side.y * x + up.y * lift - base.y, spine[j].z + side.z * x + up.z * lift - base.z);
      UV.push(u0 + (s + 0.5) * (u1 - u0), v0 + t * (v1 - v0));
    }
  }
  for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) { const a = j * (sx + 1) + i, b = a + 1, c = a + sx + 1, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
  return g;
}

export async function makeJungle(kit: Kit, floor: number) {
  const { fancy } = kit, rnd = kit.dice(211), group = new THREE.Group(), many = fancy ? 1.5 : 0.5, S = fancy ? 2048 : 1024, U = S / 8;
  const reg = (i: number, j: number, w: number, h: number): R => ({ x: i * U, y: j * U, w: w * U, h: h * U });
  const A = { monstera: reg(0, 0, 4, 4), banana: reg(4, 0, 2, 4), alocasia: reg(6, 0, 2, 2), calathea: reg(6, 2, 1, 2), strelitzia: reg(7, 2, 1, 2), treefern: reg(0, 4, 2, 4), pothos: reg(2, 4, 1, 1), orchid: reg(2, 5, 1, 1), brom: reg(3, 4, 1, 2), fern: reg(2, 6, 1, 2), spathe: reg(3, 6, 1, 1), anthurium: reg(3, 7, 1, 1), leaflet: reg(4, 4, 1, 4), maranta: reg(5, 4, 1, 2), caladium: reg(6, 4, 2, 2), selag: reg(5, 6, 1, 2), begonia: reg(6, 6, 2, 2) };
  const { col, hi, c, h } = sheet(S);
  const px = U / 256; // pixels per pixel of a 256 unit, so that line widths stay true at either size
  /** Paint a leaf: its outline, filled with a colour that lightens towards the midrib, then veins drawn into both the colour and the relief. */
  const paint = (path: Path2D, r: R, fill: (g: CanvasRenderingContext2D) => void, relief: (g: CanvasRenderingContext2D) => void = () => {}) => {
    c.save(); c.clip(path); fill(c); c.restore();
    h.save(); h.clip(path); h.fillStyle = "rgb(150,150,150)"; h.fillRect(r.x, r.y, r.w, r.h); relief(h); h.restore();
  };
  const lin = (r: R, stops: [number, string][], across = false) => { const g = across ? c.createLinearGradient(r.x, 0, r.x + r.w, 0) : c.createLinearGradient(0, r.y + r.h, 0, r.y); for (const [t, s] of stops) g.addColorStop(t, s); return g; };
  const glowMid = (r: R, rgba: string, wide = 0.35) => { const g = c.createLinearGradient(r.x, 0, r.x + r.w, 0); g.addColorStop(0.5 - wide, "rgba(0,0,0,0)"); g.addColorStop(0.5, rgba); g.addColorStop(0.5 + wide, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(r.x, r.y, r.w, r.h); };
  const edgeDark = (path: Path2D, rgba: string, wd: number) => { c.save(); c.clip(path); c.strokeStyle = rgba; c.lineWidth = wd; c.stroke(path); c.restore(); };
  const holes = (fn: () => void) => { c.save(); c.globalCompositeOperation = "destination-out"; c.fillStyle = "#000"; fn(); c.restore(); };

  /* monstera: heart-shaped, cut from the margin in towards the midrib, with a row of holes beside it */
  { const r = A.monstera, path = blade(r, (v) => 0.47 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + v * 0.93)), 0.75) * (1 - 0.12 * v), 60, 0.006, 3);
    const cuts: { v: number; side: number }[] = []; for (let k = 0; k < 8; k++) for (const side of [-1, 1]) cuts.push({ v: 0.16 + k * 0.095 + (side > 0 ? 0.02 : 0), side });
    paint(path, r, (g) => { g.fillStyle = lin(r, [[0, "#17391f"], [0.5, "#1f4a26"], [1, "#2a5a2c"]]); g.fillRect(r.x, r.y, r.w, r.h); glowMid(r, "rgba(110,150,70,0.35)", 0.3);
      for (const { v, side } of cuts) stroke(g, "rgba(140,170,90,0.45)", 5 * px, vein(r, v - 0.03, side, 0.46, 0.2, 0.25));
      stroke(g, "rgba(190,205,130,0.85)", 13 * px, [[X(r, 0), Y(r, 0)], [X(r, 0.01), Y(r, 0.5)], [X(r, 0), Y(r, 0.98)]]); },
    (g) => { for (const { v, side } of cuts) stroke(g, "rgb(110,110,110)", 9 * px, vein(r, v - 0.03, side, 0.46, 0.2, 0.25)); stroke(g, "rgb(205,205,205)", 18 * px, [[X(r, 0), Y(r, 0)], [X(r, 0), Y(r, 0.98)]]); });
    edgeDark(path, "rgba(10,25,12,0.6)", 10 * px);
    holes(() => { for (const { v, side } of cuts) { if (v > 0.82) continue; const p = vein(r, v + 0.045, side, 0.5, 0.2, 0.25, 10), deep = 0.4 + 0.35 * Math.sin(v * 7); c.beginPath(); // a slit from the margin in, wider at the margin
        const k0 = Math.round(10 * deep); c.moveTo(p[10][0], p[10][1] - 9 * px); for (let k = 10; k >= k0; k--) c.lineTo(p[k][0], p[k][1] - (2 + 7 * (k - k0) / (10 - k0)) * px); for (let k = k0; k <= 10; k++) c.lineTo(p[k][0], p[k][1] + (2 + 7 * (k - k0) / (10 - k0)) * px); c.fill();
        if (v > 0.2 && v < 0.75) { const q = p[Math.max(1, Math.round(k0 * 0.45))]; c.beginPath(); c.ellipse(q[0], q[1], (16 + 10 * Math.sin(v * 9)) * px, 7 * px, side * -0.55, 0, TAU); c.fill(); } } // a hole near the midrib
      c.beginPath(); c.moveTo(X(r, 0), Y(r, 0.13)); c.lineTo(X(r, -0.07), Y(r, -0.01)); c.lineTo(X(r, 0.07), Y(r, -0.01)); c.fill(); }); } // the notch where the stalk joins

  /* banana: a long paddle, finely veined, torn from the margin along its veins, its edges a little dry */
  { const r = A.banana, path = blade(r, (v) => 0.46 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + v * 0.97)), 0.35), 64);
    paint(path, r, (g) => { g.fillStyle = lin(r, [[0, "#4c7a2c"], [0.6, "#5f8e34"], [1, "#6b9a3b"]]); g.fillRect(r.x, r.y, r.w, r.h);
      for (let v = 0.02; v < 0.98; v += 0.0065) for (const side of [-1, 1]) stroke(g, `rgba(${150 + Math.round(rnd() * 30)},190,110,0.22)`, 1.6 * px, vein(r, v, side, 0.47, 0.06, 0.1, 3));
      glowMid(r, "rgba(170,190,110,0.35)", 0.12); stroke(g, "rgba(220,226,170,0.95)", 20 * px, [[X(r, 0), Y(r, 0)], [X(r, 0), Y(r, 0.99)]]);
      for (let k = 0; k < 14; k++) { const v = 0.08 + rnd() * 0.85, side = rnd() < 0.5 ? -1 : 1; g.fillStyle = `rgba(${120 + rnd() * 40},${90 + rnd() * 30},40,${0.5 + rnd() * 0.3})`; g.beginPath(); g.ellipse(X(r, side * 0.44), Y(r, v), (8 + rnd() * 18) * px, (12 + rnd() * 40) * px, 0, 0, TAU); g.fill(); } }, // dry patches at the margin
    (g) => { stroke(g, "rgb(215,215,215)", 24 * px, [[X(r, 0), Y(r, 0)], [X(r, 0), Y(r, 0.99)]]); for (let v = 0.02; v < 0.98; v += 0.013) for (const side of [-1, 1]) stroke(g, "rgb(132,132,132)", 2.4 * px, vein(r, v, side, 0.47, 0.06, 0.1, 3)); });
    holes(() => { for (let k = 0; k < 16; k++) { const v = 0.06 + rnd() * 0.9, side = rnd() < 0.5 ? -1 : 1, deep = 0.25 + rnd() * 0.75, p = vein(r, v, side, 0.5, 0.06, 0.1, 8), k0 = Math.round(8 * (1 - deep));
      c.beginPath(); c.moveTo(p[8][0], p[8][1] - 3 * px); for (let i = 8; i >= k0; i--) c.lineTo(p[i][0], p[i][1] - 1.6 * px); for (let i = k0; i <= 8; i++) c.lineTo(p[i][0], p[i][1] + 1.6 * px); c.fill(); } }); }

  /* elephant ear: an arrowhead, so dark it is nearly black, with bold silver veins and a pale rim */
  { const r = A.alocasia, sc = (k: number) => 1 + 0.035 * Math.sin(k * 2.3);
    const pts: [number, number][] = [[0, 1], [0.14, 0.86], [0.28, 0.68], [0.4, 0.5], [0.44, 0.36], [0.42, 0.2], [0.36, 0.05], [0.28, 0.0], [0.17, 0.08], [0.06, 0.24], [0, 0.32]];
    const right = pts.map(([u, v], k) => [u * sc(k), v] as [number, number]), path = outline(r, [...right, ...right.slice(1, -1).reverse().map(([u, v]) => [-u, v] as [number, number])]);
    const veins = [0.38, 0.48, 0.58, 0.68, 0.78], silver = "rgba(205,222,196,0.85)";
    paint(path, r, (g) => { g.fillStyle = lin(r, [[0, "#1b412a"], [1, "#285636"]]); g.fillRect(r.x, r.y, r.w, r.h);
      for (const v of veins) for (const s of [-1, 1]) stroke(g, silver, 4 * px, vein(r, v - 0.06, s, 0.4, 0.18 - (v - 0.38) * 0.3, 0.35));
      for (const s of [-1, 1]) stroke(g, silver, 6 * px, [[X(r, 0), Y(r, 0.32)], [X(r, s * 0.14), Y(r, 0.2)], [X(r, s * 0.27), Y(r, 0.06)]]); // into the lobes
      stroke(g, silver, 9 * px, [[X(r, 0), Y(r, 0.32)], [X(r, 0), Y(r, 0.66)], [X(r, 0), Y(r, 0.99)]]); },
    (g) => { for (const v of veins) for (const s of [-1, 1]) stroke(g, "rgb(95,95,95)", 9 * px, vein(r, v - 0.06, s, 0.4, 0.18 - (v - 0.38) * 0.3, 0.35)); stroke(g, "rgb(95,95,95)", 12 * px, [[X(r, 0), Y(r, 0.32)], [X(r, 0), Y(r, 0.99)]]); });
    edgeDark(path, "rgba(190,210,180,0.7)", 4 * px); }

  /* calathea: round and pale, banded silver along every pair of veins */
  { const r = A.calathea, path = blade(r, (v) => 0.45 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + v * 0.96)), 0.6), 48);
    paint(path, r, (g) => { g.fillStyle = "#4f7c42"; g.fillRect(r.x, r.y, r.w, r.h);
      for (let v = 0.08; v < 0.95; v += 0.07) for (const s of [-1, 1]) { stroke(g, "rgba(170,196,150,0.42)", 12 * px, vein(r, v, s, 0.43, 0.1, 0.4)); stroke(g, "rgba(40,80,40,0.3)", 3 * px, vein(r, v + 0.032, s, 0.43, 0.1, 0.4)); }
      stroke(g, "rgba(205,220,170,0.9)", 6 * px, [[X(r, 0), Y(r, 0)], [X(r, 0), Y(r, 0.99)]]); },
    (g) => { for (let v = 0.08; v < 0.95; v += 0.07) for (const s of [-1, 1]) stroke(g, "rgb(110,110,110)", 4 * px, vein(r, v + 0.032, s, 0.43, 0.1, 0.4)); });
    edgeDark(path, "rgba(30,60,30,0.5)", 5 * px); }
  /* maranta: dark blotches either side of a red-veined midrib */
  { const r = A.maranta, path = blade(r, (v) => 0.42 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.95)), 0.55), 40);
    paint(path, r, (g) => { g.fillStyle = lin(r, [[0, "#6f9a55"], [1, "#8bb36a"]]); g.fillRect(r.x, r.y, r.w, r.h);
      for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { g.fillStyle = "rgba(48,62,34,0.85)"; g.beginPath(); g.ellipse(X(r, s * 0.2), Y(r, 0.15 + k * 0.13), 12 * px, 7 * px, s * 0.6, 0, TAU); g.fill(); }
      for (let v = 0.06; v < 0.95; v += 0.05) for (const s of [-1, 1]) stroke(g, "rgba(190,60,60,0.55)", 2 * px, vein(r, v, s, 0.4, 0.12, 0.3)); stroke(g, "rgba(200,70,60,0.9)", 4 * px, [[X(r, 0), Y(r, 0)], [X(r, 0), Y(r, 0.99)]]); }); }
  /* bird of paradise: an oblong, blue-green paddle with a pale midrib, a little torn */
  { const r = A.strelitzia, path = blade(r, (v) => 0.4 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.03 + v * 0.98)), 0.45), 48);
    paint(path, r, (g) => { g.fillStyle = lin(r, [[0, "#3c6650"], [1, "#4b765c"]]); g.fillRect(r.x, r.y, r.w, r.h); for (let v = 0.03; v < 0.97; v += 0.012) for (const s of [-1, 1]) stroke(g, "rgba(150,180,150,0.18)", 1.4 * px, vein(r, v, s, 0.4, 0.07, 0.1, 3));
      stroke(g, "rgba(225,220,170,0.95)", 7 * px, [[X(r, 0), Y(r, 0)], [X(r, 0), Y(r, 0.99)]]); }, (g) => stroke(g, "rgb(200,200,200)", 9 * px, [[X(r, 0), Y(r, 0)], [X(r, 0), Y(r, 0.99)]]));
    holes(() => { for (let k = 0; k < 5; k++) { const v = 0.2 + rnd() * 0.7, s = rnd() < 0.5 ? -1 : 1, p = vein(r, v, s, 0.45, 0.07, 0.1, 6); c.beginPath(); c.moveTo(p[6][0], p[6][1]); for (let i = 6; i >= 2; i--) c.lineTo(p[i][0], p[i][1] - 1.2 * px); for (let i = 2; i <= 6; i++) c.lineTo(p[i][0], p[i][1] + 1.2 * px); c.fill(); } }); }

  /* the frond of a tree fern: twice divided, every pinna fringed with its own little pinnules */
  { const r = A.treefern; c.save(); h.save();
    for (let k = 0; k < 30; k++) for (const s of [-1, 1]) {
      const t = (k + 0.5) / 30, v = 0.03 + t * 0.95, L = 0.48 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.92)), 0.9) * (1 - 0.25 * t), ang = 0.32 + 0.25 * t; // how far it reaches, and how it rises
      const ox = X(r, 0), oy = Y(r, v), ex = X(r, s * L), ey = oy - Math.tan(ang) * L * r.w, n = Math.max(4, Math.round(16 * L / 0.48)), green = 60 + Math.round(35 * t + rnd() * 18);
      const a = Math.atan2(ey - oy, ex - ox), nx = -Math.sin(a), ny = Math.cos(a), span = Math.hypot(ex - ox, ey - oy), wid = (0.6 + L * 1.6) * 9 * px;
      for (const g of [c, h]) { g.fillStyle = g === c ? `rgb(${44 + Math.round(rnd() * 14)},${88 + Math.round(green * 0.6)},${36 + Math.round(rnd() * 10)})` : "rgb(140,140,140)"; g.beginPath(); g.moveTo(ox, oy); // the pinna's own blade, under its pinnules
        for (let i = 0; i <= 8; i++) { const f = i / 8, w2 = wid * Math.sin(Math.PI * Math.min(1, 0.15 + f)) * (1 - f * 0.6); g.lineTo(ox + (ex - ox) * f + nx * w2, oy + (ey - oy) * f + ny * w2); }
        for (let i = 8; i >= 0; i--) { const f = i / 8, w2 = wid * Math.sin(Math.PI * Math.min(1, 0.15 + f)) * (1 - f * 0.6); g.lineTo(ox + (ex - ox) * f - nx * w2, oy + (ey - oy) * f - ny * w2); } g.fill(); }
      for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, x = ox + (ex - ox) * f, y = oy + (ey - oy) * f, len = (1 - f * 0.7) * 15 * px * (0.6 + L * 1.6);
        for (const e of [-1, 1]) { const b = a + e * 1.0; c.fillStyle = `rgb(${52 + Math.round(rnd() * 30)},${104 + green * 0.7 + Math.round(rnd() * 26)},${38 + Math.round(rnd() * 14)})`;
          c.beginPath(); c.ellipse(x + Math.cos(b) * len * 0.5, y + Math.sin(b) * len * 0.5, len * 0.58, len * 0.3, b, 0, TAU); c.fill(); h.fillStyle = "rgb(158,158,158)"; h.beginPath(); h.ellipse(x + Math.cos(b) * len * 0.5, y + Math.sin(b) * len * 0.5, len * 0.58, len * 0.3, b, 0, TAU); h.fill(); } }
      stroke(c, `rgb(${70 + green / 3},${90 + green},48)`, 2.6 * px, [[ox, oy], [(ox + ex) / 2, (oy + ey) / 2], [ex, ey]]); void span;
    }
    stroke(c, "#6a5a2e", 7 * px, [[X(r, 0), Y(r, 0)], [X(r, 0), Y(r, 0.6)], [X(r, 0), Y(r, 0.995)]]); stroke(h, "rgb(190,190,190)", 8 * px, [[X(r, 0), Y(r, 0)], [X(r, 0), Y(r, 0.995)]]); c.restore(); h.restore(); }
  /* a fern along the beds: once divided, toothed pinnae */
  { const r = A.fern; for (let k = 0; k < 34; k++) for (const s of [-1, 1]) {
      const t = (k + 0.5) / 34, v = 0.03 + t * 0.95, L = 0.45 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.93)), 0.7), ox = X(r, 0), oy = Y(r, v), a = -0.5 - 0.3 * t;
      c.fillStyle = `rgb(${60 + Math.round(rnd() * 30)},${118 + Math.round(t * 30 + rnd() * 25)},${42 + Math.round(rnd() * 14)})`; c.save(); c.translate(ox, oy); c.scale(s, 1); c.rotate(a + Math.PI / 2 - Math.PI / 2);
      c.beginPath(); c.moveTo(0, 0); const W = L * r.w; for (let i = 0; i <= 8; i++) { const f = i / 8; c.lineTo(W * f, -Math.tan(-a) * W * f - (6 + 3 * Math.sin(i * 2.7)) * px * (1 - f * 0.8)); } for (let i = 8; i >= 0; i--) { const f = i / 8; c.lineTo(W * f, -Math.tan(-a) * W * f + (5 + 2 * Math.sin(i * 3.1)) * px * (1 - f * 0.8)); } c.fill(); c.restore(); }
    stroke(c, "#5d7a32", 4 * px, [[X(r, 0), Y(r, 0)], [X(r, 0), Y(r, 0.995)]]); }
  /* selaginella: a lacy little fan */
  { const r = A.selag; for (let k = 0; k < 220; k++) { const t = rnd(), a = (rnd() - 0.5) * 1.6, d = Math.sqrt(t) * 0.48; c.fillStyle = `rgb(${70 + Math.round(rnd() * 40)},${130 + Math.round(rnd() * 40)},${50 + Math.round(rnd() * 20)})`; c.beginPath(); c.ellipse(X(r, Math.sin(a) * d), Y(r, Math.cos(a) * d * 1.9), 7 * px, 3.5 * px, a, 0, TAU); c.fill(); }
    stroke(c, "#4e6a2a", 2 * px, [[X(r, 0), Y(r, 0)], [X(r, 0), Y(r, 0.9)]]); }
  /* pothos: a heart, splashed with gold */
  { const r = A.pothos, path = outline(r, [[0, 0.98], [0.2, 0.85], [0.38, 0.62], [0.42, 0.38], [0.32, 0.12], [0.14, 0.04], [0, 0.14], [-0.14, 0.04], [-0.32, 0.12], [-0.42, 0.38], [-0.38, 0.62], [-0.2, 0.85]]);
    paint(path, r, (g) => { g.fillStyle = "#3c7a2e"; g.fillRect(r.x, r.y, r.w, r.h); for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(232,${210 + Math.round(rnd() * 30)},110,${0.4 + rnd() * 0.5})`; g.lineWidth = (2 + rnd() * 6) * px; const a = rnd() * TAU, x0 = X(r, (rnd() - 0.5) * 0.7), y0 = Y(r, 0.1 + rnd() * 0.8); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * 30 * px, y0 + Math.sin(a) * 30 * px); g.stroke(); }
      stroke(g, "rgba(200,220,140,0.8)", 4 * px, [[X(r, 0), Y(r, 0.14)], [X(r, 0), Y(r, 0.95)]]); }); }
  /* bromeliad: a strap, green at its tip and wine red at its heart, with bands of silver scurf */
  { const r = A.brom, path = blade(r, (v) => 0.34 * (1 - Math.pow(v, 3)) + 0.02, 32);
    paint(path, r, (g) => { g.fillStyle = lin(r, [[0, "#8c1e2c"], [0.35, "#a5333b"], [0.55, "#4f6a2f"], [1, "#5d7e36"]]); g.fillRect(r.x, r.y, r.w, r.h); for (let v = 0.05; v < 1; v += 0.05) { g.fillStyle = "rgba(210,215,200,0.18)"; g.fillRect(r.x, Y(r, v), r.w, 3 * px); } }); }
  /* orchid: a moth orchid, white with a magenta throat */
  { const r = A.orchid, cx = X(r, 0), cy = Y(r, 0.5), R0 = r.w * 0.46;
    const petal = (a: number, len: number, wd: number, colA: string) => { c.save(); c.translate(cx, cy); c.rotate(a); const g = c.createLinearGradient(0, 0, 0, -len); g.addColorStop(0, "#d24a9a"); g.addColorStop(0.3, colA); g.addColorStop(1, colA); c.fillStyle = g; c.beginPath(); c.ellipse(0, -len / 2, wd, len / 2, 0, 0, TAU); c.fill(); c.restore(); };
    for (const a of [0, 2.2, -2.2]) petal(a, R0 * 0.95, R0 * 0.24, "#f7eef4"); for (const s of [-1, 1]) petal(s * 1.25, R0 * 0.9, R0 * 0.42, "#fbf3f8");
    c.fillStyle = "#b8237a"; c.beginPath(); c.ellipse(cx, cy + R0 * 0.25, R0 * 0.2, R0 * 0.28, 0, 0, TAU); c.fill(); c.fillStyle = "#f2c94c"; c.beginPath(); c.arc(cx, cy, R0 * 0.07, 0, TAU); c.fill(); }
  /* anthurium: a glossy scarlet heart, and its leaf */
  for (const [r, a, b, vn] of [[A.spathe, "#a50f1f", "#d01a2c", "rgba(255,120,120,0.35)"], [A.anthurium, "#173d22", "#24572f", "rgba(160,200,120,0.5)"]] as [R, string, string, string][]) {
    const path = outline(r, [[0, 0.98], [0.22, 0.8], [0.4, 0.5], [0.4, 0.22], [0.25, 0.04], [0.08, 0.06], [0, 0.18], [-0.08, 0.06], [-0.25, 0.04], [-0.4, 0.22], [-0.4, 0.5], [-0.22, 0.8]]);
    paint(path, r, (g) => { g.fillStyle = lin(r, [[0, a], [1, b]]); g.fillRect(r.x, r.y, r.w, r.h); for (let v = 0.25; v < 0.9; v += 0.11) for (const s of [-1, 1]) stroke(g, vn, 2.5 * px, vein(r, v, s, 0.38, 0.22, 0.4)); stroke(g, vn, 3.5 * px, [[X(r, 0), Y(r, 0.18)], [X(r, 0), Y(r, 0.97)]]); },
      (g) => { for (let v = 0.25; v < 0.9; v += 0.11) for (const s of [-1, 1]) stroke(g, "rgb(105,105,105)", 4 * px, vein(r, v, s, 0.38, 0.22, 0.4)); });
  }
  /* a palm's leaflet: long, narrow, keeled */
  { const r = A.leaflet, path = blade(r, (v) => 0.42 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.02 + v)), 0.5) * (1 - 0.5 * v), 40);
    paint(path, r, (g) => { g.fillStyle = lin(r, [[0, "#3f6c2c"], [1, "#5a8a38"]]); g.fillRect(r.x, r.y, r.w, r.h); glowMid(r, "rgba(170,200,120,0.6)", 0.12); for (const u of [-0.25, 0.25]) stroke(g, "rgba(120,160,90,0.4)", 2 * px, [[X(r, u * 0.6), Y(r, 0)], [X(r, u * 0.3), Y(r, 0.9)]]); }, (g) => stroke(g, "rgb(200,200,200)", 10 * px, [[X(r, 0), Y(r, 0)], [X(r, 0), Y(r, 0.99)]])); }
  /* caladium and begonia: for the colour in the shade */
  { const r = A.caladium, path = outline(r, [[0, 1], [0.2, 0.8], [0.4, 0.5], [0.42, 0.25], [0.3, 0.04], [0.14, 0.08], [0, 0.26], [-0.14, 0.08], [-0.3, 0.04], [-0.42, 0.25], [-0.4, 0.5], [-0.2, 0.8]]);
    paint(path, r, (g) => { g.fillStyle = "#2f6a2e"; g.fillRect(r.x, r.y, r.w, r.h); const q = g.createRadialGradient(X(r, 0), Y(r, 0.4), 0, X(r, 0), Y(r, 0.4), r.w * 0.36); q.addColorStop(0, "rgba(232,120,150,1)"); q.addColorStop(0.65, "rgba(240,215,220,0.95)"); q.addColorStop(1, "rgba(240,230,230,0)"); g.fillStyle = q; g.fillRect(r.x, r.y, r.w, r.h);
      for (let v = 0.3; v < 0.9; v += 0.1) for (const s of [-1, 1]) stroke(g, "rgba(200,40,80,0.8)", 4 * px, vein(r, v, s, 0.4, 0.2, 0.35)); stroke(g, "rgba(200,40,80,0.9)", 6 * px, [[X(r, 0), Y(r, 0.26)], [X(r, 0), Y(r, 0.98)]]); }); }
  { const r = A.begonia, path = outline(r, [[0.05, 0.98], [0.3, 0.85], [0.46, 0.55], [0.4, 0.25], [0.2, 0.05], [0.0, 0.12], [-0.18, 0.05], [-0.36, 0.2], [-0.42, 0.45], [-0.3, 0.75], [-0.12, 0.92]]);
    paint(path, r, (g) => { g.fillStyle = "#3b2a3a"; g.fillRect(r.x, r.y, r.w, r.h); const q = g.createRadialGradient(X(r, 0), Y(r, 0.45), r.w * 0.08, X(r, 0), Y(r, 0.45), r.w * 0.34); q.addColorStop(0, "rgba(60,40,60,0)"); q.addColorStop(0.5, "rgba(190,200,205,0.85)"); q.addColorStop(0.8, "rgba(80,40,70,0)"); g.fillStyle = q; g.fillRect(r.x, r.y, r.w, r.h);
      for (let k = 0; k < 7; k++) { const a = -1.4 + k * 0.47; stroke(g, "rgba(150,30,70,0.7)", 4 * px, [[X(r, 0), Y(r, 0.12)], [X(r, Math.sin(a) * 0.4), Y(r, 0.12 + Math.cos(a) * 0.72)]]); } }); }
  await kit.rest(0);
  /* a little life over every leaf: blotches of lighter and darker green that no two leaves share */
  { const img = c.getImageData(0, 0, S, S), d = img.data, k = 1024 / S;
    for (let y = 0; y < S; y++) { if (y % 256 === 0) await kit.rest(0); for (let x = 0; x < S; x++) { const i = (y * S + x) * 4; if (d[i + 3] === 0) continue;
      const n = vnoise(x * 0.018 * k, y * 0.018 * k) * 0.55 + vnoise(x * 0.09 * k, y * 0.09 * k) * 0.3 + vnoise(x * 0.4 * k, y * 0.4 * k) * 0.15, f = 0.84 + 0.3 * n, warm = (vnoise(x * 0.006 * k + 9, y * 0.006 * k) - 0.5) * 18;
      d[i] = Math.min(255, d[i] * f + warm); d[i + 1] = Math.min(255, d[i + 1] * f); d[i + 2] = Math.min(255, d[i + 2] * f * 0.97); } }
    c.putImageData(img, 0, 0); spent(d); }
  // the relief, as the way each point faces
  const nrm = document.createElement("canvas"); nrm.width = nrm.height = S;
  { const src = h.getImageData(0, 0, S, S).data; hi.width = hi.height = 0; const n = nrm.getContext("2d")!, out = n.createImageData(S, S), o = out.data, k = 3.2 * (1024 / S) ** 0.5;
    for (let y = 0; y < S; y++) { if (y % 256 === 0) await kit.rest(0); for (let x = 0; x < S; x++) { const at = (a: number, b: number) => src[((Math.min(S - 1, Math.max(0, b)) * S + Math.min(S - 1, Math.max(0, a))) * 4)] / 255;
      const dx = (at(x - 1, y) - at(x + 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
      o[i] = (dx / l * 0.5 + 0.5) * 255; o[i + 1] = (dy / l * 0.5 + 0.5) * 255; o[i + 2] = (1 / l * 0.5 + 0.5) * 255; o[i + 3] = 255; } }
    n.putImageData(out, 0, 0); spent(src, o); }
  const map = new THREE.CanvasTexture(col), bump = new THREE.CanvasTexture(nrm);
  map.colorSpace = THREE.SRGBColorSpace; for (const t of [map, bump]) { t.anisotropy = fancy ? 8 : 2; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
  /** Leaves: glossy on top, the light coming a little through them. */
  const leafM = new THREE.MeshStandardMaterial({ map, normalMap: bump, normalScale: new THREE.Vector2(1.2, 1.2), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.42, metalness: 0, emissive: new THREE.Color(0.06, 0.08, 0.04), emissiveMap: map });
  leafM.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n  if (!gl_FrontFacing) gl_FragColor.rgb += diffuseColor.rgb * vec3(0.10, 0.13, 0.05);"); }; // seen from beneath, lit through
  const mattM = leafM.clone(); mattM.roughness = 0.7; mattM.onBeforeCompile = leafM.onBeforeCompile;

  /* fibres for the trunks of the tree ferns, moss for the soil */
  const fibre = kit.picture(fancy ? 512 : 256, (g, s) => { g.fillStyle = "#221710"; g.fillRect(0, 0, s, s); for (let k = 0; k < s * 9; k++) { const x = rnd() * s, y = rnd() * s, l = (0.02 + rnd() * 0.08) * s; g.strokeStyle = `rgba(${60 + rnd() * 70},${38 + rnd() * 34},${18 + rnd() * 16},${0.45 + rnd() * 0.5})`; g.lineWidth = 0.6 + rnd() * 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * l * 0.4, y + l); g.stroke(); } });
  fibre.wrapS = fibre.wrapT = THREE.RepeatWrapping;
  const moss = kit.picture(fancy ? 512 : 256, (g, s) => { g.fillStyle = "#3e5220"; g.fillRect(0, 0, s, s); for (let k = 0; k < s * 14; k++) { const x = rnd() * s, y = rnd() * s; g.fillStyle = `rgba(${60 + rnd() * 70},${90 + rnd() * 80},${20 + rnd() * 30},${0.5 + rnd() * 0.5})`; g.beginPath(); g.arc(x, y, 0.5 + rnd() * 2.2, 0, TAU); g.fill(); } for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(70,50,30,${0.2 + rnd() * 0.3})`; g.beginPath(); g.arc(rnd() * s, rnd() * s, 2 + rnd() * 8, 0, TAU); g.fill(); } });
  moss.wrapS = moss.wrapT = THREE.RepeatWrapping;
  const trunkM = new THREE.MeshStandardMaterial({ map: fibre, roughness: 1, normalScale: new THREE.Vector2(1, 1) }), mossM = new THREE.MeshStandardMaterial({ map: moss, roughness: 1 });
  const stemM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), flowerM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, side: THREE.DoubleSide });

  /* where things can grow */
  const clear = (u: number, v: number, r: number) => !GLASS_STANDS.some(([a, b]) => Math.hypot(a - u, b - v) < 0.6 + r) && (v < GLASS_BEDS.v0 || Math.abs(u) > GLASS_AISLE + 0.15 + r * 0.5) && Math.abs(u) < G.w / 2 - 0.25 && Math.abs(v) < G.d / 2 - 0.3 && !(v < GLASS_BEDS.v0 && v > GLASS_ROUND.v + GLASS_ROUND.r + 0.25 && Math.abs(u) < 2.2) && !(Math.abs(u) < 1.6 && v < GLASS_ROUND.v - GLASS_ROUND.r - 0.2 && v > -5.2);
  const inBed = (back = 0): [number, number] => { const s = rnd() < 0.5 ? -1 : 1, deep = Math.pow(rnd(), 1 - back * 0.7); return [s * (GLASS_AISLE + 0.25 + deep * (GLASS_BEDS.out - GLASS_AISLE - 0.3)), GLASS_BEDS.v0 + 0.15 + rnd() * (GLASS_BEDS.v1 - GLASS_BEDS.v0 - 0.3)]; };
  const inRound = (k = 0.9): [number, number] => { const a = rnd() * TAU, r = Math.sqrt(rnd()) * GLASS_ROUND.r * k; return [Math.sin(a) * r, GLASS_ROUND.v + Math.cos(a) * r]; };
  const anywhere = (): [number, number] => (rnd() < 0.86 ? inBed() : inRound());
  const soil = floor + 0.25, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], shadow = false) => { if (!list.length) return null; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; group.add(im); return im; };
  const place = (x: number, y: number, z: number, yaw: number, pitch: number, roll: number, s: number, sy = s) => m4.clone().compose(new V(x, y, z), q.clone().setFromEuler(e.set(pitch, yaw, roll, "YXZ")), new V(s, sy, s));
  /** Stems: tubes, coloured along their length. */
  const stems: THREE.BufferGeometry[] = [], cA = new THREE.Color(), cB = new THREE.Color();
  const tube = (pts: THREE.Vector3[], r0: number, r1: number, from: number | string, to: number | string, seg = 8, round = 6, rough = 0) => {
    const cv = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(cv, seg, 1, round), p = g.attributes.position, at = new V(), col = new Float32Array(p.count * 3); cA.set(from); cB.set(to);
    for (let a = 0; a <= seg; a++) { cv.getPointAt(a / seg, at); const r = r0 + (r1 - r0) * (a / seg), cc = cA.clone().lerp(cB, a / seg); for (let b = 0; b <= round; b++) { const k = a * (round + 1) + b, w = 1 + rough * (Math.sin(b * 2.7 + a * 1.9) * 0.5 + Math.sin(b * 5.1 - a) * 0.3); p.setXYZ(k, at.x + (p.getX(k) - at.x) * r * w, at.y + (p.getY(k) - at.y) * r * w, at.z + (p.getZ(k) - at.z) * r * w); cc.toArray(col, k * 3); } }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.deleteAttribute("uv"); g.computeVertexNormals(); stems.push(g); return cv;
  };
  /** A stalk that rises from `foot` and arches out to `tip`, and the direction it arrives in. */
  const stalk = (foot: THREE.Vector3, tip: THREE.Vector3, r0: number, r1: number, cl: number | string, c2: number | string, bow = 0.35) => { const mid = foot.clone().lerp(tip, 0.5); mid.y += foot.distanceTo(tip) * bow * 0.4; const midLow = foot.clone().lerp(mid, 0.5); midLow.y += 0.05; tube([foot, midLow, mid, tip], r0, r1, cl, c2, 10, 6); };
  const lists = new Map<string, { g: THREE.BufferGeometry; mat: THREE.Material; m: THREE.Matrix4[]; shadow: boolean }>();
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, mx: THREE.Matrix4, shadow = false) => { const key = g.uuid + mat.uuid; let l = lists.get(key); if (!l) lists.set(key, (l = { g, mat, m: [], shadow })); l.m.push(mx); };
  const turning: { g: THREE.BufferGeometry; mat: THREE.Material; list: Pose[]; near: number; im?: THREE.InstancedMesh }[] = [];
  const turner = (g: THREE.BufferGeometry, mat: THREE.Material, near: number) => { const t = { g, mat, list: [] as Pose[], near }; turning.push(t); return t.list; };
  const D = fancy ? 1 : 0.7; // finer bending on a computer

  /* tree ferns: fibrous trunks, a crown of long arching fronds, and new ones still curled like a violin's head */
  const frondG = [0.9, 1.2, 1.55].map((arch, i) => leafGeo(S, A.treefern, 0.8, 2.3, { arch, fold: 0.05, cup: -0.08, twist: (i - 1) * 0.25, sx: 4, sy: Math.round(16 * D) }));
  const trunks: THREE.BufferGeometry[] = [], croziers: THREE.BufferGeometry[] = [];
  const potSoil = (k: number) => floor + 0.65 * (GLASS_POTS[k][2] / 0.42), inPot = (k: number) => [GLASS_POTS[k][0], GLASS_POTS[k][1]] as [number, number];
  const ferns: [number, number, number, number?][] = [[0, GLASS_ROUND.v - 0.1, 3.5], [-0.7, GLASS_ROUND.v + 0.6, 2.3], [0.75, GLASS_ROUND.v - 0.55, 2.8], [-3.0, 5.3, 2.6], [3.0, 1.5, 3.0], [-3.1, -0.4, 2.1], [3.15, 4.5, 2.0], [-3.2, 2.5, 3.2], [...inPot(2), 2.6, potSoil(2)]];
  const deadM = mattM.clone(); deadM.emissive.setRGB(0.03, 0.02, 0.0); // the old fronds, dried to the brown of paper
  deadM.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n  diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.5, 0.42, 0.08))) * vec3(1.55, 1.0, 0.52);"); leafM.onBeforeCompile(sh, undefined as never); }; deadM.customProgramCacheKey = () => "dead-frond";
  const stubs: THREE.BufferGeometry[] = [];
  for (const [u, v, hgt, base0] of ferns) {
    const sl = base0 ?? soil, lean = new V((rnd() - 0.5) * 0.45, 0, (rnd() - 0.5) * 0.45), top = new V(u, sl + hgt, v).add(lean), pts = [new V(u, sl - 0.15, v), new V(u + lean.x * 0.25, sl + hgt * 0.35, v + lean.z * 0.25), new V(u + lean.x * 0.7, sl + hgt * 0.75, v + lean.z * 0.7), top];
    { const cv = new THREE.CatmullRomCurve3(pts), seg = Math.round(16 * D), round = fancy ? 14 : 9, g = new THREE.TubeGeometry(cv, seg, 1, round), p = g.attributes.position, uv = g.attributes.uv, at = new V();
      for (let a = 0; a <= seg; a++) { cv.getPointAt(a / seg, at); const t = a / seg, r = (0.2 - 0.06 * t) * (1 + 0.5 * Math.exp(-t * 9)); for (let b = 0; b <= round; b++) { const k = a * (round + 1) + b, w = 1 + 0.12 * Math.sin(b * 3.3 + a * 2.2) + 0.08 * Math.sin(b * 7.7 - a); p.setXYZ(k, at.x + (p.getX(k) - at.x) * r * w, at.y + (p.getY(k) - at.y) * r * w, at.z + (p.getZ(k) - at.z) * r * w); uv.setXY(k, (b / round) * 2, t * hgt * 1.4); } }
      g.computeVertexNormals(); trunks.push(g); }
    const n = Math.round((26 + rnd() * 10) * (fancy ? 1 : 0.65));
    for (let k = 0; k < n; k++) { const yaw = k * GOLD + rnd() * 0.2, ring = k / n, pitch = 0.35 + ring * 0.75 + rnd() * 0.25, s = (0.75 + rnd() * 0.4) * (1 - ring * 0.25) * (0.75 + hgt * 0.1); add(frondG[k % 3], mattM, place(top.x, top.y, top.z, yaw, pitch, (rnd() - 0.5) * 0.3, s), fancy); }
    for (let k = 0; k < (fancy ? 9 : 5); k++) add(frondG[k % 3], deadM, place(top.x, top.y - 0.12, top.z, k * GOLD + 0.7, 2.55 + rnd() * 0.35, (rnd() - 0.5) * 0.4, 0.55 + rnd() * 0.25)); // a skirt of old fronds hanging dead below the crown
    for (let k = 0; k < (fancy ? 26 : 12); k++) { const t = 0.55 + rnd() * 0.42, at = new THREE.CatmullRomCurve3(pts).getPointAt(t), a = rnd() * TAU, r0 = 0.15 + 0.06 * (1 - t), stub = new THREE.ConeGeometry(0.045, 0.16, 5).rotateX(Math.PI / 2 + 0.6).rotateY(a).translate(at.x + Math.sin(a) * r0, at.y, at.z + Math.cos(a) * r0); stub.deleteAttribute("uv"); const sc = new Float32Array(stub.attributes.position.count * 3); for (let j = 0; j < sc.length; j += 3) sc.set([0.2, 0.13, 0.08], j); stub.setAttribute("color", new THREE.BufferAttribute(sc, 3)); stubs.push(stub); } // the stubs of fronds long gone
    for (let k = 0; k < 2 + Math.floor(rnd() * 4); k++) { const a = rnd() * TAU, lean2 = 0.2 + rnd() * 0.3, len = 0.25 + rnd() * 0.45, base = top.clone().add(new V(Math.sin(a) * 0.06, 0.02, Math.cos(a) * 0.06)), pts2: THREE.Vector3[] = [];
      for (let i = 0; i <= 6; i++) { const t = i / 6; pts2.push(base.clone().add(new V(Math.sin(a) * lean2 * t * len, t * len, Math.cos(a) * lean2 * t * len))); }
      // the curl at its head: a spiral turning in on itself
      const end = pts2[6], dir = new V(Math.sin(a), 0, Math.cos(a)); for (let i = 1; i <= 10; i++) { const th = i * 0.55, rr = 0.07 * Math.pow(0.86, i); pts2.push(end.clone().addScaledVector(dir, Math.sin(th) * rr * 1.6).add(new V(0, 0.07 - Math.cos(th) * rr, 0))); }
      const cv = new THREE.CatmullRomCurve3(pts2), seg = fancy ? 28 : 16, round = 6, g = new THREE.TubeGeometry(cv, seg, 1, round), p = g.attributes.position, at = new V(), col = new Float32Array(p.count * 3);
      for (let i = 0; i <= seg; i++) { cv.getPointAt(i / seg, at); const t = i / seg, r = 0.022 * (1 - t * 0.55), cc = new THREE.Color().setRGB(0.36 + 0.2 * t, 0.42 + 0.1 * t, 0.16); for (let b = 0; b <= round; b++) { const kk = i * (round + 1) + b; p.setXYZ(kk, at.x + (p.getX(kk) - at.x) * r, at.y + (p.getY(kk) - at.y) * r, at.z + (p.getZ(kk) - at.z) * r); cc.toArray(col, kk * 3); } }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.deleteAttribute("uv"); croziers.push(g); }
  }
  { const m = new THREE.Mesh(mergeGeometries(trunks)!, trunkM); m.castShadow = m.receiveShadow = true; group.add(m); }
  if (croziers.length) stems.push(...croziers); stems.push(...stubs);

  /* bananas: a pseudostem of sheathing leaf bases, paddles torn by the wind, and on one of them a hanging bud and a hand of green fruit */
  const banG = [0.7, 1.05, 1.45].map((arch, i) => leafGeo(S, A.banana, 0.78, 2.0, { arch, fold: 0.08, cup: -0.05, wave: 0.04, waves: 3, twist: (i - 1) * 0.2, sx: 6, sy: Math.round(16 * D) }));
  const bananas: [number, number, number, number?][] = [[-3.05, 3.9, 2.4], [3.0, 3.1, 2.1], [...inPot(1), 2.3, potSoil(1)]];
  bananas.forEach(([u, v, hgt, base0], bi) => {
    const soil = base0 ?? floor + 0.25, foot = new V(u, soil - 0.1, v), top = new V(u + (rnd() - 0.5) * 0.2, soil + hgt, v + (rnd() - 0.5) * 0.2);
    tube([foot, foot.clone().lerp(top, 0.33), foot.clone().lerp(top, 0.66), top], 0.17, 0.11, "#5c7a3a", "#7f9a4a", 10, fancy ? 12 : 8, 0.06);
    for (let k = 0; k < 2; k++) { const a = rnd() * TAU, f2 = new V(u + Math.sin(a) * 0.3, soil - 0.1, v + Math.cos(a) * 0.3), t2 = f2.clone().add(new V((rnd() - 0.5) * 0.2, 0.7 + rnd() * 0.6, (rnd() - 0.5) * 0.2)); tube([f2, f2.clone().lerp(t2, 0.5), t2], 0.07, 0.05, "#5c7a3a", "#7f9a4a", 6, 8, 0.05); // pups
      for (let j = 0; j < 3; j++) add(banG[j], leafM, place(t2.x, t2.y, t2.z, rnd() * TAU, 0.2 + rnd() * 0.5, 0, 0.32 + rnd() * 0.15)); }
    const n = 7 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) { const yaw = k * GOLD, young = k >= n - 2, pitch = young ? 0.1 + rnd() * 0.2 : 0.75 + rnd() * 0.55, len = young ? 0.3 : 0.6 + rnd() * 0.45, tipP = top.clone().add(new V(Math.sin(yaw) * len * Math.sin(pitch + 0.3), len * Math.cos(pitch) * 0.6, Math.cos(yaw) * len * Math.sin(pitch + 0.3)));
      tube([top.clone().add(new V(0, -0.15, 0)), top.clone().lerp(tipP, 0.5).add(new V(0, 0.05, 0)), tipP], 0.045, 0.03, "#6b8a3e", "#8aa452", 6, 6);
      add(banG[k % 3], leafM, place(tipP.x, tipP.y, tipP.z, yaw, pitch, (rnd() - 0.5) * 0.25, (young ? 0.65 : 0.9 + rnd() * 0.3) * (hgt / 2.4)), fancy); }
    if (bi === 0) { // the inflorescence: a curving stalk, a hand of fruit, and the purple heart below
      const p0 = top.clone().add(new V(0, 0.1, 0)), p1 = p0.clone().add(new V(0.35, 0.15, 0.1)), p2 = p0.clone().add(new V(0.55, -0.5, 0.15)), p3 = p0.clone().add(new V(0.6, -1.1, 0.18));
      const cv = tube([p0, p1, p2, p3], 0.035, 0.03, "#6f8a3c", "#5e7a34", 10, 6), at = new V();
      for (let row = 0; row < 3; row++) { cv.getPointAt(0.45 + row * 0.12, at); for (let k = 0; k < 9; k++) { const a = -0.9 + k * 0.22, b = at.clone().add(new V(Math.sin(a) * 0.06, 0, Math.cos(a) * 0.06)); const t2 = b.clone().add(new V(Math.sin(a) * 0.05, 0.13, Math.cos(a) * 0.05 + 0.03)); tube([b, b.clone().lerp(t2, 0.5).add(new V(Math.sin(a) * 0.03, 0, 0)), t2], 0.018, 0.012, "#7f9a3a", "#9fb24a", 5, 6); } }
      const bud = new THREE.SphereGeometry(0.09, 12, 10).scale(1, 1.9, 1).translate(p3.x, p3.y - 0.12, p3.z), bc = new Float32Array(bud.attributes.position.count * 3); for (let i = 0; i < bc.length; i += 3) new THREE.Color("#5a1f3a").toArray(bc, i); bud.setAttribute("color", new THREE.BufferAttribute(bc, 3)); bud.deleteAttribute("uv"); stems.push(bud); }
  });

  /* monstera: leaves on long stalks out of a sprawling base, and aerial roots hanging down */
  const monG = [0.25, 0.45, 0.7].map((arch, i) => leafGeo(S, A.monstera, 0.85, 0.9, { arch, fold: 0.1, cup: -0.06, wave: 0.03, waves: 2, twist: (i - 1) * 0.15, attach: 0.1, sx: Math.round(10 * D), sy: Math.round(12 * D) }));
  for (const [u, v] of [[-2.9, 0.9], [3.1, 5.6], [-2.3, 4.6], [2.3, 2.3]] as [number, number][]) {
    const n = Math.round(9 + rnd() * 5);
    for (let k = 0; k < n; k++) { const a = k * GOLD + rnd() * 0.3, reach = 0.25 + rnd() * 0.65, hgt = 0.6 + rnd() * 1.1, foot = new V(u + Math.sin(a) * 0.12, soil, v + Math.cos(a) * 0.12), tip = new V(u + Math.sin(a) * reach, soil + hgt, v + Math.cos(a) * reach);
      stalk(foot, tip, 0.022, 0.016, "#3f6a30", "#557f3a", 0.5); add(monG[k % 3], leafM, place(tip.x, tip.y, tip.z, a + (rnd() - 0.5) * 0.5, 1.0 + rnd() * 0.45, (rnd() - 0.5) * 0.4, 0.7 + rnd() * 0.55), fancy); }
    for (let k = 0; k < 4; k++) { const a = rnd() * TAU, top2 = new V(u + Math.sin(a) * 0.3, soil + 0.6 + rnd() * 0.6, v + Math.cos(a) * 0.3); tube([top2, top2.clone().add(new V(0.05, -0.3, 0.03)), new V(top2.x + 0.08, soil - 0.05, top2.z + 0.05)], 0.008, 0.006, "#5a4630", "#3d2f20", 6, 4); }
  }

  /* elephant ears: upright on tall stalks, the blades hanging from them, turning to whoever comes */
  const aloG = leafGeo(S, A.alocasia, 0.7, 0.9, { arch: 0.35, fold: 0.06, cup: 0.04, wave: 0.03, waves: 3, attach: 0.3, sx: Math.round(8 * D), sy: Math.round(10 * D) }), alos = turner(aloG, leafM, 6.5);
  for (let i = 0; i < 7 * many + 2; i++) { const [u, v] = i % 3 === 2 ? inRound(0.75) : inBed(0.4); if (!clear(u, v, 0.35)) continue;
    const n = 4 + Math.floor(rnd() * 4), face = rnd() * TAU;
    for (let k = 0; k < n; k++) { const a = face + k * GOLD, reach = 0.15 + rnd() * 0.35, hgt = 0.7 + rnd() * 1.0, foot = new V(u, soil, v), tip = new V(u + Math.sin(a) * reach, soil + hgt, v + Math.cos(a) * reach);
      stalk(foot, tip, 0.024, 0.017, "#4a6a3a", "#6a8a4c", 0.25); alos.push({ p: tip, yaw: a, tilt: 1.15 + rnd() * 0.35, roll: (rnd() - 0.5) * 0.3, s: 0.7 + rnd() * 0.7, now: a, lift: 0 }); } }

  /* birds of paradise: paddles on long stalks, and their flowers like the heads of cranes */
  const strG = [0.25, 0.5].map((arch) => leafGeo(S, A.strelitzia, 0.32, 0.95, { arch, fold: 0.18, sx: 4, sy: Math.round(10 * D) }));
  const crane = (() => { // a green-grey boat-shaped spathe, three orange sepals standing up, and a blue tongue
    const parts: THREE.BufferGeometry[] = [], paint2 = (g: THREE.BufferGeometry, cl: string, c2?: string) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(cl), b = new THREE.Color(c2 ?? cl); let y0 = Infinity, y1 = -Infinity; for (let i = 0; i < p.count; i++) { y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); } for (let i = 0; i < p.count; i++) a.clone().lerp(b, (p.getY(i) - y0) / (y1 - y0 || 1)).toArray(col, i * 3); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.deleteAttribute("uv"); parts.push(g); };
    paint2(new THREE.ConeGeometry(0.035, 0.24, 8, 1, true).rotateZ(-Math.PI / 2).scale(1, 0.6, 1).translate(0.12, 0, 0), "#4f6a52", "#8a5a6a");
    for (let k = 0; k < 3; k++) { const g = new THREE.ConeGeometry(0.018, 0.2, 5).translate(0, 0.1, 0).rotateZ(-0.35 - k * 0.22).rotateY((k - 1) * 0.25).translate(0.06 + k * 0.02, 0.02, 0); paint2(g, "#f08a1c", "#ffb43a"); }
    paint2(new THREE.ConeGeometry(0.012, 0.16, 5).translate(0, 0.08, 0).rotateZ(-0.6).translate(0.1, 0.02, 0.012), "#2a3fb0", "#5a70e0");
    return mergeGeometries(parts)!; })(), cranes = turner(crane, flowerM, 6);
  for (const [u, v] of [[-3.15, 4.6], [3.15, 0.2], [2.9, 5.2]] as [number, number][]) {
    for (let k = 0; k < 10; k++) { const a = k * GOLD, reach = 0.1 + rnd() * 0.25, hgt = 0.8 + rnd() * 0.7, foot = new V(u, soil, v), tip = new V(u + Math.sin(a) * reach, soil + hgt, v + Math.cos(a) * reach); stalk(foot, tip, 0.015, 0.012, "#4c6a4a", "#5e7d58", 0.1); add(strG[k % 2], leafM, place(tip.x, tip.y, tip.z, a, 0.25 + rnd() * 0.45, 0, 0.85 + rnd() * 0.35)); }
    for (let k = 0; k < 3; k++) { const a = rnd() * TAU, tip = new V(u + Math.sin(a) * 0.2, soil + 1.0 + rnd() * 0.5, v + Math.cos(a) * 0.2); stalk(new V(u, soil, v), tip, 0.012, 0.01, "#4c6a4a", "#5e7d58", 0.05); cranes.push({ p: tip, yaw: a, tilt: 0, roll: 0, s: 1.4 + rnd() * 0.4, now: a, lift: 0 }); }
  }

  /* palms against the back: slender ringed trunks, and fronds of long leaflets drooping either side of the rib */
  const leafletG = leafGeo(S, A.leaflet, 0.07, 0.62, { arch: 0.9, fold: 0.25, sx: 2, sy: 6 }), ribs: THREE.BufferGeometry[] = [];
  for (const [k0, hgt] of [[0, 4.1], [3, 3.8]] as [number, number][]) {
    const [u, v] = inPot(k0), soil = potSoil(k0), top = new V(u - Math.sign(u) * 0.35, soil + hgt, v + (rnd() - 0.5) * 0.3); tube([new V(u, soil - 0.1, v), new V(u, soil + hgt * 0.5, v).lerp(top, 0.3), top], 0.07, 0.055, "#6b6253", "#857a62", 12, 10, 0.03);
    const n = fancy ? 11 : 8;
    for (let k = 0; k < n; k++) { const yaw = k * GOLD, up = 0.35 + rnd() * 0.5 - (k < 3 ? 0.3 : 0), len = 1.5 + rnd() * 0.6, pts: THREE.Vector3[] = [], dir = new V(Math.sin(yaw), 0, Math.cos(yaw));
      const under = (q: THREE.Vector3) => Math.abs(q.x) < G.w / 2 - 0.25 && Math.abs(q.z) < G.d / 2 - 0.25 && q.y < G.eave + (G.ridge - G.eave) * Math.sqrt(Math.max(0, 1 - (q.x / (G.w / 2)) ** 2)) - 0.3; // the rib, and the leaflets either side of it, under the glass
      for (let L = len, tries = 0; tries < 10; tries++, L *= 0.85) { pts.length = 0; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(top.clone().addScaledVector(dir, L * t * Math.cos(up * (1 - t * 1.6))).add(new V(0, L * (Math.sin(up) * t - 0.45 * t * t), 0))); } if (pts.every(under)) break; }
      const cv = tube(pts, 0.022, 0.006, "#5d7a38", "#6f8c42", 10, 5), at = new V(), ah = new V();
      const pairs = Math.round((fancy ? 30 : 18)); for (let i = 2; i < pairs; i++) { const t = i / pairs; cv.getPointAt(t, at); cv.getPointAt(Math.min(1, t + 0.02), ah); const fwd = Math.atan2(ah.x - at.x, ah.z - at.z); for (const s of [-1, 1]) add(leafletG, leafM, place(at.x, at.y, at.z, fwd + s * (1.05 - t * 0.3), 1.9 - t * 0.4, s * 0.5, 0.75 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.1)))); } }
  }

  /* calatheas and marantas along the fronts of the beds: low rosettes of patterned leaves */
  const calG = [leafGeo(S, A.calathea, 0.3, 0.42, { arch: 0.35, fold: 0.05, cup: 0.06, wave: 0.05, waves: 3, sx: 5, sy: 7 }), leafGeo(S, A.maranta, 0.14, 0.24, { arch: 0.5, fold: 0.05, sx: 3, sy: 5 })];
  for (let i = 0; i < 34 * many; i++) { const [u, v] = inBed(); const front = Math.abs(u) < GLASS_AISLE + 1.1; if (!front || !clear(u, v, 0.15)) continue; const kind = rnd() < 0.6 ? 0 : 1, n = kind ? 12 : 8 + Math.floor(rnd() * 5);
    for (let k = 0; k < n; k++) { const a = k * GOLD, reach = (kind ? 0.04 : 0.08) + rnd() * 0.08, tip = new V(u + Math.sin(a) * reach, soil + (kind ? 0.06 : 0.2) + rnd() * 0.18, v + Math.cos(a) * reach); if (!kind) stalk(new V(u, soil, v), tip, 0.007, 0.006, "#5a7a3a", "#6a8a44", 0.2); add(calG[kind], leafM, place(tip.x, tip.y, tip.z, a, (kind ? 0.9 : 0.55) + rnd() * 0.4, 0, (kind ? 0.9 : 0.75) + rnd() * 0.5)); } }

  /* anthuriums and caladiums: glossy hearts and scarlet spathes, pink and white leaves, for colour in the green */
  const antG = leafGeo(S, A.anthurium, 0.24, 0.34, { arch: 0.4, fold: 0.06, attach: 0.18, sx: 4, sy: 6 }), spG = leafGeo(S, A.spathe, 0.12, 0.15, { arch: -0.3, fold: 0.03, cup: 0.05, attach: 0.18, sx: 3, sy: 4 }), spathes = turner(spG, leafM, 5.5);
  const calaG = leafGeo(S, A.caladium, 0.3, 0.36, { arch: 0.3, fold: 0.04, attach: 0.26, sx: 5, sy: 6 }), begG = leafGeo(S, A.begonia, 0.22, 0.24, { arch: 0.2, fold: 0.02, attach: 0.12, sx: 4, sy: 4 });
  for (let i = 0; i < 16 * many + 4; i++) { const [u, v] = anywhere(); if (!clear(u, v, 0.15)) continue; const kind = i % 3;
    for (let k = 0; k < 6 + Math.floor(rnd() * 5); k++) { const a = k * GOLD + rnd(), reach = 0.08 + rnd() * 0.2, tip = new V(u + Math.sin(a) * reach, soil + 0.25 + rnd() * 0.45, v + Math.cos(a) * reach); stalk(new V(u, soil, v), tip, 0.008, 0.006, kind === 1 ? "#7a4a5a" : "#4a6a38", kind === 1 ? "#9a6070" : "#5e8044", 0.3);
      add(kind === 0 ? antG : kind === 1 ? calaG : begG, leafM, place(tip.x, tip.y, tip.z, a, 0.8 + rnd() * 0.5, (rnd() - 0.5) * 0.3, 0.8 + rnd() * 0.5)); }
    if (kind === 0) for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) { const a = rnd() * TAU, tip = new V(u + Math.sin(a) * 0.15, soil + 0.45 + rnd() * 0.35, v + Math.cos(a) * 0.15); stalk(new V(u, soil, v), tip, 0.005, 0.004, "#4a6a38", "#6a7a3a", 0.3); spathes.push({ p: tip, yaw: a, tilt: 0.55, roll: 0, s: 1 + rnd() * 0.4, now: a, lift: 0 });
      const sp = new THREE.ConeGeometry(0.008, 0.07, 6).translate(0, 0.035, 0).rotateX(0.5).rotateY(a).translate(tip.x, tip.y + 0.01, tip.z), sc = new Float32Array(sp.attributes.position.count * 3); for (let j = 0; j < sc.length; j += 3) new THREE.Color("#e8c84a").toArray(sc, j); sp.setAttribute("color", new THREE.BufferAttribute(sc, 3)); sp.deleteAttribute("uv"); stems.push(sp); }
  }

  /* ferns along every bed, low and thick, and selaginella over the soil between */
  const fernG = [1.0, 1.5].map((arch, i) => leafGeo(S, A.fern, 0.2, 0.75, { arch, fold: 0.05, twist: (i - 0.5) * 0.4, sx: 2, sy: Math.round(8 * D) })), selG = leafGeo(S, A.selag, 0.2, 0.22, { arch: 0.6, sx: 2, sy: 3 });
  const scans = await loadMeshes("scan-fern", true).catch(() => null), scanM = new THREE.MeshStandardMaterial({ map: kit.scan("scan-fern_col", true), side: THREE.DoubleSide, roughness: 0.6, color: new THREE.Color(1.45, 1.6, 1.15), alphaTest: 0.5 }), scanG = scans ? (["r0", "r1", "r2", "r3"].map((n) => scans.get(n)).filter((g) => !!g) as THREE.BufferGeometry[]) : [];
  for (const g of scanG) { g.computeBoundingBox(); const b = g.boundingBox!; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); } // each standing on its own root
  for (let i = 0; i < 120 * many; i++) { const [u, v] = anywhere(); if (!clear(u, v, 0.05)) continue;
    if (scanG.length && rnd() < 0.7) { add(scanG[i % scanG.length], scanM, place(u, soil - 0.02, v, rnd() * TAU, (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.1, 0.9 + rnd() * 0.7)); continue; } // a fern scanned from life
    const n = 9 + Math.floor(rnd() * 7); for (let k = 0; k < n; k++) add(fernG[k % 2], mattM, place(u + (rnd() - 0.5) * 0.06, soil, v + (rnd() - 0.5) * 0.06, k * GOLD + rnd() * 0.4, 0.35 + rnd() * 0.75, (rnd() - 0.5) * 0.3, 0.6 + rnd() * 0.65)); }
  for (let i = 0; i < 520 * many; i++) { const [u, v] = anywhere(); if (!clear(u, v, -0.05)) continue; add(selG, mattM, place(u, soil + 0.01, v, rnd() * TAU, 1.1 + rnd() * 0.3, 0, 0.6 + rnd() * 0.6)); }

  /* bromeliads in the beds and perched in the crowns and on the trunks, with orchids beside them */
  const bromG = [leafGeo(S, A.brom, 0.08, 0.42, { arch: 1.0, fold: 0.25, sx: 2, sy: 6 }), leafGeo(S, A.brom, 0.1, 0.55, { arch: 1.4, fold: 0.3, sx: 2, sy: 7 })];
  const brom = (at: THREE.Vector3, s: number) => { for (let k = 0; k < 18; k++) { const ring = k / 18; add(bromG[k % 2], leafM, place(at.x, at.y, at.z, k * GOLD, 0.15 + ring * 1.05, 0, s * (1.05 - ring * 0.4))); } const sp = new THREE.ConeGeometry(0.03 * s, 0.22 * s, 7).translate(at.x, at.y + 0.13 * s, at.z), sc = new Float32Array(sp.attributes.position.count * 3); for (let j = 0; j < sc.length; j += 3) new THREE.Color(j % 9 ? "#d4232f" : "#f2c230").toArray(sc, j); sp.setAttribute("color", new THREE.BufferAttribute(sc, 3)); sp.deleteAttribute("uv"); stems.push(sp); };
  for (let i = 0; i < 10 * many + 3; i++) { const [u, v] = inBed(0.3); if (clear(u, v, 0.15)) brom(new V(u, soil, v), 0.8 + rnd() * 0.5); }
  const orchidG = leafGeo(S, A.orchid, 0.09, 0.09, { arch: -0.2, cup: 0.15, sx: 3, sy: 3, attach: 0.5 }), orchidLeafG = leafGeo(S, A.anthurium, 0.09, 0.2, { arch: 0.5, fold: 0.1, sx: 2, sy: 4 });
  for (const [u, v, hgt] of ferns.slice(0, fancy ? 10 : 6)) { const at = new V(u, soil + hgt * (0.45 + rnd() * 0.3), v), out = rnd() * TAU, o = new V(Math.sin(out) * 0.2, 0, Math.cos(out) * 0.2);
    brom(at.clone().add(o), 0.5); // perched on the trunk
    const base = at.clone().add(o.clone().multiplyScalar(-1)).add(new V(0, 0.25, 0)), dir = new V(-Math.sin(out), 0, -Math.cos(out)), pts = [base, base.clone().addScaledVector(dir, 0.15).add(new V(0, 0.2, 0)), base.clone().addScaledVector(dir, 0.35).add(new V(0, 0.18, 0)), base.clone().addScaledVector(dir, 0.5).add(new V(0, 0.02, 0))];
    for (let k = 0; k < 3; k++) add(orchidLeafG, leafM, place(base.x, base.y - 0.05, base.z, out + Math.PI + (k - 1) * 0.8, 1.2, 0, 1));
    const cv = tube(pts, 0.004, 0.003, "#4a5a30", "#5a6a3a", 10, 4), p2 = new V(); for (let k = 0; k < 7; k++) { cv.getPointAt(0.35 + k * 0.09, p2); add(orchidG, flowerM, place(p2.x, p2.y - 0.02, p2.z, out + Math.PI + (rnd() - 0.5) * 0.6, 1.45, 0, 1)); } }

  /* pothos hanging from the ribs of the roof and climbing the uprights, its leaves crowding as it goes */
  const heartG = leafGeo(S, A.pothos, 0.16, 0.19, { arch: 0.35, fold: 0.06, attach: 0.1, sx: 3, sy: 4 }), W = G.w / 2, DD = G.d / 2, roofAt = (u: number) => G.eave + (G.ridge - G.eave) * Math.sqrt(Math.max(0, 1 - (u / W) ** 2));
  for (let i = 0; i < 38 * many; i++) {
    const u = (rnd() - 0.5) * (G.w - 1.4), v = -DD + 0.6 + rnd() * (G.d - 1.2), top = roofAt(u) - 0.05, long = 0.8 + rnd() * rnd() * (top - floor - 2.4), pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 7; k++) { const t = k / 7; pts.push(new V(u + Math.sin(t * 5 + i) * 0.08, top - long * t, v + Math.cos(t * 4 + i) * 0.08)); }
    const cv = tube(pts, 0.008, 0.005, "#5a7a3a", "#6a8a42", 12, 4), at = new V(), ah = new V();
    for (let k = 0; k < 9 * long; k++) { const t = Math.min(1, (k + rnd() * 0.6) / (9 * long)); cv.getPointAt(t, at); const a = rnd() * TAU; add(heartG, leafM, place(at.x + Math.sin(a) * 0.02, at.y, at.z + Math.cos(a) * 0.02, a, 2.1 + (rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.6, (0.8 + rnd() * 0.6) * (1.2 - t * 0.4))); }
  }
  for (let i = 0; i <= 13; i++) for (const s of [-1, 1]) {
    if (rnd() < 0.3) continue; const v = -DD + (i / 13) * G.d, x = s * (W - 0.08), hgt = G.sill + 0.5 + rnd() * (G.eave - G.sill), pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(new V(x - s * 0.04, soil + t * hgt, v + Math.sin(t * 9) * 0.06)); } const cv = tube(pts, 0.009, 0.006, "#5a7a3a", "#6a8a42", 12, 4), at = new V();
    for (let k = 0; k < 11 * hgt * many; k++) { const t = Math.pow(rnd(), 0.8); cv.getPointAt(t, at); add(heartG, leafM, place(at.x - s * 0.03, at.y, at.z + (rnd() - 0.5) * 0.12, -s * Math.PI / 2 + (rnd() - 0.5) * 1.0, 1.9 + (rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.5, 0.9 + rnd() * 0.5)); }
  }

  /* moss over the soil of the beds and the round bed, in low mounds */
  const mounds: THREE.BufferGeometry[] = [];
  for (const s2 of [-1, 1]) { const bw = GLASS_BEDS.out - GLASS_AISLE - 0.18, bl = GLASS_BEDS.v1 - GLASS_BEDS.v0 - 0.2, g = new THREE.PlaneGeometry(bw, bl, 1, 1).rotateX(-Math.PI / 2).translate(s2 * (GLASS_AISLE + 0.09 + bw / 2), soil + 0.028, (GLASS_BEDS.v0 + GLASS_BEDS.v1) / 2); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * bw * 1.6, uv.getY(k) * bl * 1.6); mounds.push(g); }
  { const g = new THREE.CircleGeometry(GLASS_ROUND.r - 0.02, 32).rotateX(-Math.PI / 2).translate(0, floor + 0.31, GLASS_ROUND.v), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 4, uv.getY(k) * 4); mounds.push(g); }
  for (let i = 0; i < 160 * many; i++) { const [u, v] = anywhere(); if (!clear(u, v, -0.1)) continue; const round = Math.hypot(u, v - GLASS_ROUND.v) < GLASS_ROUND.r, g = new THREE.SphereGeometry(0.08 + rnd() * 0.16, 9, 4, 0, TAU, 0, Math.PI / 2).scale(1.4, 0.2 + rnd() * 0.22, 1.1 + rnd() * 0.4).rotateY(rnd() * TAU).translate(u, (round ? floor + 0.31 : soil + 0.028) - 0.02, v); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 2, uv.getY(k) * 0.7); mounds.push(g); }
  { const m = new THREE.Mesh(mergeGeometries(mounds)!, mossM); m.receiveShadow = true; group.add(m); }

  /* lianas: woody ropes out of the beds, up the tree ferns' trunks and over to the roof, and down again in loops */
  for (const [u, v, hgt, base0] of ferns.slice(0, fancy ? 7 : 4)) {
    const sl = base0 ?? soil, side = u < 0 ? -1 : 1, a0 = rnd() * TAU, pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k++) { const t = k / 6, a = a0 + t * 4.5; pts.push(new V(u + Math.sin(a) * 0.23, sl - 0.05 + t * hgt * 0.92, v + Math.cos(a) * 0.23)); } // round the trunk
    const top = pts[pts.length - 1], far = new V(side * (W - 0.4) * (0.4 + rnd() * 0.5), roofAt(side * (W - 0.4) * 0.6) - 0.15, v + (rnd() - 0.5) * 2), sag = top.clone().lerp(far, 0.5); sag.y = Math.min(top.y, far.y) - 0.6 - rnd() * 0.7;
    pts.push(top.clone().lerp(sag, 0.5).add(new V(0, -0.2, 0)), sag, sag.clone().lerp(far, 0.6).add(new V(0, 0.15, 0)), far);
    const cv = tube(pts, 0.032, 0.016, "#4a3a26", "#5e4a2e", 34, 6, 0.25), at = new V();
    for (let k = 0; k < 14; k++) { cv.getPointAt(0.45 + rnd() * 0.55, at); add(heartG, leafM, place(at.x, at.y - 0.02, at.z, rnd() * TAU, 2.2 + (rnd() - 0.5) * 0.8, 0, 1.6 + rnd() * 0.8)); } // its own leaves, larger than the pothos'
    for (let k = 0; k < 3; k++) { cv.getPointAt(0.55 + rnd() * 0.4, at); const drop = 0.9 + rnd() * 1.6, d: THREE.Vector3[] = []; for (let j = 0; j <= 5; j++) d.push(new V(at.x + Math.sin(j + k) * 0.03, at.y - drop * (j / 5), at.z + Math.cos(j * 1.3) * 0.03)); tube(d, 0.006, 0.004, "#6b5a40", "#b9a27a", 8, 3); } // aerial roots let down from it
  }
  /* old man's beard: grey-green moss hanging in hanks from the roof and the crowns, to make the air look heavy */
  const beard = (at: THREE.Vector3, long: number) => { for (let k = 0; k < (fancy ? 9 : 5); k++) { const a = rnd() * TAU, o = rnd() * 0.12, l = long * (0.5 + rnd() * 0.5), d: THREE.Vector3[] = []; for (let j = 0; j <= 4; j++) { const t = j / 4; d.push(new V(at.x + Math.sin(a) * o * (1 + t) + Math.sin(t * 6 + k) * 0.025, at.y - l * t, at.z + Math.cos(a) * o * (1 + t) + Math.cos(t * 5 + k) * 0.025)); } tube(d, 0.007, 0.002, "#7d8a6a", "#a5ad8f", 6, 3); } };
  for (let i = 0; i < 26 * many; i++) { const u = (rnd() - 0.5) * (G.w - 1.2), v = -DD + 0.6 + rnd() * (G.d - 1.2); beard(new V(u, roofAt(u) - 0.04, v), 0.35 + rnd() * 0.8); }
  for (const [u, v, hgt, base0] of ferns) for (let k = 0; k < 2; k++) beard(new V(u + (rnd() - 0.5) * 0.5, (base0 ?? soil) + hgt - 0.05, v + (rnd() - 0.5) * 0.5), 0.25 + rnd() * 0.4);
  /* pitcher plants hanging from the ribs: each pitcher on its tendril, mottled red over green, its lid lifted */
  { const prof: THREE.Vector2[] = []; for (let k = 0; k <= 10; k++) { const t = k / 10; prof.push(new THREE.Vector2(0.012 + 0.04 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * (t < 0.7 ? 1 : 0.75) + (t > 0.9 ? 0.012 : 0), t * 0.2)); }
    const cup = new THREE.LatheGeometry(prof, 10), lid = new THREE.CircleGeometry(0.035, 10).rotateX(-1.0).translate(0, 0.215, -0.03), col = (g: THREE.BufferGeometry, f: (y: number) => [number, number, number]) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) c.set(f(p.getY(k)), k * 3); g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.deleteAttribute("uv"); return g; };
    const pitcher = mergeGeometries([col(cup.toNonIndexed(), (y) => { const t = y / 0.2; return [0.25 + 0.45 * t, 0.42 - 0.3 * t, 0.12]; }), col(lid.toNonIndexed(), () => [0.62, 0.16, 0.1])])!;
    for (let i = 0; i < 16 * many; i++) { const u = (rnd() < 0.5 ? -1 : 1) * (W - 0.5 - rnd() * 1.4), v = -DD + 0.8 + rnd() * (G.d - 1.6), top = roofAt(u) - 0.05, hang = 0.9 + rnd() * 1.3, d: THREE.Vector3[] = []; for (let j = 0; j <= 5; j++) d.push(new V(u + Math.sin(j * 1.7 + i) * 0.05, top - hang * (j / 5), v + Math.cos(j + i) * 0.05)); tube(d, 0.005, 0.004, "#5f7a33", "#7a5a2a", 8, 3);
      for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) { const t = 0.4 + rnd() * 0.6, y = top - hang * t - 0.05, a = rnd() * TAU; add(pitcher, flowerM, place(u + Math.sin(a) * 0.12, y - 0.2, v + Math.cos(a) * 0.12, rnd() * TAU, (rnd() - 0.5) * 0.25, (rnd() - 0.5) * 0.25, 0.8 + rnd() * 0.6)); add(bromG[0], leafM, place(u, y + 0.02, v, a + Math.PI, 1.1, 0, 0.7)); } }
  }
  /* a fallen log over the edge of the round bed, mossed over, with brackets of fungus and ferns along its back */
  { const L = 1.45, r0 = 0.15, a = -0.6, cx = -0.2, cz = GLASS_ROUND.v - 0.75, g = new THREE.CylinderGeometry(r0 * 0.85, r0, L, fancy ? 18 : 10, 6, false).rotateZ(Math.PI / 2).rotateY(a), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), w = 1 + 0.06 * Math.sin(x * 9 + z * 7) + 0.04 * Math.sin(y * 13); p.setXYZ(k, x * (Math.abs(x) > L * 0.45 ? 1 : 1), y * w, z * w); }
    g.translate(cx, floor + 0.31 + r0 * 0.7, cz); g.computeVertexNormals(); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 3, uv.getY(k) * 4); const log = new THREE.Mesh(g, mossM); log.castShadow = log.receiveShadow = true; group.add(log);
    const ax = new V(Math.cos(a), 0, -Math.sin(a)), brk = new THREE.SphereGeometry(1, 10, 3, 0, Math.PI, 0, Math.PI / 2).scale(1, 0.22, 1), bc = new Float32Array(brk.attributes.position.count * 3); for (let k = 0; k < bc.length; k += 3) { const y = brk.attributes.position.getY(k / 3); bc.set([0.78 - y * 0.4, 0.55 - y * 0.25, 0.3], k); } brk.setAttribute("color", new THREE.BufferAttribute(bc, 3)); brk.deleteAttribute("uv");
    for (let k = 0; k < 14; k++) { const t = (rnd() - 0.5) * L * 0.85, side = rnd() < 0.5 ? -1 : 1, s0 = 0.03 + rnd() * 0.05, at = new V(cx, floor + 0.31 + r0 * 0.7, cz).addScaledVector(ax, t); add(brk, flowerM, place(at.x + side * Math.sin(a) * r0 * 0.95, at.y + (rnd() - 0.3) * r0, at.z + side * Math.cos(a) * r0 * 0.95, a + (side > 0 ? 0 : Math.PI), 0, 0, s0)); }
    for (let k = 0; k < 7; k++) { const t = (rnd() - 0.5) * L * 0.8, at = new V(cx, floor + 0.31 + r0 * 1.6, cz).addScaledVector(ax, t); for (let j = 0; j < 6; j++) add(bromG[1], mattM, place(at.x, at.y, at.z, j * 1.05 + rnd(), 0.9 + rnd() * 0.4, 0, 0.45)); }
  }
  /* air plants: little silver rosettes along the lianas' backs and on the uprights */
  for (let i = 0; i < 24 * many; i++) { const s0 = rnd() < 0.5 ? -1 : 1, at = new V(s0 * (W - 0.12), G.sill + 0.4 + rnd() * (G.eave - G.sill), -DD + 0.5 + rnd() * (G.d - 1)); for (let j = 0; j < 9; j++) add(bromG[0], mattM, place(at.x, at.y, at.z, j * GOLD, 0.6 + (j / 9) * 0.9, 0, 0.32)); }

  /* everything planted many times over, and the stems */
  /* nothing grows through the glass: a leaf whose tip would reach the walls or the roof is made smaller, from where it is joined on, until it fits */
  const tips = new Map<string, { pts: THREE.Vector3[]; r: number }>(), tipOf = (g: THREE.BufferGeometry) => { let t = tips.get(g.uuid); if (!t) { const p = g.attributes.position, step = Math.max(1, Math.floor(p.count / 48)), pts: THREE.Vector3[] = []; let r = 0; for (let k = 0; k < p.count; k += step) { const w = new V().fromBufferAttribute(p, k); pts.push(w); r = Math.max(r, w.length()); } tips.set(g.uuid, (t = { pts, r })); } return t; }; // points over the whole leaf: an arching blade is highest in its middle, not at its tip
  const within = (q: THREE.Vector3, m = 0.08) => Math.abs(q.x) < W - m && Math.abs(q.z) < DD - m && q.y < roofAt(q.x) - m;
  const room = (q: THREE.Vector3) => Math.min(W - 0.08 - Math.abs(q.x), DD - 0.08 - Math.abs(q.z), roofAt(q.x) - 0.08 - q.y);
  const fit = (g: THREE.BufferGeometry, mx: THREE.Matrix4) => { const o = new V().setFromMatrixPosition(mx), t = tipOf(g), sc = new V().setFromMatrixScale(mx); if (!within(o, 0.02)) return 0.001; if (room(o) > t.r * Math.max(sc.x, sc.y, sc.z) + 0.05) return 1; // a leaf rooted in the glass itself is left out
    const ws = t.pts.map((q) => q.clone().applyMatrix4(mx)), ok = (f: number) => ws.every((q) => within(o.clone().lerp(q, f)));
    if (ok(1)) return 1; let lo = 0, hi = 1; for (let k = 0; k < 8; k++) { const f = (lo + hi) / 2; if (ok(f)) lo = f; else hi = f; } return Math.max(0.15, lo); };
  for (const l of lists.values()) for (let i = 0; i < l.m.length; i++) { const f = fit(l.g, l.m[i]); if (f < 1) l.m[i] = l.m[i].clone().multiply(new THREE.Matrix4().makeScale(f, f, f)); }
  for (const t of turning) for (const b of t.list) b.s *= fit(t.g, place(b.p.x, b.p.y, b.p.z, b.yaw, b.tilt, b.roll, b.s));
  for (const l of lists.values()) instanced(l.g, l.mat, l.m, l.shadow);
  for (const t of turning) { if (!t.list.length) continue; t.im = instanced(t.g, t.mat, t.list.map((b) => place(b.p.x, b.p.y, b.p.z, b.yaw, b.tilt, b.roll, b.s)), fancy)!; t.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); } // these move, so a phone keeps its own copy of where they are
  { const m = new THREE.Mesh(mergeGeometries(stems)!, stemM); m.castShadow = fancy; m.receiveShadow = true; group.add(m); }

  /* turning: each leaf and flower eases round towards whoever stands near, and back again when they go */
  const eye = new V();
  const turn = (t: (typeof turning)[number], k: number) => {
    const im = t.im; if (!im) return; let moved = false; const inHouse = Math.abs(eye.x) < W && Math.abs(eye.z) < DD; // only someone inside: through the steam they can't see who stands outside
    t.list.forEach((b, i) => {
      const dx = eye.x - b.p.x, dz = eye.z - b.p.z, d = Math.hypot(dx, dz), w = inHouse ? 1 - THREE.MathUtils.smoothstep(d, 1.5, t.near) : 0, want = w > 0 ? Math.atan2(dx, dz) : b.yaw, diff = Math.atan2(Math.sin(want - b.now), Math.cos(want - b.now)) * (w > 0 ? Math.min(1, w * 1.6) : 1);
      const lift = b.lift + (w - b.lift) * k; if (Math.abs(diff) < 0.002 && Math.abs(lift - b.lift) < 0.002) return;
      b.now += diff * k; b.lift = lift; const look = Math.atan2(eye.y - b.p.y, Math.max(0.3, d)); const mx = place(b.p.x, b.p.y, b.p.z, b.now, b.tilt * (1 - lift * 0.55) - lift * look * 0.4, b.roll * (1 - lift), b.s), f = fit(t.g, mx); im.setMatrixAt(i, f < 1 ? mx.multiply(new THREE.Matrix4().makeScale(f, f, f)) : mx); moved = true; // and turned, it still keeps inside the glass
    });
    if (moved) im.instanceMatrix.needsUpdate = true;
  };
  return {
    group,
    update(dt: number, camLocal: THREE.Vector3) { eye.copy(camLocal); const k = 1 - Math.exp(-dt * (kit.calm() ? 0.7 : 1.6)); for (const t of turning) turn(t, k); },
    wipe() { group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); for (const t of [map, bump, fibre, moss]) t.dispose(); for (const m of [leafM, mattM, deadM, trunkM, mossM, stemM, flowerM, scanM]) m.dispose(); for (const g of scanG) g.dispose(); group.removeFromParent(); },
  };
}
