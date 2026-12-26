/*
 * The studio: a whitewashed room with a great window to the north. On the easel a painting paints itself as somebody walks up to it, on the
 * table four colours wait to be mixed, along the wall hang the notes on how Ari works, and there is a radio with what Ari works to.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FAR_GROUND, groundLit } from "./baked";
import { ink, Lettering, picture } from "./lettering";
import { outOf, STUDIO } from "./places-map";
import type { Kit } from "./kit";
import type { Readable } from "./reader";
import { roofMat } from "./library";
import { NOTES, type PlaceData } from "./places-data";

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), V = THREE.Vector3;
const turned = (pts: [number, number][], n: number) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n);
/** Where the easel stands, the table with the palette, and the radio, in the room's own measure. */
const EASEL = { x: 0.1, z: -2.2 }, TABLE = { x: 2.75, z: -0.4 }, RADIO = { x: -2.5, z: -4.35 };
/** Phthalo blue, Indian yellow, Alizarin crimson, Titanium white: how much of red, green and blue light each throws back, and how strongly it stains. */
export const PAINTS: { name: string; back: [number, number, number]; stain: number }[] = [{ name: "Phthalo blue", back: [0.012, 0.075, 0.3], stain: 0.8 }, { name: "Indian yellow", back: [0.93, 0.55, 0.02], stain: 1 }, { name: "Alizarin crimson", back: [0.38, 0.018, 0.055], stain: 0.9 }, { name: "Titanium white", back: [0.95, 0.94, 0.9], stain: 1.6 }];
/** Paints stirred together, after Kubelka and Munk: what each takes in and throws back is added up, not the light itself, so that blue and yellow make green. */
export function stir(dabs: number[]): THREE.Color {
  const all = dabs.reduce((t, n, i) => t + n * PAINTS[i].stain, 0); if (!all) return new THREE.Color().setRGB(0.62, 0.36, 0.17);
  return new THREE.Color().setRGB(...([0, 1, 2].map((c) => { const q = dabs.reduce((t, n, i) => { const r = PAINTS[i].back[c]; return t + (n * PAINTS[i].stain * (1 - r) ** 2) / (2 * r); }, 0) / all; return 1 + q - Math.sqrt(q * q + 2 * q); }) as [number, number, number]));
}

/** A canvas that is painted in layers: `stage` from 0, bare linen, to 1, finished. */
function living(map: THREE.Texture, stage: { value: number }, wash: { value: THREE.Color }) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.62 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uStage = stage; s.uniforms.uWash = wash;
    s.fragmentShader = s.fragmentShader.replace("#include <map_pars_fragment>", `#include <map_pars_fragment>
      uniform float uStage; uniform vec3 uWash;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      /** Strokes of a brush: long one way, short the other, each layer with its own slant. */
      float stroke(vec2 u, float k, float fine) { float a = 0.5 + k * 1.1 + 0.9 * n2(u * 3.0 + k); mat2 r = mat2(cos(a), -sin(a), sin(a), cos(a)); vec2 p = r * u * fine; return 0.65 * n2(vec2(p.x * 0.35, p.y * 2.4) + k * 7.0) + 0.35 * n2(vec2(p.x * 0.9, p.y * 7.0) + k * 3.0); }
      float laid(vec2 u, float k) { return smoothstep(0.0, 0.22, uStage * 6.6 - k + 1.0 - 0.75 * stroke(u, k, 9.0) - 0.55 * n2(u * 2.3 + k * 5.0)); }
      vec3 soft(vec2 u, float lod, float off) { vec2 w = vec2(n2(u * 21.0 + lod), n2(u * 19.0 - lod)) - 0.5; return textureLod(map, clamp(u + w * off, 0.002, 0.998), lod).rgb; }
    `).replace("#include <map_fragment>", `{
      vec2 u = vMapUv, px = vec2(1.0) / vec2(textureSize(map, 0)); float weave = 0.93 + 0.07 * sin(u.x * 900.0) * sin(u.y * 900.0);
      vec3 c = vec3(0.70, 0.62, 0.48) * weave;
      c = mix(c, mix(uWash, c, 0.28) * (0.75 + 0.5 * stroke(u, 1.0, 6.0)), laid(u, 1.0));
      vec3 dx = textureLod(map, u + vec2(px.x * 4.0, 0.0), 2.0).rgb - textureLod(map, u - vec2(px.x * 4.0, 0.0), 2.0).rgb, dy = textureLod(map, u + vec2(0.0, px.y * 4.0), 2.0).rgb - textureLod(map, u - vec2(0.0, px.y * 4.0), 2.0).rgb;
      c = mix(c, uWash * 0.16, smoothstep(0.035, 0.14, length(dx) + length(dy)) * 0.85 * laid(u, 2.0));
      vec3 far = soft(u, 6.0, 0.10); float g = dot(far, vec3(0.3, 0.5, 0.2)); far = mix(vec3(g), far, 0.6) * (0.55 + 0.9 * floor(sqrt(g) * 5.0 + 0.5) / 5.0) * 1.1; c = mix(c, far * (0.85 + 0.3 * stroke(u, 3.0, 7.0)), laid(u, 3.0));
      c = mix(c, soft(u, 4.3, 0.045) * (0.86 + 0.28 * stroke(u, 4.0, 12.0)), laid(u, 4.0));
      vec3 near = soft(u, 2.4, 0.012); c = mix(c, mix(vec3(dot(near, vec3(0.3, 0.5, 0.2))), near, 1.18) * (0.93 + 0.14 * stroke(u, 5.0, 20.0)), laid(u, 5.0));
      c = mix(c, texture2D(map, u).rgb, laid(u, 6.0));
      diffuseColor.rgb *= c;
    }`);
  };
  m.customProgramCacheKey = () => "living"; return m;
}

export function makeStudio(to: THREE.Object3D, kit: Kit, data: PlaceData) {
  const { mats, nm, fancy } = kit, T = STUDIO, F = T.up, W = T.w / 2, D = T.d / 2, K = T.wall, all = new THREE.Group(), loose = new THREE.Group();
  for (const g of [all, loose]) { g.position.set(T.x, T.y, T.z); g.rotation.y = T.turn; to.add(g); g.updateMatrixWorld(true); } all.userData.area = "studio";
  const planks = (n: string, c: [number, number, number]) => nm(n, new THREE.MeshStandardMaterial({ map: kit.scan("old_planks_02_col", true), color: new THREE.Color(...c), roughness: 0.85 })), timber = planks("timber", [1.9, 1.75, 1.6]), oak = planks("oak", [2.2, 1.7, 1.2]), blue = kit.surface(nm("teal", new THREE.MeshStandardMaterial({ color: 0x7199a6, roughness: 0.9 })), "plaster"), roof = roofMat(kit);
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, turn = 0, g: THREE.Object3D = all) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.y = turn; g.add(q); return q; };
  const wall = (ax: number, az: number, bx: number, bz: number, r: number) => { const [a, b] = [outOf(T, ax, az), outOf(T, bx, bz)]; kit.segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r }); };
  const top = (x: number) => T.low + ((T.high - T.low) * (x + W)) / T.w;

  /* walls: low to the south, high to the north, where the window is */
  put(box(T.w + 0.5, 0.7, T.d + 0.5), mats.stone, 0, F - 0.37); { const g = box(T.w - 2 * K, 0.02, T.d - 2 * K), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 4, u.getY(i) * 5); put(g, oak, 0, F - 0.005); }
  put(box(K, T.low, T.d), mats.whitewash, -W + K / 2, F + T.low / 2);
  const side = (hole: THREE.Path | null, eye: boolean) => { const s = new THREE.Shape(); s.moveTo(-W + K, 0); s.lineTo(W - K, 0); s.lineTo(W - K, top(W - K)); s.lineTo(-W + K, top(-W + K)); s.closePath(); if (hole) s.holes.push(hole); if (eye) { const c = new THREE.Path(); c.absarc(0, 3.32, 0.3, 0, 6.2832, true); s.holes.push(c); } return new THREE.ExtrudeGeometry(s, { depth: K, bevelEnabled: false, curveSegments: 20 }); };
  const door = new THREE.Path(); door.moveTo(-0.8, 0.001); door.lineTo(-0.8, 1.75); door.absarc(0, 1.75, 0.8, Math.PI, 0, true); door.lineTo(0.8, 0.001); door.closePath(); put(side(door, true), mats.whitewash, 0, F, D - K); put(side(null, false), mats.whitewash, 0, F, -D);
  put(kit.arched(0, 0, 0.1, 1.6, 2.55, 0.14), mats.stone, 0, F, D - 0.03); put(new THREE.TorusGeometry(0.33, 0.05, 8, 28), mats.stone, 0, F + 3.32, D); put(box(1.6, 0.06, K + 0.1), mats.stone, 0, F - 0.02, D - K / 2); put(box(2.2, 0.14, 0.8), mats.stone, 0, 0.05, D + 0.5);
  for (const e of [-1, 1]) { const g = new THREE.Group(); g.position.set(e * 0.8, F + 0.02, D - K - 0.02); g.rotation.y = -e * 1.95; all.add(g); const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(-e * 0.78, 0); s.lineTo(-e * 0.78, 2.5); s.absarc(-e * 0.8, 1.75, 0.78, Math.PI / 2, e > 0 ? 0 : Math.PI, e > 0); s.closePath(); put(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 12 }), blue, 0, 0, 0, 0, g); for (const y of [0.4, 1.45]) put(box(0.66, 0.1, 0.08), blue, -e * 0.39, y, 0.025, 0, g); }
  { // the great window: three by five panes in oak
    const w = 6, y0 = 0.95, y1 = 4.05, z0 = -0.7, s = new THREE.Shape(); s.moveTo(-D, 0); s.lineTo(D, 0); s.lineTo(D, T.high); s.lineTo(-D, T.high); s.closePath(); const h = new THREE.Path(); h.moveTo(z0 - w / 2, y0); h.lineTo(z0 - w / 2, y1); h.lineTo(z0 + w / 2, y1); h.lineTo(z0 + w / 2, y0); h.closePath(); s.holes.push(h);
    put(new THREE.ExtrudeGeometry(s, { depth: K, bevelEnabled: false }).rotateY(-Math.PI / 2), mats.whitewash, W, F); // its shape's x runs along the room's z
    for (let i = 0; i <= 5; i++) put(box(i % 5 ? 0.05 : 0.1, y1 - y0, i % 5 ? 0.06 : 0.1), timber, W - K / 2, F + (y0 + y1) / 2, z0 - w / 2 + (i * w) / 5); for (let j = 0; j <= 3; j++) put(box(j % 3 ? 0.05 : 0.1, j % 3 ? 0.05 : 0.1, w), timber, W - K / 2, F + y0 + (j * (y1 - y0)) / 3, z0);
    put(box(K + 0.34, 0.07, w + 0.3), mats.stone, W - K / 2, F + y0 - 0.03, z0);
    put(new THREE.PlaneGeometry(w, y1 - y0), nm("northlight", new THREE.MeshBasicMaterial()), W - K - 0.06, F + (y0 + y1) / 2, z0, -Math.PI / 2).visible = false; // Blender only: daylight coming in at the window
  }
  { // the roof, tiled above, beams and boards below
    const lo = -W - 0.55, hi = W + 0.45, z = D + 0.4, slope = Math.atan2(T.high - T.low, T.w), long = (hi - lo) / Math.cos(slope), y = F + top((lo + hi) / 2) + 0.1, g = new THREE.PlaneGeometry(2 * z, long), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) * 2 * z) / 2.1, (u.getY(i) * long) / 2.1); g.rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).rotateZ(slope); put(g, roof, (lo + hi) / 2, y + 0.06); // eaves to the south
    put(box(long, 0.05, 2 * z).rotateZ(slope), timber, (lo + hi) / 2, y); for (let i = 0; i < 7; i++) put(box(T.w - 0.1, 0.2, 0.13).rotateZ(slope), timber, 0, F + top(0) - 0.06, -D + 0.7 + (i * (T.d - 1.4)) / 6);
  }
  { // outside: a foot of red plaster, buttresses with blind arches between them along the low wall, a bench by the door and two jars
    const rose = nm("rosestone", new THREE.MeshStandardMaterial({ color: 0xb4604c, roughness: 0.85 })), foot = 0.5, trim = (w: number, h: number, x: number, z: number, turn: number) => put(kit.arched(0, 0, 0.05, w, h, 0.07), rose, x, F + foot, z, turn);
    put(box(0.05, foot, T.d + 0.1), rose, -W - 0.025, F + foot / 2, 0); put(box(T.w + 0.1, foot, 0.05), rose, 0, F + foot / 2, -D - 0.025); put(box(0.05, foot, T.d + 0.1), rose, W + 0.025, F + foot / 2, 0); for (const e of [-1, 1]) put(box(W - 0.94, foot, 0.05), rose, e * (0.94 + (W - 0.94) / 2), F + foot / 2, D + 0.025);
    const bay = T.d / 4; for (let i = 0; i <= 4; i++) { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.42, 0); s.lineTo(0.36, 1.7); s.lineTo(0, T.low - 0.35); s.closePath(); const z = THREE.MathUtils.clamp(-D + i * bay, -D + 0.24, D - 0.24); put(new THREE.ExtrudeGeometry(s, { depth: 0.44, bevelEnabled: false }).translate(0, 0, -0.22), mats.whitewash, -W, F, z, Math.PI); }
    for (let i = 0; i < 4; i++) trim(1.25, 1.85, -W, -D + (i + 0.5) * bay, -Math.PI / 2); for (const x of [-2.3, 0, 2.3]) trim(1.35, x > 1 ? 2.6 : x < -1 ? 1.95 : 2.3, x, -D, Math.PI);
    put(box(1.5, 0.09, 0.42), mats.stone, -2.45, F + 0.44, D + 0.42); for (const e of [-1, 1]) put(box(0.16, 0.6, 0.36), mats.stone, -2.45 + e * 0.55, F + 0.1, D + 0.42); wall(-3.1, D + 0.42, -1.8, D + 0.42, 0.25);
    for (const [x, z, k] of [[1.75, 0.5, 1], [2.45, 0.42, 0.72]]) { put(turned([[0, 0], [0.17 * k, 0], [0.27 * k, 0.2 * k], [0.29 * k, 0.4 * k], [0.2 * k, 0.6 * k], [0.15 * k, 0.68 * k], [0.19 * k, 0.74 * k], [0.16 * k, 0.75 * k], [0.12 * k, 0.68 * k], [0.05, 0.5 * k], [0, 0.5 * k]], 22), rose, x, 0.0, D + z); const p = outOf(T, x, D + z); kit.circs.push({ x: p[0], z: p[1], r: 0.3 * k }); }
  }
  { // a shelf on the end wall, with jars of colour
    put(box(2.6, 0.045, 0.26), oak, -0.2, F + 2.55, -D + K + 0.14); for (const x of [-1.3, 0.9]) put(box(0.05, 0.22, 0.2), oak, x, F + 2.42, -D + K + 0.12);
  }
  wall(-W + K / 2, -D, -W + K / 2, D, 0.22); wall(W - K / 2, -D, W - K / 2, D, 0.22); wall(-W, -D + K / 2, W, -D + K / 2, 0.22); for (const e of [-1, 1]) wall(e * W, D - K / 2, e * 0.98, D - K / 2, 0.2);

  /* the easel and its canvas */
  const work = data.canvas, cw = work.w, ch = work.h, sill = 0.62;
  { const y1 = F + sill + ch + 0.35; for (const e of [-1, 1]) { put(box(0.075, y1 - F, 0.09), oak, EASEL.x + e * 0.34, F + (y1 - F) / 2, EASEL.z - 0.1); put(box(0.09, 0.1, 1.0), oak, EASEL.x + e * 0.34, F + 0.06, EASEL.z - 0.16); } put(box(1.5, 0.09, 0.16), oak, EASEL.x, F + sill - 0.05, EASEL.z - 0.02); put(box(0.8, 0.07, 0.08), oak, EASEL.x, F + 0.32, EASEL.z - 0.1); put(box(0.8, 0.08, 0.08), oak, EASEL.x, y1 - 0.12, EASEL.z - 0.1); put(box(cw, ch, 0.035), mats.whitewash, EASEL.x, F + sill + ch / 2, EASEL.z - 0.02); wall(EASEL.x - cw / 2, EASEL.z, EASEL.x + cw / 2, EASEL.z, 0.3); }
  /* the table with its glass palette, tubes, brushes in a jar; a stool; canvases with their faces to the wall */
  put(box(0.85, 0.06, 1.7), oak, TABLE.x, F + 0.88, TABLE.z); for (const e of [-1, 1]) for (const f of [-1, 1]) put(box(0.07, 0.86, 0.07), oak, TABLE.x + e * 0.35, F + 0.43, TABLE.z + f * 0.77); put(box(0.76, 0.04, 1.6), oak, TABLE.x, F + 0.25, TABLE.z); put(box(0.56, 0.012, 0.8), mats.marble, TABLE.x - 0.06, F + 0.917, TABLE.z + 0.2); wall(TABLE.x, TABLE.z - 0.6, TABLE.x, TABLE.z + 0.6, 0.45);
  put(turned([[0.19, 0.62], [0.2, 0.6], [0.2, 0.57], [0, 0.57]].reverse() as [number, number][], 24), oak, 1.35, F, -0.9); put(turned([[0, 0.64], [0.19, 0.63], [0.2, 0.6]].reverse() as [number, number][], 24), oak, 1.35, F, -0.9); for (let i = 0; i < 3; i++) { const a = i * 2.094; put(box(0.04, 0.6, 0.04).rotateX(0.16), oak, 1.35 + Math.sin(a) * 0.13, F + 0.29, -0.9 + Math.cos(a) * 0.13, a + Math.PI); } { const p = outOf(T, 1.35, -0.9); kit.circs.push({ x: p[0], z: p[1], r: 0.24 }); }
  ([[-1.4, 1.25, 1.5, 0.14], [-0.9, 0.95, 1.2, 0.2], [2.5, 1.5, 1.1, 0.16], [2.75, 0.8, 0.95, 0.24]] as const).forEach(([x, w, h, lean]) => { const g = new THREE.Group(); g.position.set(x, F, -D + K + 0.08 + Math.sin(lean) * h); g.rotation.x = -lean; all.add(g); put(box(w, h, 0.012), mats.whitewash, 0, h / 2, -0.02, 0, g); for (const e of [-1, 1]) { put(box(w, 0.05, 0.03), timber, 0, h / 2 + e * (h / 2 - 0.025), 0, 0, g); put(box(0.05, h, 0.03), timber, e * (w / 2 - 0.025), h / 2, 0, 0, g); } put(box(w, 0.04, 0.025), timber, 0, h / 2, 0, 0, g); });
  put(box(0.95, 0.72, 0.42), oak, RADIO.x, F + 0.36, RADIO.z + 0.02); wall(RADIO.x - 0.4, RADIO.z, RADIO.x + 0.4, RADIO.z, 0.3); put(box(0.52, 0.3, 0.2), timber, RADIO.x, F + 0.87, RADIO.z); 
  kit.shadowed(all);

  const lit = (m: THREE.MeshStandardMaterial, open = 0.62) => groundLit(m, FAR_GROUND, open), wash = { value: stir([0, 0, 0, 0]) }, stage = { value: 0 }, paint = (c: THREE.Color) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.28 }); m.color = c; return lit(m, 0.8); };
  const dollop = (s: number) => { const g = new THREE.SphereGeometry(s, 20, 10, 0, 6.2832, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + 0.16 * Math.sin(a * 3) + 0.1 * Math.sin(a * 7 + 1); p.setXYZ(i, p.getX(i) * k, p.getY(i) * (0.5 + 0.16 * Math.sin(a * 2 + p.getY(i) * 60)), p.getZ(i) * k); } g.computeVertexNormals(); return g; };
  PAINTS.forEach((p, i) => { const c = new THREE.Color().setRGB(...p.back), z = TABLE.z - 0.12 + i * 0.21; put(dollop(0.045), paint(c), TABLE.x + 0.12, F + 0.923, z, i, loose); const tube = put(mergeGeometries([new THREE.CylinderGeometry(0.018, 0.02, 0.11, 12).rotateZ(Math.PI / 2), new THREE.CylinderGeometry(0.009, 0.009, 0.025, 8).rotateZ(Math.PI / 2).translate(-0.066, 0, 0)])!, paint(c), TABLE.x + 0.32, F + 0.93, z, 0.2 - i * 0.13, loose); tube.scale.y = 0.7; });
  put(dollop(0.085), (() => { const m = paint(wash.value); return m; })(), TABLE.x - 0.17, F + 0.923, TABLE.z + 0.2, 0.6, loose);
  { const jar = put(turned([[0, 0], [0.05, 0], [0.055, 0.02], [0.055, 0.13], [0.05, 0.13], [0.05, 0.03], [0, 0.03]], 20), lit(new THREE.MeshStandardMaterial({ color: 0x7f9aa0, roughness: 0.25 })), TABLE.x + 0.1, F + 0.91, TABLE.z - 0.6, 0, loose), stick: THREE.BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const a = i * 2.4; stick.push(new THREE.CylinderGeometry(0.006, 0.004, 0.3, 6).translate(0, 0.17, 0).rotateX(0.18).rotateY(a)); } put(mergeGeometries(stick)!, lit(new THREE.MeshStandardMaterial({ color: 0xb98a4e, roughness: 0.6 })), 0, 0, 0, 0, jar); }
  { // jars of pigment on the shelf
    const P: THREE.BufferGeometry[] = [], r = kit.dice(41); for (let i = 0; i < 13; i++) { const c = stir([[3, 0, 0, 1], [0, 3, 0, 1], [0, 0, 3, 1], [0, 1, 2, 1], [2, 1, 0, 1], [1, 0, 2, 2], [0, 2, 1, 0]][i % 7]), h = 0.13 + 0.1 * r(), w = 0.05 + 0.025 * r(), g = turned([[0, 0], [w, 0], [w, h * 0.8], [w * 0.7, h * 0.88], [w * 0.75, h], [0, h]], 16).translate(-1.34 + i * 0.19, F + 2.573, -D + K + 0.13), k = new Float32Array(g.attributes.position.count * 3); for (let j = 0; j < k.length; j += 3) { const lid = g.attributes.position.getY(j / 3) - F - 2.573 > h * 0.84; k.set(lid ? [0.35, 0.2, 0.1] : [c.r, c.g, c.b], j); } g.setAttribute("color", new THREE.BufferAttribute(k, 3)); P.push(g); }
    put(mergeGeometries(P)!, lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }), 0.6), 0, 0, 0, 0, loose);
  }
  { // paint that has fallen on the floor over the years
    const r = kit.dice(15), P: THREE.BufferGeometry[] = [], n = fancy ? 260 : 130; for (let i = 0; i < n; i++) { const c = stir([r() < 0.4 ? r() : 0, r() < 0.4 ? r() * 0.8 : 0, r() < 0.4 ? r() * 0.6 : 0, r() * 1.6]), g = new THREE.CircleGeometry(0.006 + 0.03 * r() ** 4, 7).rotateX(-Math.PI / 2).translate(EASEL.x + (r() + r() + r() - 1.5) * 2.4, F + 0.0065, EASEL.z + 0.5 + (r() + r() - 0.8) * 1.4), k = new Float32Array(g.attributes.position.count * 3); for (let j = 0; j < k.length; j += 3) k.set([c.r, c.g, c.b], j); g.setAttribute("color", new THREE.BufferAttribute(k, 3)); P.push(g); }
    put(mergeGeometries(P)!, lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), 0.7), 0, 0, 0, 0, loose);
  }
  const dial = put(new THREE.BoxGeometry(0.3, 0.1, 0.01), lit(new THREE.MeshStandardMaterial({ color: 0xf3dcae, roughness: 0.5, emissive: 0xffb35a, emissiveIntensity: 0 })), RADIO.x + 0.06, F + 0.92, RADIO.z + 0.105, 0, loose); for (const [x, y] of [[-0.18, 0.92], [-0.18, 0.8]]) put(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 18).rotateX(Math.PI / 2), mats.gold, RADIO.x + x, F + y, RADIO.z + 0.115, 0, loose);
  put(box(0.3, 0.08, 0.008), lit(new THREE.MeshStandardMaterial({ color: 0x5b4030, roughness: 1 })), RADIO.x + 0.06, F + 0.8, RADIO.z + 0.105, 0, loose);

  const seen = (n: number) => -3.55 + n * 1.12, eye = T.y + F + 1.55, at = (x: number, z: number) => { const [a, b] = outOf(T, x, z); return { x: a, z: b, y: eye }; };
  const readables: Readable[] = NOTES.map(([id, name], i) => ({ kind: "board" as const, idea: `note-${id}`, say: `Read “${name}”`, ...at(-W + K, seen(i)), near: 1.75 }));
  const mix: Readable = { kind: "deed", say: "Mix the four colours", ...at(TABLE.x, TABLE.z), near: 1.7 }, radio: Readable = { kind: "deed", say: "", ...at(RADIO.x, RADIO.z), near: 1.7 }; readables.push(mix, radio);

  let dressed: (() => void) | null = null;
  const dress = () => {
    const mine: { dispose(): void }[] = [], group = new THREE.Group(), c = new Lettering(1536, 1024, 4, 2); let live = true; loose.add(group);
    NOTES.forEach(([id, name], i) => c.page(i, name, document.querySelector<HTMLTemplateElement>(`#ideas template[data-idea="note-${id}"]`)?.content.querySelector("p")?.textContent ?? "", 17));
    const t = c.texture(), m = lit(ink(t, 0x33302c)), sheet = lit(new THREE.MeshStandardMaterial({ color: new THREE.Color(1.15, 0.93, 0.6), roughness: 0.95 }), 0.95), back = new THREE.PlaneGeometry(0.66, 0.88); mine.push(t, m, sheet, back);
    NOTES.forEach((_, i) => { const g = c.cell(i, 0.66), h = new THREE.Group(); h.position.set(-W + K + 0.012, F + 1.55, seen(i)); h.rotation.set(0, Math.PI / 2, ((i * 37) % 5 - 2) * 0.008, "YXZ"); const p = new THREE.Mesh(back, sheet), q = new THREE.Mesh(g, m); q.position.z = 0.003; p.receiveShadow = q.receiveShadow = true; h.add(p, q); group.add(h); mine.push(g); });
    void picture(work.img[fancy ? 1 : 0]).then((p) => { if (!live) return p.dispose(); const e = new THREE.PlaneGeometry(cw, ch), s = lit(living(p, stage, wash), 1.05), q = new THREE.Mesh(e, s); q.position.set(EASEL.x, F + sill + ch / 2, EASEL.z + 0.001); q.receiveShadow = true; group.add(q); mine.push(p, e, s); }).catch((e) => console.warn("Ouranos: a picture did not arrive", e));
    return () => { live = false; group.removeFromParent(); mine.forEach((x) => x.dispose()); };
  };
  const easel = new V(...(([x, z]) => [x, eye, z] as const)(outOf(T, EASEL.x, EASEL.z)));
  return {
    readables, mix, radio, middle: new V(T.x, T.y, T.z),
    /** What is on the palette now; the canvas gets its first wash in the same colour. */
    stirred(dabs: number[]) { wash.value.copy(stir(dabs)); },
    glow(on: boolean) { (dial.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 0.9 : 0; },
    indoors: (x: number, z: number) => { const u = x - T.x, v = z - T.z; return Math.abs(u) < T.d / 2 && Math.abs(v) < T.w / 2; },
    update(dt: number, cam: THREE.Vector3) {
      const d = Math.hypot(cam.x - T.x, cam.z - T.z); if (d < 32 && !dressed) dressed = dress(); else if (d > 58 && dressed) { dressed(); dressed = null; }
      if (dressed) { const near = Math.hypot(cam.x - easel.x, cam.z - easel.z), want = 1 - THREE.MathUtils.clamp((near - 1.9) / 4.6, 0, 1); stage.value += THREE.MathUtils.clamp(want - stage.value, -dt * 0.5, dt * 0.3); } // it is painted no faster than somebody can watch
    },
  };
}
