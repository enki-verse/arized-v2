/*
 * Vatel's library, from Ari's painting "Vatels Chamber": eight walls, seven tall pointed windows running from yellow round to
 * deep red, a dark violet vault, and a star on the floor. The painting left the room empty; here it is furnished, with the lamp,
 * rug and sofa of Ari's painting "Library" (2009). Four of the walls under the windows are kept clear for paintings.
 */
import * as THREE from "three";
import { IDEAS } from "./house-map";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { roomLit } from "./baked";
import { BRIDGES, deckY, LIBRARY } from "./bridges";
import { farGround, HOUSE, land, MID } from "./far-map";
import type { Kit } from "./kit";
import type { Readable } from "./reader";
import { landTop, landUnder } from "./land";
import { nextFrame } from "./scanned";
import { DUSK } from "./dusk";
import { SIGN, UNSEEN } from "./unseen";
import { asset } from "../../lib/asset";

const { x: X, y: Y, z: Z, in: IN, out: OUT, floor: F } = LIBRARY;
const TURN = Math.PI / 4, HALF = Math.tan(Math.PI / 8); // sides are numbered by eighths of a turn from the south, going east: 0 is the door
const TOP = 12.1, RISE = 6.2; // where the vault springs from the walls, and how far it climbs
/** The glass, measured in its window: width, sill, where the arch begins, and the tip. */
const GLASS = { w: 4.2, sill: 3.45, spring: 7.4, tip: 11.3, at: IN + 0.5 };
const TALL = GLASS.tip - GLASS.sill;
/** Each window's colour in shade and in full light, in the order of the painting from left to right as one comes in. */
const HUES: Record<number, [number[], number[]]> = {
  7: [[0.95, 0.72, 0.08], [1.0, 0.96, 0.62]], 6: [[0.95, 0.62, 0.05], [1.0, 0.9, 0.36]], 5: [[0.92, 0.46, 0.04], [1.0, 0.74, 0.2]], 4: [[0.8, 0.22, 0.03], [1.0, 0.55, 0.14]],
  3: [[0.68, 0.11, 0.03], [1.0, 0.36, 0.12]], 2: [[0.55, 0.05, 0.03], [0.92, 0.2, 0.1]], 1: [[0.4, 0.02, 0.04], [0.75, 0.1, 0.09]],
};
const GAIN: Record<number, number> = { 7: 1.9, 6: 1.6, 5: 1.25, 4: 1.1, 3: 1.05, 2: 1, 1: 0.95 };
type Pt = [number, number];
type Pt3 = [number, number, number];
/** The ideas on the Philosophy page, one to each point of the star. */
/** A pointed arch as points, from the bottom left over the tip to the bottom right. */
export function pointed(w: number, sill: number, spring: number, tip: number, n = 14): Pt[] {
  const a = w / 2, h = tip - spring, R = (a * a + h * h) / (2 * a), end = Math.asin(h / R), left: Pt[] = [[-a, sill]];
  for (let i = 0; i <= n; i++) { const t = (i / n) * end; left.push([-a + R - Math.cos(t) * R, spring + Math.sin(t) * R]); }
  return [...left, ...left.slice(0, -1).reverse().map(([x, y]) => [-x, y] as Pt)];
}
/** The stone lace of a window, as lines with a thickness: panels at the foot, a rose with four petals, and smaller rounds. Heights from the sill. */
const LACE: { p: Pt[]; r: number }[] = (() => {
  const round = (x: number, y: number, a: number, b = a, turn = 0, n = 36): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * Math.PI * 2, u = Math.cos(t) * a, v = Math.sin(t) * b; return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)] as Pt; });
  const out: { p: Pt[]; r: number }[] = [];
  for (const x of [-1.26, -0.42, 0.42, 1.26]) out.push({ p: [[x, 0], [x, 2.3]], r: 0.055 });
  out.push({ p: [[-2.1, 2.32], [2.1, 2.32]], r: 0.075 });
  for (const x of [-1.68, -0.84, 0, 0.84, 1.68]) out.push({ p: pointed(0.84, 1.75, 1.8, 2.3, 6), r: 0.035 }), out[out.length - 1].p = out[out.length - 1].p.map(([u, v]) => [u + x, v]);
  out.push({ p: round(0, 4.42, 1.36, 1.36, 0, 56), r: 0.085 }, { p: round(0, 4.42, 0.2), r: 0.045 });
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; out.push({ p: round(Math.cos(a) * 0.76, 4.42 + Math.sin(a) * 0.76, 0.52, 0.36, a), r: 0.05 }); }
  for (let k = 0; k < 4; k++) { const a = (k + 0.5) * (Math.PI / 2); out.push({ p: round(Math.cos(a) * 1.0, 4.42 + Math.sin(a) * 1.0, 0.17, 0.17, 0, 18), r: 0.035 }); }
  for (const e of [-1, 1]) out.push({ p: round(e * 1.52, 3.02, 0.47), r: 0.055 }, { p: round(e * 1.52, 3.02, 0.2, 0.2, 0, 20), r: 0.03 }, { p: round(e * 1.38, 5.78, 0.2, 0.34, e * 0.45, 24), r: 0.04 }, { p: [[e * 1.02, 5.33], [e * 0.5, 6.35], [0, 7.05]], r: 0.05 });
  out.push({ p: round(0, 2.68, 0.27, 0.27, 0, 24), r: 0.04 }, { p: round(0, 6.18, 0.3, 0.36, 0, 24), r: 0.045 });
  return out;
})();

export async function makeLibrary(to: THREE.Object3D, kit: Kit) {
  const { mats, nm, fancy, scan } = kit, S = kit.sun;
  const out = new THREE.Group(), room = new THREE.Group(), g = new THREE.Group();
  out.userData.area = "library"; g.userData.area = "study";
  out.position.set(X, Y, Z); g.position.copy(out.position); room.add(g); to.add(out, room);

  /* ---- light through the windows ---- */
  // the glass, seen white: painted panes between dark stone. The same picture colours the sunlight that falls into the room.
  const glass = kit.picture(1024, (c, D) => {
    const r = kit.dice(9), px = (x: number, y: number): Pt => [(x / GLASS.w + 0.5) * D, (1 - y / TALL) * D];
    c.fillStyle = "#000"; c.fillRect(0, 0, D, D);
    c.save(); c.beginPath(); pointed(GLASS.w, 0, GLASS.spring - GLASS.sill, TALL, 24).forEach(([x, y]) => c.lineTo(...px(x, y))); c.clip();
    c.fillStyle = "#b4b4b4"; c.fillRect(0, 0, D, D);
    for (let i = 0; i < 900; i++) { // brushed on, as in the painting
      const x = r() * D, y = r() * D, l = 60 + r() * 170, v = 120 + r() * 135; c.strokeStyle = `rgba(${v},${v},${v},0.32)`; c.lineWidth = 8 + r() * 26; c.lineCap = "round";
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (r() - 0.5) * 50, y + l / 2, x + (r() - 0.5) * 40, y + l); c.stroke();
    }
    const [mx, my] = px(0, 4.1), glow = c.createRadialGradient(mx, my, 40, mx, my, D * 0.62); glow.addColorStop(0, "rgba(255,255,255,0.5)"); glow.addColorStop(1, "rgba(60,60,60,0.35)"); c.fillStyle = glow; c.fillRect(0, 0, D, D);
    c.strokeStyle = "rgba(20,20,20,0.75)"; c.lineWidth = 3; // leading
    for (let i = -14; i < 30; i++) for (const e of [-1, 1]) { c.beginPath(); c.moveTo(...px(-2.2, i * 0.42)); c.lineTo(...px(2.2, i * 0.42 + e * 2.9)); c.stroke(); }
    c.lineJoin = "round"; c.strokeStyle = "#000";
    for (const { p, r: w } of LACE) { c.lineWidth = (w * 1.8 / GLASS.w) * D; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(...px(x, y)) : c.moveTo(...px(x, y)))); c.stroke(); }
    c.restore();
  });
  glass.colorSpace = THREE.NoColorSpace; glass.anisotropy = 4;
  const v3 = (a: number[]) => `vec3(${a.map((q) => q.toFixed(4)).join(", ")})`;
  /** Let the sun into a material: only through the door, or coloured through the two windows that it reaches. */
  const sunny = (m: THREE.MeshStandardMaterial) => {
    const before = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (sh, r) => {
      before.call(m, sh, r);
      sh.uniforms.tPane = { value: glass };
      sh.vertexShader = "varying vec3 vInRoom;\n" + sh.vertexShader.replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
        #ifdef USE_INSTANCING
          vInRoom = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vInRoom = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`);
      sh.fragmentShader = `#define ROOM_SUN
        varying vec3 vInRoom; uniform sampler2D tPane;
        vec3 roomSun() {
          vec3 q = vInRoom - ${v3([X, Y, Z])}; const vec3 s = ${v3(S.toArray())};
          vec2 ns[3]; ns[0] = vec2(${[7, 6, 0].map((k) => `${Math.sin(k * TURN).toFixed(5)}, ${Math.cos(k * TURN).toFixed(5)}`).join("); ns[#] = vec2(").replace("#", "1").replace("#", "2")});
          float best = 1e5; int side = 2; vec2 n = ns[2];
          for (int i = 0; i < 3; i++) { float d = dot(s.xz, ns[i]), t = (${GLASS.at.toFixed(2)} - dot(q.xz, ns[i])) / d; if (d > 0.0 && t < best) { best = t; side = i; n = ns[i]; } }
          if (side == 2) return vec3(1.0);
          vec3 h = q + s * best;
          vec2 uv = vec2(dot(h.xz, vec2(n.y, -n.x)) / ${GLASS.w.toFixed(2)} + 0.5, (h.y - ${GLASS.sill.toFixed(2)}) / ${TALL.toFixed(3)});
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec3(0.0);
          float l = textureLod(tPane, uv, 2.6).r;
          return (side == 0 ? mix(${v3(HUES[7][0])}, ${v3(HUES[7][1])}, l) : mix(${v3(HUES[6][0])}, ${v3(HUES[6][1])}, l)) * smoothstep(0.02, 0.6, l) * 1.5;
        }
        ` + sh.fragmentShader;
    };
    m.customProgramCacheKey = () => key + "|sunny";
    return m;
  };
  /** The general light of the room, for what moves in it: gold from the south-west, red from the east. */
  const GLOW = "1.15 * (vec3(0.42, 0.3, 0.3) + vec3(1.0, 0.66, 0.2) * max(dot(vRoomN, vec3(-0.68, 0.25, 0.68)), 0.0) * 1.7 + vec3(0.9, 0.22, 0.1) * max(dot(vRoomN, vec3(0.72, 0.2, -0.65)), 0.0) * 0.8)";
  const loose = (m: THREE.MeshStandardMaterial) => sunny(roomLit(m, GLOW));

  /* ---- materials ---- */
  const plaster = (name: string, color: number) => sunny(kit.surface(nm(name, new THREE.MeshStandardMaterial({ color, roughness: 0.93 })), "plaster"));
  const violet = plaster("violet", 0x65497a), rose = plaster("rosestone", 0xb4604c), pale = plaster("roomstone", 0xb9a08a);
  const wood = (name: string, color: number, rough = 0.55) => { const m = nm(name, new THREE.MeshStandardMaterial({ color, roughness: rough, envMapIntensity: 0.5 })); grain(m, kit); return sunny(m); };
  const oak = wood("oak", 0xa9682c), walnut = wood("walnut", 0x5c3420, 0.42), brass = sunny(nm("brass", new THREE.MeshStandardMaterial({ color: 0xc79a45, roughness: 0.32, metalness: 0.8 })));
  const vaultMat = nm("vault", new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 })); vaultPaint(vaultMat);
  const floorMat = sunny(nm("starfloor", new THREE.MeshStandardMaterial({ map: starFloor(kit), roughness: 0.34, envMapIntensity: 0.4 })));

  /* ---- building helpers ---- */
  const put = (into: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, turn = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = turn; into.add(m); return m; };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const side = (into: THREE.Object3D, k: number) => { const s = new THREE.Group(); s.rotation.y = k * TURN; into.add(s); return s; }; // +z looks out of the building, x runs along the wall
  /** A wall between two distances from the middle, with one pointed opening. */
  const slab = (w: number, h: number, z0: number, z1: number, hole?: Pt[], y0 = 0) => {
    const s = new THREE.Shape(); s.moveTo(-w / 2, y0); s.lineTo(w / 2, y0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
    if (hole) { const p = new THREE.Path(); hole.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); s.holes.push(p); }
    return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
  };
  /** Faces joining two outlines of as many points each. */
  const loft = (a: Pt[], za: number, b: Pt[], zb: number, shut = true) => {
    const P: number[] = [], n = a.length;
    for (let i = 0; i < (shut ? n : n - 1); i++) { const j = (i + 1) % n; for (const [p, z] of [[a[i], za], [b[i], zb], [b[j], zb], [a[i], za], [b[j], zb], [a[j], za]] as [Pt, number][]) P.push(p[0], p[1], z); }
    const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); o.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); o.computeVertexNormals(); return o;
  };
  const rope = (p: Pt[], z: number, r: number, round = 8) => {
    const c = new THREE.CurvePath<THREE.Vector3>(); for (let i = 1; i < p.length; i++) c.add(new THREE.LineCurve3(new THREE.Vector3(p[i - 1][0], p[i - 1][1], z), new THREE.Vector3(p[i][0], p[i][1], z)));
    return new THREE.TubeGeometry(c as unknown as THREE.Curve<THREE.Vector3>, Math.max(1, Math.round((p.length - 1) * 1)), r, round, false);
  };

  /* ---- walls and windows ---- */
  const W_IN = 2 * IN * HALF, W_OUT = 2 * OUT * HALF, inner = pointed(4.8, 3.2, GLASS.spring, 11.75), outer = pointed(GLASS.w, GLASS.sill, GLASS.spring, GLASS.tip);
  const lace = mergeGeometries(LACE.map(({ p, r }) => rope(p.map(([x, y]) => [x, y + GLASS.sill] as Pt), 0, r, 6)))!, paneShape = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y)));
  const pane = new THREE.ShapeGeometry(paneShape).rotateY(Math.PI); { const p = pane.attributes.position, uv = pane.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / GLASS.w + 0.5, (p.getY(i) - GLASS.sill) / TALL); }
  const frostPane = pane.clone().rotateY(Math.PI), within = { value: null as THREE.CubeTexture | null }, lit = { value: 0 };
  /**
   * Frosted glass, seen from outside: the room behind it, bent and blurred, in the window's own colour. The room is a picture taken
   * once from its middle, so the windows look the same from across the clouds as from the garden, and shift as one walks by.
   */
  const frosted = (k: number) => {
    const [deep, light] = HUES[k], m = new THREE.MeshStandardMaterial({ map: glass, color: 0xffffff, roughness: 0.38, envMapIntensity: 0.7 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { tWithin: within, uLit: lit, uEve: DUSK });
      sh.vertexShader = "varying vec3 vPane;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vPane = (modelMatrix * vec4(position, 1.0)).xyz;");
      sh.fragmentShader = `varying vec3 vPane; uniform samplerCube tWithin; uniform float uLit, uEve;
        ` + sh.fragmentShader.replace("#include <map_pars_fragment>", `#include <map_pars_fragment>
        // a soft blur: rings of samples from a small version of the picture, the nearer ones counting for more
        float softLace(vec2 uv) { float s = textureLod(map, uv, 4.0).r * 2.0, w = 2.0; for (int i = 0; i < 12; i++) { float a = float(i) * 2.4, r = 0.011 * sqrt(float(i) + 1.0), k = exp(-r * r * 900.0); s += k * textureLod(map, uv + r * vec2(cos(a), sin(a)), 4.0).r; w += k; } return s / w; }
        vec3 softRoom(vec3 d) { vec3 u = normalize(cross(d, vec3(0.0, 1.0, 0.03))), v = cross(u, d), s = vec3(0.0); float w = 0.0; for (int i = 0; i < 14; i++) { float a = float(i) * 2.4, r = 0.085 * sqrt(float(i)), k = exp(-r * r * 9.0); s += k * min(textureLod(tWithin, d + r * (cos(a) * u + sin(a) * v), 3.0).rgb, vec3(4.0)); w += k; } return s / w; }`)
        .replace("#include <map_fragment>", `
          float lace = smoothstep(0.1, 0.72, softLace(vMapUv));
          diffuseColor.rgb = mix(${v3(deep)}, ${v3(light)}, 0.45) * mix(0.1, 0.3, lace);`)
        .replace("#include <emissivemap_fragment>", `{
          vec3 d = normalize(vPane - cameraPosition), n = normalize(vec3(vPane.x - ${X.toFixed(2)}, 0.0, vPane.z - ${Z.toFixed(2)}));
          d = normalize(mix(d, -n, 0.45)); // the glass bends the view towards the room
          vec3 q = vPane - vec3(${X.toFixed(2)}, ${(Y + 6.2).toFixed(2)}, ${Z.toFixed(2)}); float b = dot(q, d);
          vec3 room = softRoom(normalize(q + d * (-b + sqrt(max(0.0, b * b - dot(q, q) + 130.0)))));
          totalEmissiveRadiance += mix(vec3(0.5), room, uLit) * mix(${v3(deep)}, ${v3(light)}, 0.35 + 0.65 * lace) * mix(0.35, 1.0, lace) * ${(1.15 * Math.sqrt(GAIN[k])).toFixed(2)} + ${v3(deep)} * 0.12 * lace;
          totalEmissiveRadiance += mix(${v3(deep)}, ${v3(light)}, 0.5 + 0.5 * lace) * mix(0.25, 1.0, lace) * 2.6 * uEve; // the windows glow in the evening, lit from within
        }`);
    };
    m.customProgramCacheKey = () => "frosted" + k;
    return m;
  };
  for (let k = 1; k < 8; k++) {
    const s = side(g, k), o = side(out, k), [deep, light] = HUES[k];
    put(s, slab(W_IN + 0.1, TOP + 0.25, IN, IN + 0.18, inner), violet);
    put(s, loft(outer, GLASS.at + 0.03, inner, IN - 0.02), rose);
    put(s, rope(inner, IN - 0.02, 0.11), rose); put(s, rope(pointed(4.32, GLASS.sill - 0.06, GLASS.spring, GLASS.tip + 0.09), GLASS.at - 0.1, 0.07), rose);
    put(s, rope(pointed(5.24, 3.2, GLASS.spring, 12.1).slice(1, -1), IN - 0.02, 0.07), rose); // a hood over the arch
    put(s, box(5.5, 0.16, 0.34), rose, 0, 3.12, IN - 0.08);
    put(o, slab(W_OUT, TOP + 1.0, OUT - 0.5, OUT, outer, -1.2), mats.whitewash);
    put(o, loft(outer, OUT - 0.02, pointed(4.7, GLASS.sill - 0.2, GLASS.spring, GLASS.tip + 0.42), OUT + 0.05), mats.stone);
    put(o, rope(pointed(5.0, GLASS.spring - 0.3, GLASS.spring, GLASS.tip + 0.68), OUT + 0.06, 0.1), mats.stone); put(o, box(5.3, 0.2, 0.5), mats.stone, 0, GLASS.sill - 0.22, OUT + 0.05);
    // the glass, as it is seen from within; outside it is frosted
    const glazed = nm(`pane${k}`, new THREE.MeshBasicMaterial({ map: glass }));
    glazed.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `float l = texture2D(map, vMapUv).r; diffuseColor.rgb = mix(${v3(deep)}, ${v3(light)}, smoothstep(0.35, 0.95, l)) * smoothstep(0.0, 0.5, l) * ${(GAIN[k] * 1.25).toFixed(2)};`); };
    glazed.customProgramCacheKey = () => "pane" + k;
    const p = put(s, pane, glazed, 0, 0, GLASS.at); p.userData.pane = true;
    put(o, frostPane, frosted(k), 0, 0, GLASS.at + 0.03).receiveShadow = true;
    // its stone lace, dark against the light and stained by it
    const stained = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(deep[0] * 0.5 + 0.1, deep[1] * 0.4 + 0.05, deep[2] * 0.4 + 0.05), roughness: 0.9, emissive: new THREE.Color().setRGB(deep[0], deep[1], deep[2]), emissiveIntensity: 0.16 + 0.12 * GAIN[k] });
    put(s, lace, roomLit(stained, GLOW), 0, 0, GLASS.at - 0.07).userData.lace = true;
  }

  /* ---- the door ---- */
  const D = { w: 2.6, spring: 2.95, tip: 5.0 }, doorway = pointed(D.w, F, D.spring, D.tip), porchIn = OUT, porchOut = OUT + 1.6;
  {
    const s = side(g, 0), o = side(out, 0), wide = pointed(3.1, F, D.spring, D.tip + 0.36);
    // the opening reaches the floor, so the walls are drawn around it rather than cut
    const gate = (w: number, h: number, z0: number, z1: number, a: Pt[], y0: number) => { const q = new THREE.Shape(); q.moveTo(-w / 2, y0); q.lineTo(-w / 2, h); q.lineTo(w / 2, h); q.lineTo(w / 2, y0); [...a].reverse().forEach(([x, y], i, l) => q.lineTo(x, i === 0 || i === l.length - 1 ? y0 : y)); q.closePath(); return new THREE.ExtrudeGeometry(q, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0); };
    put(s, gate(W_IN + 0.1, TOP + 0.25, IN, IN + 0.18, wide, F - 0.05), violet);
    put(s, loft(doorway, OUT - 0.45, wide, IN - 0.02, false), rose); put(s, rope(wide, IN - 0.02, 0.1), rose);
    put(o, gate(W_OUT, TOP + 1.0, OUT - 0.5, OUT, doorway, -1.2), mats.whitewash);
    // a gabled porch
    const gable = new THREE.Shape(), arch = pointed(2.9, F, D.spring, D.tip + 0.3); gable.moveTo(-2.35, -1.2); gable.lineTo(-2.35, 5.3); gable.lineTo(0, 8.1); gable.lineTo(2.35, 5.3); gable.lineTo(2.35, -1.2); [...arch].reverse().forEach(([x, y], i, l) => gable.lineTo(x, i === 0 || i === l.length - 1 ? -1.2 : y)); gable.closePath();
    put(o, new THREE.ExtrudeGeometry(gable, { depth: 0.55, bevelEnabled: false }).translate(0, 0, porchOut - 0.55), mats.whitewash);
    for (const e of [-1, 1]) {
      put(o, box(0.5, 6.5, 1.2), mats.whitewash, e * 2.1, 2.05, porchIn + 0.5);
      const roof = put(o, box(3.95, 0.2, 2.2), mats.stone, e * 1.24, 6.82, porchIn + 0.8); roof.rotation.z = -e * Math.atan2(2.8, 2.35);
      put(o, box(0.62, 0.3, 0.3), mats.stone, e * 2.5, 5.3, porchOut - 0.1);
      kit.segs.push({ ax: X + e * 1.85, az: Z + porchIn - 1.0, bx: X + e * 1.85, bz: Z + porchOut, r: 0.42 });
    }
    put(o, loft(arch, porchOut, pointed(3.35, F, D.spring, D.tip + 0.68), porchOut + 0.08, false), mats.stone); put(o, rope(pointed(3.5, F, D.spring, D.tip + 0.82), porchOut + 0.04, 0.08), mats.stone);
    put(o, box(5.0, F + 1.2, porchOut - porchIn + 0.4), mats.stone, 0, (F - 1.2) / 2 - 0.004, (porchIn + porchOut) / 2 - 0.1);
    for (let i = 0; i < 3; i++) put(o, box(4.4 + i * 0.5, F - i * 0.15 + 1.2, 0.42), mats.marble, 0, (F - i * 0.15 - 1.2) / 2 - 0.02 - (i ? 0 : 0.0), porchOut + 0.2 + i * 0.4);
    put(o, new THREE.TorusGeometry(0.52, 0.07, 10, 40), mats.stone, 0, 6.35, porchOut + 0.02); put(o, new THREE.CircleGeometry(0.5, 40), mats.gold, 0, 6.35, porchOut + 0.015);
    put(o, new THREE.SphereGeometry(0.2, 24, 16), mats.gold, 0, 8.45, porchOut - 0.27);
    // the doors stand open, folded back against the wall: boards in a frame, long hinges, studs and a ring
    for (const e of [-1, 1]) {
      const half = D.w / 2 - 0.03, d = new THREE.Group(); d.position.set(e * (D.w / 2 + 0.29), F + 0.02, IN - 0.05); d.rotation.y = e * 0.13; s.add(d); // from the hinge outwards; the tall edge, where the two meet, lies farthest from the way in
      const top = (x: number) => { const a = pointed(2 * half, 0, D.spring - F, D.tip - F - 0.04, 24).slice(0, 26), u = -half + x; for (let i = 0; i + 1 < a.length; i++) if (u >= a[i][0] && u <= a[i + 1][0] && a[i + 1][0] > a[i][0]) return a[i][1] + ((a[i + 1][1] - a[i][1]) * (u - a[i][0])) / (a[i + 1][0] - a[i][0]); return a[a.length - 1][1]; };
      const leaf = (x0: number, x1: number, y0: number, cut: number, z0: number, z1: number, m: THREE.Material) => { const l = new THREE.Shape(); l.moveTo(e * x0, y0); for (let i = 0; i <= 8; i++) { const x = x0 + ((x1 - x0) * i) / 8; l.lineTo(e * x, top(x) - cut); } l.lineTo(e * x1, y0); l.closePath(); put(d, new THREE.ExtrudeGeometry(l, { depth: z1 - z0, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }), m, 0, 0, z0); };
      for (let k = 0; k < 6; k++) leaf(0.01 + (k * half) / 6 + 0.008, ((k + 1) * half) / 6, 0.02, 0.05, -0.09, -0.04, walnut); // six upright boards
      for (const [y, h] of [[0.02, 0.24], [1.28, 0.16], [2.5, 0.16]]) put(d, box(half - 0.02, h, 0.05), walnut, (e * half) / 2, y + h / 2, -0.115); // rails
      leaf(0.0, 0.13, 0.02, 0.0, -0.145, -0.03, walnut); leaf(half - 0.12, half, 0.02, 0.0, -0.145, -0.03, walnut);
      { const n = 16, l = new THREE.Shape(); for (let i = 0; i <= n; i++) { const x = (half * i) / n; l[i ? "lineTo" : "moveTo"](e * x, top(x)); } for (let i = n; i >= 0; i--) { const x = (half * i) / n; l.lineTo(e * x, top(x) - 0.13 - 0.05 * (1 - i / n)); } l.closePath(); put(d, new THREE.ExtrudeGeometry(l, { depth: 0.105, bevelEnabled: false }), walnut, 0, 0, -0.14); } // the arch of its frame
      for (const y of [0.7, 2.05]) { const c = new THREE.CatmullRomCurve3([[0.0, 0], [0.5, 0], [0.86, 0.02], [0.98, 0.1], [0.9, 0.17], [0.82, 0.12]].map(([x, v]) => new THREE.Vector3(e * x, y + v, -0.1))); for (const f of [1, -1]) { const m = put(d, new THREE.TubeGeometry(c, 26, 0.02, 6), brass); m.scale.y = f; m.position.y = f < 0 ? 2 * y : 0; } put(d, box(0.7, 0.075, 0.02), brass, e * 0.36, y, -0.1); for (const x of [0.2, 0.42, 0.62]) put(d, new THREE.SphereGeometry(0.02, 8, 6), brass, e * x, y, -0.113); }
      put(d, new THREE.CylinderGeometry(0.05, 0.05, 0.02, 16).rotateX(Math.PI / 2), brass, e * (half - 0.06), 1.36, -0.155); put(d, new THREE.TorusGeometry(0.075, 0.012, 8, 24), brass, e * (half - 0.06), 1.28, -0.172);
      for (const y of [0.7, 2.05]) put(d, new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10), brass, 0, y, -0.05); // the pins they turn on
    }
    const w = (a: number, b: number) => kit.segs.push({ ax: X + a, az: Z + OUT - 0.45, bx: X + b, bz: Z + OUT - 0.45, r: 0.5 }); w(-W_OUT / 2, -1.85); w(1.85, W_OUT / 2);
  }
  for (let k = 1; k < 8; k++) { const a = k * TURN, r = (IN + OUT) / 2, c = Math.cos(a), n = Math.sin(a), h = r * HALF; kit.segs.push({ ax: X + n * r - c * h, az: Z + c * r + n * h, bx: X + n * r + c * h, bz: Z + c * r - n * h, r: 0.48 }); }
  await nextFrame();

  /* ---- corners, vault and roof ---- */
  const COR = 1 / Math.cos(Math.PI / 8), curve = (v: number): Pt => [IN * Math.pow(1 - v, 1.0), TOP + RISE * Math.pow(v, 0.56)]; // from the wall up to the crown
  for (let k = 0; k < 8; k++) {
    const c = side(g, k + 0.5), R = IN * COR - 0.1;
    put(c, new THREE.CylinderGeometry(0.17, 0.17, TOP - F - 0.7, 16, 1, true), rose, 0, (TOP + F) / 2, R).userData.strip = 14;
    put(c, new THREE.CylinderGeometry(0.2, 0.3, 0.42, 16), pale, 0, F + 0.21, R); put(c, new THREE.CylinderGeometry(0.34, 0.18, 0.5, 16), pale, 0, TOP - 0.16, R);
    const line = Array.from({ length: 25 }, (_, i) => { const [r, y] = curve(Math.pow(i / 24, 1.6)); return new THREE.Vector3(0, y - 0.08, Math.max(0, r * COR - 0.12)); });
    put(c, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line, false, "centripetal"), 40, 0.15, 8), rose);
    // the web of the vault above each wall
    const w = side(g, k), P: number[] = [], NV = 22, NU = 8, at = (i: number, j: number) => { const [r, y] = curve(Math.pow(j / NV, 1.6)); return [r * HALF * ((i / NU) * 2 - 1), y, r]; };
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = at(i, j), b = at(i + 1, j), d = at(i + 1, j + 1), e = at(i, j + 1); P.push(...a, ...d, ...b, ...a, ...e, ...d); }
    const web = new THREE.BufferGeometry(); web.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); web.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); web.computeVertexNormals();
    put(w, web, vaultMat);
    // outside: buttresses with little spires, a cornice, and a steep tiled roof
    const b = side(out, k + 0.5), B = OUT * COR;
    put(b, box(1.05, 5.4, 1.5), mats.whitewash, 0, 1.5, B + 0.1); put(b, box(1.0, 7.2, 1.05), mats.whitewash, 0, 6.8, B - 0.05); put(b, box(0.92, 3.6, 0.8), mats.whitewash, 0, 12, B - 0.12);
    for (const [y, z, d, wd] of [[4.2, B + 0.62, 0.62, 1.15], [10.4, B + 0.3, 0.5, 1.08]]) { const t = put(b, box(wd, 0.14, d), mats.stone, 0, y + 0.12, z); t.rotation.x = 0.62; }
    put(b, box(1.12, 0.18, 1.0), mats.stone, 0, 13.85, B - 0.12);
    put(b, new THREE.ConeGeometry(0.52, 2.5, 4).rotateY(Math.PI / 4), mats.stone, 0, 15.18, B - 0.12); put(b, new THREE.SphereGeometry(0.13, 16, 12), mats.gold, 0, 16.5, B - 0.12);
    const o = side(out, k), wo = W_OUT + 0.3;
    put(o, box(wo, 0.24, 0.8), mats.stone, 0, TOP + 0.55, OUT - 0.22); put(o, box(wo + 0.2, 0.34, 1.1), mats.marble, 0, TOP + 1.05, OUT - 0.25); put(o, box(W_OUT + 0.1, 0.8, 0.3), mats.whitewash, 0, TOP + 1.6, OUT); put(o, box(W_OUT + 0.25, 0.12, 0.46), mats.stone, 0, TOP + 2.03, OUT);
    if (k) put(o, box(W_OUT, 0.9, 0.18), mats.stone, 0, 0.2, OUT + 0.05);
    const ra = OUT - 0.1, y0 = TOP + 1.15, y1 = 23.6, slope = Math.hypot(ra, y1 - y0), tri = new THREE.BufferGeometry();
    tri.setAttribute("position", new THREE.Float32BufferAttribute([-ra * HALF, y0, ra, ra * HALF, y0, ra, 0, y1, 0], 3)); tri.setAttribute("uv", new THREE.Float32BufferAttribute([(-ra * HALF) / 2.4, 0, (ra * HALF) / 2.4, 0, 0, slope / 2.4], 2)); tri.computeVertexNormals();
    put(o, tri, roofMat(kit));
    const hip = new THREE.Vector3(0, y1 - y0, -ra * COR); { const m = put(b, new THREE.CylinderGeometry(0.13, 0.13, hip.length(), 10).rotateX(Math.PI / 2), mats.stone, 0, (y0 + y1) / 2, (ra * COR) / 2); m.lookAt(m.position.clone().applyMatrix4(b.matrixWorld)); m.rotation.set(-Math.atan2(y1 - y0, -ra * COR), 0, 0); }
  }
  put(out, new THREE.CylinderGeometry(0.4, 0.75, 1.1, 8), mats.stone, 0, 23.7, 0); put(out, new THREE.ConeGeometry(0.34, 2.6, 8), mats.stone, 0, 25.4, 0); put(out, new THREE.SphereGeometry(0.3, 24, 16), mats.gold, 0, 26.8, 0);
  put(g, new THREE.SphereGeometry(0.42, 28, 18), brass, 0, TOP + RISE - 0.35, 0);
  { const s = new THREE.Shape(); for (let k = 0; k < 8; k++) { const a = (k + 0.5) * TURN, r = (IN + 0.12) * COR; if (k) s.lineTo(Math.sin(a) * r, Math.cos(a) * r); else s.moveTo(Math.sin(a) * r, Math.cos(a) * r); } const f = new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), p = f.attributes.position, uv = f.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * IN * COR) + 0.5, 0.5 - p.getZ(i) / (2 * IN * COR)); f.index!.array.reverse(); f.computeVertexNormals(); put(g, f, floorMat, 0, F, 0); }
  put(g, box(3.1, 0.04, 1.1), pale, 0, F - 0.015, IN + 0.45); // the threshold
  await nextFrame();

  /* ---- shelves and walls for paintings ---- */
  const titles: { m: THREE.Matrix4; c: THREE.Color }[] = [], rnd = kit.dice(51), cloth = [0xb5622a, 0xc98a3a, 0x8f3a26, 0xd8b36a, 0x3f5f78, 0x2f4a5a, 0x6a4a70, 0x7c2f2f, 0x4d6a4a, 0xe2d3a8, 0x96602f, 0x51618c];
  for (const k of [2, 4, 6]) {
    const s = side(g, k), CW = 6.3, H = 2.62, Dp = 0.42, z = IN - Dp / 2, bays = 5, rows = 6, bw = CW / bays, rh = (H - 0.24) / rows;
    put(s, box(CW, H, 0.05), oak, 0, F + H / 2, IN - 0.03); put(s, box(CW + 0.1, 0.14, Dp + 0.06), oak, 0, F + 0.07, z); put(s, box(CW + 0.2, 0.09, Dp + 0.12), oak, 0, F + H, z - 0.02); put(s, box(CW + 0.1, 0.12, Dp + 0.03), oak, 0, F + H - 0.1, z);
    for (let i = 0; i <= bays; i++) put(s, box(0.055, H - 0.14, Dp), oak, -CW / 2 + i * bw, F + H / 2 + 0.05, z);
    for (let j = 1; j < rows; j++) put(s, box(CW, 0.034, Dp - 0.02), oak, 0, F + 0.14 + j * rh, z + 0.01);
    s.updateMatrixWorld(true);
    const into = new THREE.Matrix4().copy(g.matrixWorld).invert().multiply(s.matrixWorld);
    for (let i = 0; i < bays; i++) for (let j = 0; j < rows; j++) {
      let x = -CW / 2 + i * bw + 0.04; const end = x + bw - 0.09, y = F + 0.16 + j * rh, theme = cloth[Math.floor(rnd() * cloth.length)];
      while (x < end - 0.03) {
        if (rnd() < 0.03) { x += 0.06 + rnd() * 0.16; continue; } // a book is out
        const w = 0.022 + rnd() * rnd() * 0.05, h = Math.min(rh - 0.055, 0.2 + rnd() * 0.14), d = 0.17 + rnd() * 0.09, tilt = rnd() < 0.05 ? (rnd() - 0.5) * 0.28 : 0;
        if (x + w > end) break;
        const m = new THREE.Matrix4().compose(new THREE.Vector3(x + w / 2, y, z - Dp / 2 + 0.05 + rnd() * 0.02), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt), new THREE.Vector3(w - 0.002, h, d));
        titles.push({ m: m.premultiply(into), c: new THREE.Color(rnd() < 0.45 ? theme : cloth[Math.floor(rnd() * cloth.length)]).multiplyScalar(0.55 + rnd() * 0.6) });
        x += w + Math.abs(Math.sin(tilt)) * h;
      }
    }
    const a = k * TURN, r = IN - 0.25, c = Math.cos(a), n = Math.sin(a); kit.segs.push({ ax: X + n * r - c * 3, az: Z + c * r + n * 3, bx: X + n * r + c * 3, bz: Z + c * r - n * 3, r: 0.3 });
  }
  for (const k of [1, 3, 5, 7]) { const s = side(g, k); put(s, box(6.1, 0.22, 0.05), walnut, 0, F + 0.11, IN - 0.03); put(s, box(6.1, 0.05, 0.05), brass, 0, 2.98, IN - 0.03); }
  {
    const geo = bookShape(fancy), im = new THREE.InstancedMesh(geo, loose(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 })), titles.length);
    titles.forEach((t, i) => { im.setMatrixAt(i, t.m); im.setColorAt(i, t.c); }); im.receiveShadow = true; g.add(im); im.userData.books = true; delete im.userData.area;
  }
  await nextFrame();

  /* ---- furniture ---- */
  const table = (into: THREE.Object3D, w: number, d: number, h: number, mat: THREE.Material) => {
    put(into, box(w, 0.06, d), mat, 0, h - 0.03, 0); put(into, box(w - 0.16, 0.1, d - 0.16), mat, 0, h - 0.11, 0);
    for (const u of [-1, 1]) for (const v of [-1, 1]) put(into, new THREE.CylinderGeometry(0.05, 0.032, h - 0.06, 12), mat, u * (w / 2 - 0.12), (h - 0.06) / 2, v * (d / 2 - 0.12));
  };
  const spot = (x: number, z: number, turn = 0) => { const q = new THREE.Group(); q.position.set(x, F, z); q.rotation.y = turn; g.add(q); return q; };
  const seat = (x: number, z: number, r: number) => kit.circs.push({ x: X + x, z: Z + z, r });
  // the desk before the north shelves, with its chair, papers and a small globe
  const desk = spot(0, -5.35); table(desk, 2.5, 1.05, 0.78, walnut);
  for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { put(desk, box(0.6, 0.19, 0.8), walnut, e * 0.82, 0.62 - i * 0.2, 0); put(desk, new THREE.SphereGeometry(0.02, 12, 8), brass, e * 0.82, 0.62 - i * 0.2, -0.42); }
  kit.segs.push({ ax: X - 0.85, az: Z - 5.35, bx: X + 0.85, bz: Z - 5.35, r: 0.55 });
  const paper = loose(new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.95 })), prop = (q: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, turn = 0) => put(q, geo, mat, x, y, z, turn);
  for (let i = 0; i < 7; i++) prop(desk, box(0.21, 0.002, 0.3), paper, -0.5 + rnd() * 0.9, 0.782 + i * 0.002, -0.05 + rnd() * 0.25, rnd() * 2);
  chair(spot(0.1, -6.35, 0), put, walnut, sunny(nm("rosecloth", new THREE.MeshStandardMaterial({ color: 0x9c3f35, roughness: 0.95 })))); seat(0.1, -6.4, 0.35);
  // the lectern, a pace beyond the star, with the book lying open
  const stand = spot(0, -3.55); put(stand, box(0.62, 0.07, 0.5), walnut, 0, 0.035, 0); put(stand, new THREE.CylinderGeometry(0.055, 0.1, 0.92, 16), walnut, 0, 0.52, 0);
  const slope = new THREE.Group(); slope.position.set(0, 1.03, 0); slope.rotation.x = 0.5; stand.add(slope); put(slope, box(0.86, 0.045, 0.6), walnut); put(slope, box(0.86, 0.06, 0.04), walnut, 0, 0.045, 0.29);
  slope.add(openBook(kit, loose)); seat(0, -3.55, 0.42);
  const letterAt = new THREE.Vector3();
  // the reading corner: sofa, lamp and rug from "Library", 2009
  const nook = spot(4.05, -3.55, -2.35), cloth2 = sunny(nm("quilt", new THREE.MeshStandardMaterial({ map: quilt(kit, "#c4642c", "#8a2f1c", "#e0a04a"), roughness: 0.95 }))), base = sunny(nm("sofabase", new THREE.MeshStandardMaterial({ map: quilt(kit, "#3a3a5c", "#25223f", "#7c4a5c"), roughness: 0.95 })));
  put(nook, box(2.3, 0.34, 0.9), base, 0, 0.25, -0.9); put(nook, box(2.06, 0.18, 0.78), cloth2, 0, 0.5, -0.84);
  { const b = put(nook, box(2.3, 0.62, 0.2), cloth2, 0, 0.74, -1.3); b.rotation.x = -0.16; } for (const e of [-1, 1]) put(nook, box(0.2, 0.36, 0.88), base, e * 1.13, 0.58, -0.88);
  { const p = loose(new THREE.MeshStandardMaterial({ color: 0xe6d9c6, roughness: 1 })), q = prop(nook, pillow(), p, 0.72, 0.74, -1.06, 0.2); q.rotation.x = -0.35; const q2 = prop(nook, pillow(), loose(new THREE.MeshStandardMaterial({ color: 0x5c7a4a, roughness: 1 })), -0.75, 0.74, -1.08, -0.25); q2.rotation.x = -0.35; }
  put(nook, box(2.9, 0.014, 2.0), sunny(nm("rug", new THREE.MeshStandardMaterial({ map: rug(kit), roughness: 1 }))), 0, 0.009, 0.75);
  { const l = new THREE.Group(); l.position.set(1.62, 0, -0.95); nook.add(l); for (let i = 0; i < 3; i++) { const f = new THREE.Group(); f.rotation.y = (i * Math.PI * 2) / 3; l.add(f); const q = put(f, box(0.045, 0.05, 0.36), oak, 0, 0.06, 0.15); q.rotation.x = 0.28; } put(l, new THREE.CylinderGeometry(0.022, 0.03, 1.6, 12), oak, 0, 0.88, 0); put(l, new THREE.CylinderGeometry(0.26, 0.33, 0.4, 32, 1, true), sunny(nm("shade", new THREE.MeshStandardMaterial({ color: 0x4f9a72, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x1d4a30, emissiveIntensity: 0.5 }))), 0, 1.78, 0); put(l, new THREE.SphereGeometry(0.035, 12, 8), brass, 0, 1.99, 0); }
  { const c = Math.cos(-2.35), n = Math.sin(-2.35), at = (x: number, z: number) => [X + 4.05 + x * c + z * n, Z - 3.55 - x * n + z * c], [ax, az] = at(-0.85, -0.95), [bx, bz] = at(0.85, -0.95), [lx, lz] = at(1.62, -0.95); kit.segs.push({ ax, az, bx, bz, r: 0.42 }); kit.circs.push({ x: lx, z: lz, r: 0.12 }); }
  { const t = new THREE.Group(); t.position.set(-1.62, 0, -0.85); nook.add(t); put(t, new THREE.CylinderGeometry(0.27, 0.27, 0.035, 32), walnut, 0, 0.55, 0); put(t, new THREE.CylinderGeometry(0.03, 0.03, 0.52, 12), walnut, 0, 0.27, 0); put(t, new THREE.CylinderGeometry(0.17, 0.2, 0.03, 24), walnut, 0, 0.02, 0); [[0.32, 0.05, 0x8f3a26], [0.28, 0.04, 0x3f5f78], [0.25, 0.045, 0xc98a3a]].reduce((y, [w, h, c], i) => { prop(t, box(w, h, w * 0.7), loose(new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })), 0, y + h / 2, 0, i * 0.4); return y + h; }, 0.568);
    // a letter, unfolded once and left on the books: its creases still hold it off them
    const l = new THREE.Group(); l.position.set(0.02, 0.704, 0.01); l.rotation.y = 0.5; t.add(l); prop(l, foldedSheet(0.17, 0.25), loose(new THREE.MeshStandardMaterial({ color: 0xffffff, map: writing(kit), roughness: 0.95, side: THREE.DoubleSide })));
    prop(l, new THREE.CylinderGeometry(0.014, 0.016, 0.005, 20), loose(new THREE.MeshStandardMaterial({ color: 0x9c241f, roughness: 0.45 })), 0.04, 0.014, 0.112); t.updateWorldMatrix(true, false); letterAt.copy(g.worldToLocal(l.getWorldPosition(new THREE.Vector3()))); }
  // on top of the north shelves, a thick blue book tied shut with a red ribbon
  { const q = spot(1.7, -(IN - 0.24), 0.3); q.position.y = F + 2.67; prop(q, box(0.44, 0.13, 0.32), loose(new THREE.MeshStandardMaterial({ color: 0x24406e, roughness: 0.6 })), 0, 0.065, 0); const red = loose(new THREE.MeshStandardMaterial({ color: 0xb02a22, roughness: 0.7 })); prop(q, box(0.035, 0.137, 0.328), red, 0, 0.066, 0); prop(q, box(0.448, 0.137, 0.035), red, 0, 0.066, 0); for (const e of [-1, 1]) { const b = prop(q, new THREE.TorusGeometry(0.05, 0.011, 8, 20), red, e * 0.05, 0.15, 0); b.rotation.set(1.2, 0, e * 0.4); } }
  await nextFrame();

  /* ---- worlds ---- */
  const worlds = hangWorlds(g, kit, loose, brass), model = islandModel(kit, loose); await nextFrame();
  const plinth = spot(-4.35, -2.55, 0.5); table(plinth, 2.2, 1.9, 0.72, walnut); model.position.set(0, 1.28, 0); plinth.add(model);
  { const c = Math.cos(0.5), n = Math.sin(0.5); kit.segs.push({ ax: X - 4.35 - c * 0.3, az: Z - 2.55 + n * 0.3, bx: X - 4.35 + c * 0.3, bz: Z - 2.55 - n * 0.3, r: 0.95 }); }

  /* ---- the lamp's cord, and a clock ---- */
  const lampAt = nook.localToWorld(new THREE.Vector3(1.62, 1.35, -0.95)), cord = new THREE.Group(); cord.position.set(1.62 - 0.12, 1.6, -0.95 + 0.14); nook.add(cord);
  { const string = prop(cord, new THREE.CylinderGeometry(0.0035, 0.0035, 0.34, 6), loose(new THREE.MeshStandardMaterial({ color: 0xe8d9b0, roughness: 0.9 })), 0, -0.17, 0), bead = prop(cord, new THREE.SphereGeometry(0.018, 16, 12), brass, 0, -0.35, 0); for (const o of [string, bead]) o.userData.area = ""; }
  const clock = makeClock(kit, loose, brass); clock.group.position.set(-0.55, F + 2.665, IN - 0.24); clock.group.rotation.y = Math.PI; side(g, 2).add(clock.group);
  const dusk = { value: 1 }; let glows = true, pull = 0; // how lit the room is; whether the lamp is on; how far its cord is down
  /* the ending: once all seven points of the star are lit, the room goes dark, the model worlds shine like stars, and something appears */
  const lit7 = new Set<number>(); let ending = 0;
  const halos = worlds.balls.map((b, i) => { const s = (b.geometry as THREE.SphereGeometry).parameters.radius, h = new THREE.Mesh(new THREE.SphereGeometry(s * 2.6, 24, 16), new THREE.ShaderMaterial({ uniforms: { uOn: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    vertexShader: "varying float vF; void main() { vec3 n = normalize(normalMatrix * normal), v = normalize((modelViewMatrix * vec4(position, 1.0)).xyz); vF = pow(max(0.0, dot(n, v)), 1.6); // the far side of the sphere: brightest straight behind the world, gone at its rim gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uOn; varying float vF; void main() { gl_FragColor = vec4(vec3(1.0, 0.93, 0.78) * (vF * 1.6 + pow(vF, 6.0) * 3.0) * uOn, 1.0); }` })); h.renderOrder = 4; h.visible = false; h.userData.area = ""; b.parent!.add(h); b.userData.halo = h; b.userData.phase = i * 1.7; return h; });
  const unseen = makeUnseen(kit); unseen.group.position.set(X, Y + F + 2.15, Z - 0.2); room.add(unseen.group);

  kit.shadowed(out); kit.shadowed(g);
  g.traverse((o) => { if (o.userData.pane || o.userData.lace || o.userData.books) o.castShadow = false; });
  for (const h of halos) h.castShadow = h.receiveShadow = false;
  const shade = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(doorway.map(([x, y]) => new THREE.Vector2(x, y)))), new THREE.MeshBasicMaterial({ color: 0x120a16 })); shade.position.set(X, Y, Z + IN + 0.3); to.add(shade); // stands in for the room from far off
  let seen = false;
  return {
    room,
    /** How the eye settles in the room: its deep colours are lifted, and the glare by the windows held back. */
    eye: "1.6 / sqrt(max(dot(irradiance, vec3(0.333)), 0.05))",
    indoors: (x: number, z: number) => Math.max(Math.abs(x - X), Math.abs(z - Z), (Math.abs(x - X) + Math.abs(z - Z)) * Math.SQRT1_2) < IN + 0.4,
    /** What can be read here: where it lies, how high, and from how near. The letter comes first, as it takes a closer look. */
    clock: { x: X + (IN - 0.24), z: Z + 0.55 },
    /** Everything in here, and whatever is hung here later, grows dark with the lamp. `left`: how much of its light stays. */
    dims(o: THREE.Object3D, left = 0.1) { darken(o, dusk, left); },
    /** Pull the lamp's cord. */
    lamp() { glows = !glows; pull = 1; },
    /** How far the ending has come, from 0 to 1, for checks. */
    get ending() { return ending; },
    set ending(v: number) { ending = v; },
    readables: [{ kind: "deed", say: "Pull the lamp’s cord", x: lampAt.x, z: lampAt.z, y: lampAt.y, near: 1.6 }, { kind: "letter", x: X + letterAt.x, z: Z + letterAt.z, y: Y + letterAt.y, near: 1.9 }, { kind: "book", x: X, z: Z - 3.55, y: Y + F + 1.1, near: 4.2 }] as Readable[],
    /** Light the star's point for an idea from the Philosophy page, in the order they have there. */
    shine(idea: string) {
      const i = IDEAS.indexOf(idea); if (i < 0 || lit7.has(i)) return; lit7.add(i);
      const turn = (n: number) => (n === 6 ? 0 : (n + 1.5) * TURN), at = (a: number, r: number) => [Math.sin(a) * r, 0, Math.cos(a) * r], tip = at((i + 1) * TURN, 3.1), l = at(turn((i + 6) % 7), 1.18), r = at(turn(i), 1.18), g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([...l, ...tip, 0, 0, 0, 0, 0, 0, ...tip, ...r], 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(12), 2)); g.computeVertexNormals();
      const [deep, light] = HUES[i + 1], m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...(deep.map((d, n) => (d + light[n]) * 0.75) as Pt3)), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.position.y = F + 0.006; m.name = "shine"; room.add(m);
    },
    /** Take the picture that the frosted windows show. Call it once the room has its light. */
    frost() {
      const was = room.visible; room.visible = true; shade.visible = false;
      within.value = kit.around(new THREE.Vector3(X, Y + 6.2, Z), 128); lit.value = 1;
      room.visible = was; shade.visible = !was; darken(room, dusk, 0.085);
    },
    update(t: number, dt: number, cam: THREE.Vector3) {
      const near = Math.hypot(cam.x - X, cam.z - Z) < 70;
      if (near !== room.visible || !seen) { room.visible = near; shade.visible = !near; if (near && !seen) kit.reshade(); seen ||= near; }
      if (!near) return;
      worlds(t); model.position.y = 1.28 + 0.02 * Math.sin(t * 0.5); model.rotation.y = -0.3 + t * 0.035; clock.update(t);
      const inside = Math.max(Math.abs(cam.x - X), Math.abs(cam.z - Z), (Math.abs(cam.x - X) + Math.abs(cam.z - Z)) * Math.SQRT1_2) < IN - 0.3;
      if (dt) ending = THREE.MathUtils.clamp(ending + (lit7.size === IDEAS.length && inside ? dt / 7 : -dt / 2.5), 0, 1);
      const e = THREE.MathUtils.smoothstep(ending, 0, 0.45), show = THREE.MathUtils.smoothstep(ending, 0.4, 1);
      dusk.value += ((glows ? 1 : 0) * (1 - e) - dusk.value) * (dt ? Math.min(1, dt * 3.2) : 1); // a still picture shows where it settles pull = Math.max(0, pull - dt * 3); cord.position.y = 1.6 - 0.05 * Math.sin(Math.PI * pull);
      worlds.balls.forEach((b, i) => { const h = b.userData.halo as THREE.Mesh; h.visible = e > 0.01; (h.material as THREE.ShaderMaterial).uniforms.uOn.value = e * (0.75 + 0.25 * Math.sin(t * (1.3 + i * 0.37) + b.userData.phase)); });
      unseen.show(show, t, Math.atan2(cam.x - X, cam.z - (Z - 0.2)));
    },
  };
}

/* ---------- surfaces drawn in code ---------- */
/** Wood grain along each piece's longest side, worked out from its place, so no unwrapping is needed. */
function grain(m: THREE.MeshStandardMaterial, kit: Kit) {
  void kit;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = "varying vec3 vGrain;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vGrain = (modelMatrix * vec4(position, 1.0)).xyz;");
    sh.fragmentShader = `varying vec3 vGrain;
      float gh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float gn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y), mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); }
      ` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      { float a = gn(vGrain * vec3(38.0, 2.2, 38.0)), b = gn(vGrain * vec3(7.0, 0.8, 7.0) + 4.0), c = gn(vGrain * vec3(120.0, 9.0, 120.0)); diffuseColor.rgb *= 0.72 + 0.3 * a + 0.22 * b - 0.12 * c; }`);
  };
  m.customProgramCacheKey = () => "grain";
}
/** The vault, dark as the top of the painting: brushed outward from the crown, wine red there, then violet and midnight blue. */
function vaultPaint(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = "varying vec3 vVault;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n vVault = (modelMatrix * vec4(position, 1.0)).xyz - vec3(${X.toFixed(1)}, ${(Y + TOP).toFixed(2)}, ${Z.toFixed(1)});`);
    sh.fragmentShader = `varying vec3 vVault;
      float vh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float vn(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(vh(i), vh(i + vec2(1,0)), f.x), mix(vh(i + vec2(0,1)), vh(i + vec2(1,1)), f.x), f.y); }
      ` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      {
        float r = length(vVault.xz) / 9.2, a = atan(vVault.x, vVault.z);
        float up = vVault.y / 6.2, streak = vn(vec2(a * 26.0 + vn(vec2(a * 5.0, r * 4.0)) * 3.0, r * 7.0)), fine = vn(vec2(a * 90.0, r * 16.0)), cloud = vn(vVault.xz * 0.55 + 7.0);
        vec3 c = mix(vec3(0.30, 0.045, 0.12), vec3(0.15, 0.065, 0.27), smoothstep(0.05, 0.42, r + (cloud - 0.5) * 0.25));
        c = mix(c, vec3(0.05, 0.065, 0.20), smoothstep(0.42, 0.95, r + (cloud - 0.5) * 0.4));
        diffuseColor.rgb = c * (0.45 + 0.8 * streak + 0.35 * fine) * (0.8 + 0.5 * cloud) + 0.0 * up;
      }`);
  };
  m.customProgramCacheKey = () => "vault";
}
let roofCache: THREE.MeshStandardMaterial | null = null;
export function roofMat(kit: Kit) {
  const t = (n: string, color = false) => { const c = kit.scan(n, color).clone(); c.needsUpdate = true; return c; };
  return roofCache ??= kit.nm("roof", new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, map: t("clay_roof_tiles_02_col", true), normalMap: t("clay_roof_tiles_02_nrm"), roughnessMap: t("clay_roof_tiles_02_rgh") }));
}
/** The floor: dark stone laid in rounds, with a star of seven points, one towards each window and in its colour. */
function starFloor(kit: Kit) {
  const t = kit.picture(kit.fancy ? 2048 : 1024, (c, D) => {
    const r = kit.dice(77), m = D / (2 * (IN / Math.cos(Math.PI / 8))), at = (a: number, d: number): Pt => [D / 2 + Math.sin(a) * d * m, D / 2 + Math.cos(a) * d * m];
    c.fillStyle = "#2c2433"; c.fillRect(0, 0, D, D);
    for (let ring = 0; ring < 14; ring++) { // wedges of slate
      const r0 = 0.72 * ring, r1 = r0 + 0.72, n = Math.max(6, Math.round((Math.PI * 2 * (r0 + 0.36)) / 0.95));
      for (let i = 0; i < n; i++) { const a0 = ((i + (ring % 2) / 2) / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / n, l = 0.75 + r() * 0.5; c.fillStyle = `rgb(${62 * l},${50 * l},${74 * l})`; c.beginPath(); for (let q = 0; q <= 8; q++) c.lineTo(...at(a0 + ((a1 - a0) * q) / 8, r1)); for (let q = 8; q >= 0; q--) c.lineTo(...at(a0 + ((a1 - a0) * q) / 8, r0)); c.closePath(); c.fill(); c.strokeStyle = "#17111d"; c.lineWidth = 0.022 * m; c.stroke(); }
    }
    for (let i = 0; i < 1600; i++) { const [x, y] = at(r() * 6.3, Math.sqrt(r()) * 9); c.strokeStyle = `rgba(${r() < 0.5 ? "190,170,200" : "15,8,20"},${0.04 + r() * 0.08})`; c.lineWidth = 0.5 + r() * 2; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60, x + (r() - 0.5) * 110, y + (r() - 0.5) * 110, x + (r() - 0.5) * 160, y + (r() - 0.5) * 160); c.stroke(); }
    const ring = (d: number, w: number, col: string) => { c.strokeStyle = col; c.lineWidth = w * m; c.beginPath(); c.arc(D / 2, D / 2, d * m, 0, 7); c.stroke(); };
    ring(3.55, 0.5, "#8a7362"); ring(3.82, 0.05, "#c9a255"); ring(3.28, 0.05, "#c9a255");
    for (let i = 0; i < 56; i++) { const a = (i / 56) * Math.PI * 2; c.fillStyle = i % 2 ? "#5c2a30" : "#d2b98a"; c.beginPath(); c.moveTo(...at(a, 3.38)); c.lineTo(...at(a + 0.045, 3.55)); c.lineTo(...at(a, 3.72)); c.lineTo(...at(a - 0.045, 3.55)); c.fill(); }
    c.fillStyle = "#231a2b"; c.beginPath(); c.arc(D / 2, D / 2, 3.25 * m, 0, 7); c.fill();
    // the star: every point runs to the two inner corners beside it
    const a = [1, 2, 3, 4, 5, 6, 7].map((k) => k * TURN), hex = (v: number[], k: number) => `rgb(${v.map((q) => Math.round(255 * Math.pow(q * k, 1 / 2.2))).join(",")})`;
    const mid = (i: number) => (i === 6 ? 0 : (a[i] + a[i + 1]) / 2); // between two points; the widest gap faces the door
    for (let i = 0; i < 7; i++) {
      const [deep, light] = HUES[i + 1], L = mid((i + 6) % 7), R = mid(i), tip = at(a[i], 3.1), l = at(L, 1.18), q = at(R, 1.18), o: Pt = [D / 2, D / 2];
      for (const [p, shade] of [[l, 0.42], [q, 0.75]] as [Pt, number][]) { c.fillStyle = hex(deep.map((d, n) => d * 0.55 + light[n] * 0.45), shade); c.beginPath(); c.moveTo(...tip); c.lineTo(...p); c.lineTo(...o); c.closePath(); c.fill(); c.strokeStyle = "#d3ab5c"; c.lineWidth = 0.028 * m; c.stroke(); }
    }
    c.fillStyle = "#d9c08a"; c.beginPath(); c.arc(D / 2, D / 2, 0.34 * m, 0, 7); c.fill(); c.strokeStyle = "#8c6a2c"; c.stroke();
    c.lineWidth = 0.1 * m; c.strokeStyle = "#b08c50"; c.beginPath(); for (let k = 0; k < 9; k++) c.lineTo(...at((k + 0.5) * TURN, (IN - 0.75) / Math.cos(Math.PI / 8))); c.stroke();
  }, true);
  t.anisotropy = 8; t.flipY = true;
  return t;
}
function quilt(kit: Kit, a: string, b: string, line: string) {
  const t = kit.picture(256, (c, D) => { c.fillStyle = a; c.fillRect(0, 0, D, D); const u = D / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? b : a; c.beginPath(); c.moveTo((i + 0.5) * u, j * u); c.lineTo((i + 1) * u, (j + 0.5) * u); c.lineTo((i + 0.5) * u, (j + 1) * u); c.lineTo(i * u, (j + 0.5) * u); c.fill(); c.strokeStyle = line; c.lineWidth = 3; c.stroke(); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); return t;
}
function rug(kit: Kit) {
  const t = kit.picture(512, (c, D) => {
    c.fillStyle = "#5f7a2c"; c.fillRect(0, 0, D, D); c.fillStyle = "#a9ad4a"; c.fillRect(D * 0.09, D * 0.12, D * 0.82, D * 0.76); c.strokeStyle = "#c98a3a"; c.lineWidth = 6; c.strokeRect(D * 0.05, D * 0.07, D * 0.9, D * 0.86); c.strokeRect(D * 0.09, D * 0.12, D * 0.82, D * 0.76);
    c.fillStyle = "#3f5a2a"; for (let i = 0; i < 26; i++) for (const y of [0.075, 0.885]) { const x = D * (0.06 + i * 0.0345); c.beginPath(); c.moveTo(x, D * (y + 0.04)); c.lineTo(x + D * 0.017, D * y); c.lineTo(x + D * 0.034, D * (y + 0.04)); c.fill(); }
    const r = kit.dice(5); for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${r() < 0.5 ? "255,250,190" : "40,50,10"},0.09)`; c.fillRect(r() * D, r() * D, 2, 6); }
  });
  t.anisotropy = 8; return t;
}

/* ---------- small things ---------- */
/** One book standing on y = 0, a metre in every direction before it is scaled: rounded spine to -z, cream pages on top. */
function bookShape(fine: boolean) {
  const P: number[] = [], C: number[] = [], n = fine ? 4 : 1, quad = (a: number[], b: number[], c: number[], d: number[], col: number[]) => { for (const p of [a, b, c, a, c, d]) { P.push(...p); C.push(...col); } };
  const cut: [number, number][] = Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1; return [t * 0.5, -0.09 * Math.sqrt(Math.max(0, 1 - t * t))]; });
  const bands = fine ? [0, 0.12, 0.15, 0.3, 0.33, 0.7, 0.73, 0.86, 0.89, 1] : [0, 1];
  for (let j = 0; j + 1 < bands.length; j++) { const k = j % 2 ? 0.45 : 1; for (let i = 0; i < n; i++) { const [x0, z0] = cut[i], [x1, z1] = cut[i + 1]; quad([x1, bands[j], z1], [x0, bands[j], z0], [x0, bands[j + 1], z0], [x1, bands[j + 1], z1], [k, k, k]); } }
  quad([-0.5, 0, 0], [-0.5, 0, 1], [-0.5, 1, 1], [-0.5, 1, 0], [0.9, 0.9, 0.9]); quad([0.5, 0, 1], [0.5, 0, 0], [0.5, 1, 0], [0.5, 1, 1], [0.9, 0.9, 0.9]); quad([-0.5, 1, 1], [0.5, 1, 1], [0.5, 1, 0], [-0.5, 1, 0], [1.3, 1.25, 1.1]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
function pillow() { const g = new THREE.SphereGeometry(0.5, 24, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const s = (v: number) => Math.sign(v) * Math.pow(Math.abs(v) * 2, 0.55) / 2; p.setXYZ(i, s(p.getX(i)) * 0.5, s(p.getY(i)) * 0.4, p.getZ(i) * 0.2); } g.computeVertexNormals(); return g; }
type Put = (into: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x?: number, y?: number, z?: number, turn?: number) => THREE.Mesh;
function chair(q: THREE.Object3D, put: Put, wood: THREE.Material, cloth: THREE.Material) {
  put(q, new THREE.BoxGeometry(0.52, 0.06, 0.5), wood, 0, 0.43, 0); put(q, new THREE.BoxGeometry(0.46, 0.06, 0.44), cloth, 0, 0.485, 0);
  for (const e of [-1, 1]) { put(q, new THREE.BoxGeometry(0.045, 0.42, 0.045), wood, e * 0.23, 0.21, 0.22); put(q, new THREE.BoxGeometry(0.045, 1.12, 0.045), wood, e * 0.23, 0.56, -0.23); }
  for (const y of [0.7, 0.88, 1.06]) put(q, new THREE.BoxGeometry(0.46, 0.09, 0.03), wood, 0, y, -0.23);
}
/** The Magician's Castle, open: two leaves rising from the gutter, lines of text on one side and a drawing of a tower on the other. */
function openBook(kit: Kit, loose: (m: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial) {
  const q = new THREE.Group(); q.position.y = 0.03;
  const page = kit.picture(1024, (c, D) => {
    c.fillStyle = "#f0e4c8"; c.fillRect(0, 0, D, D); const r = kit.dice(3);
    for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(150,110,60,${r() * 0.05})`; c.beginPath(); c.arc(r() * D, r() * D, r() * 26, 0, 7); c.fill(); }
    c.fillStyle = "#3a2a22"; c.textAlign = "center"; c.font = "600 44px Georgia, serif"; c.fillText("The Magician’s", D * 0.75, 190); c.fillText("Castle", D * 0.75, 244); c.fillStyle = "#a8322a"; c.fillRect(D * 0.65, 278, D * 0.2, 4);
    c.fillStyle = "rgba(50,38,34,0.72)"; for (let i = 0; i < 26; i++) { const y = 330 + i * 23; let x = D * 0.565; while (x < D * (i % 9 === 8 ? 0.78 : 0.93)) { const w = 14 + r() * 48; c.fillRect(x, y, Math.min(w, D * 0.94 - x), 7); x += w + 9; } }
    // the tower on its rock
    c.strokeStyle = "#4a352c"; c.lineWidth = 4; c.lineJoin = "round"; const l = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
    l(170, 760, 205, 640, 200, 420, 180, 420, 180, 380, 330, 380, 330, 420, 310, 420, 312, 640, 350, 760); l(180, 380, 255, 210, 330, 380); l(255, 210, 255, 160, 300, 176, 255, 192); l(110, 860, 170, 760, 350, 760, 420, 850); l(90, 880, 440, 872);
    for (const [x, y] of [[255, 470], [255, 560]]) { c.beginPath(); c.arc(x, y, 18, Math.PI, 0); c.lineTo(x + 18, y + 40); c.lineTo(x - 18, y + 40); c.closePath(); c.stroke(); }
    for (let i = 0; i < 60; i++) { const y = 400 + r() * 350; l(290 + r() * 12, y, 312, y + 8); }
    c.fillStyle = "rgba(60,40,20,0.16)"; const s = c.createLinearGradient(D * 0.44, 0, D * 0.56, 0); s.addColorStop(0, "rgba(60,40,20,0)"); s.addColorStop(0.5, "rgba(60,40,20,0.55)"); s.addColorStop(1, "rgba(60,40,20,0)"); c.fillStyle = s; c.fillRect(D * 0.44, 0, D * 0.12, D);
  }, true);
  page.anisotropy = 8;
  const leaf = new THREE.PlaneGeometry(0.72, 0.5, 40, 1).rotateX(-Math.PI / 2), p = leaf.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = Math.abs(p.getX(i)) / 0.36; p.setY(i, 0.012 + 0.05 * Math.pow(Math.sin(Math.min(1, u * 1.05 + 0.02) * Math.PI * 0.62), 0.8) * (1 - 0.35 * u)); } leaf.computeVertexNormals();
  q.add(new THREE.Mesh(leaf, loose(new THREE.MeshStandardMaterial({ map: page, roughness: 0.95 }))), new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.012, 0.53), loose(new THREE.MeshStandardMaterial({ color: 0x7c241f, roughness: 0.6 }))));
  return q;
}
/** Models of worlds, hung from the vault on thin chains and slowly turning. */
function hangWorlds(g: THREE.Object3D, kit: Kit, loose: (m: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial, brass: THREE.Material) {
  const globe = (seed: number, sea: string, lands: string[], bands = false) => kit.picture(512, (c, D) => {
    const r = kit.dice(seed); c.fillStyle = sea; c.fillRect(0, 0, D, D);
    if (bands) for (let y = 0; y < D; y += 6 + r() * 26) { c.fillStyle = lands[Math.floor(r() * lands.length)]; c.globalAlpha = 0.35 + r() * 0.5; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= D; x += 16) c.lineTo(x, y + 5 * Math.sin((x / D) * Math.PI * 2 * 3 + seed + y)); c.lineTo(D, y + 26); c.lineTo(0, y + 26); c.fill(); }
    else for (let i = 0; i < 15; i++) { const x = r() * D, y = D * (0.15 + r() * 0.7), n = 7 + r() * 9; c.fillStyle = lands[i % lands.length]; for (let k = 0; k < n; k++) { const px = x + (r() - 0.5) * 95, py = y + (r() - 0.5) * 62, s = 9 + r() * 26; for (const w of [-D, 0, D]) { c.beginPath(); c.ellipse(px + w, py, s * 1.3, s, r(), 0, 7); c.fill(); } } }
    c.globalAlpha = 1; for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(${r() < 0.5 ? "255,240,200" : "20,10,30"},0.06)`; c.fillRect(r() * D, r() * D, 3, 3); }
  });
  const kinds = [globe(1, "#2f6f8a", ["#c9a45a", "#8a9a4a", "#e0c98a"]), globe(2, "#b5562c", ["#e0a04a", "#7c2f2f", "#d8784a"], true), globe(3, "#e6d9c0", ["#5c7a8c", "#3f5a6a"]), globe(4, "#3a3a6c", ["#a48ac8", "#d8b3c4", "#6a84cc"], true), globe(5, "#4f7a4a", ["#d8c36a", "#9cb06a", "#f0e4c0"])];
  // distance and bearing from the middle, height, size, and whether it wears a ring
  const each = ([[4.1, 0.95, 5.7, 0.5, 0, 0], [3.6, 5.45, 6.7, 0.72, 1, 1], [2.1, 3.5, 7.9, 0.42, 2, 0], [4.9, 2.3, 7.2, 0.4, 3, 1], [1.2, 1.2, 9.3, 0.6, 4, 0]] as const).map(([d, a, h, s, k, ring], i) => {
    const w = new THREE.Group(), x = Math.sin(a) * d, z = Math.cos(a) * d; w.position.set(x, h, z); g.add(w);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(s, 48, 32), loose(new THREE.MeshStandardMaterial({ map: kinds[k], roughness: 0.55, name: "world" }))), tilt = new THREE.Group();
     tilt.rotation.z = 0.3; tilt.add(ball); w.add(tilt);
    const hoop = (r: number, rx: number, ry: number, t = 0.012) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 72), brass); m.rotation.set(rx, ry, 0); w.add(m); return m; };
    hoop(s * 1.16, 0, 0.3); hoop(s * 1.16, Math.PI / 2, 0, 0.018);
    if (ring) { const m = new THREE.Mesh(new THREE.RingGeometry(s * 1.4, s * 1.95, 72).rotateX(-Math.PI / 2), loose(new THREE.MeshStandardMaterial({ color: k === 1 ? 0xd9b06a : 0xb9a0c8, roughness: 0.7, side: THREE.DoubleSide }))); tilt.add(m); }
    const r = d / IN, up = TOP + RISE * Math.pow(Math.max(0, 1 - r), 0.56) - h - s * 1.16, chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, up, 6), brass); chain.position.y = s * 1.16 + up / 2; w.add(chain);
    w.traverse((o) => { o.userData.area = undefined; }); ball.userData.area = ""; // the ball turns, so it is never baked
    return { ball, w, v: 0.09 - i * 0.012 };
  });
  return Object.assign((t: number) => each.forEach((e, i) => { e.ball.rotation.y = t * e.v * 2.4; e.w.rotation.y = 0.35 * Math.sin(t * 0.07 + i * 2) + t * 0.02; }), { balls: each.map((e) => e.ball) });
}
/** Let what hangs under `o` grow dark as `dusk` goes from 1 to 0. Windows, the lit points of the star and the star itself keep their light; the worlds keep some. */
function darken(o: THREE.Object3D, dusk: { value: number }, left: number) {
  o.traverse((c) => {
    const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (!m || Array.isArray(m) || m.type !== "MeshStandardMaterial" || m.userData.dusk || /^pane/.test(m.name)) return;
    const before = m.onBeforeCompile, key = m.customProgramCacheKey(), keep = m.name === "starfloor" ? 0.55 : m.name === "world" ? 0.4 : left; m.userData.dusk = true;
    m.onBeforeCompile = (sh, r) => { before.call(m, sh, r); sh.uniforms.uDusk = dusk; sh.fragmentShader = "uniform float uDusk;\n" + sh.fragmentShader.replace("#include <tonemapping_fragment>", `gl_FragColor.rgb *= mix(vec3(${(keep * 0.9).toFixed(3)}, ${(keep * 0.8).toFixed(3)}, ${(keep * 1.25).toFixed(3)}), vec3(1.0), uDusk);\n#include <tonemapping_fragment>`); };
    m.customProgramCacheKey = () => key + "|dusk" + keep; m.needsUpdate = true;
  });
}
/** A mantel clock on the shelves. It ticks like any other, but whatever hour it shows, it is not this one. */
function makeClock(kit: Kit, loose: (m: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial, brass: THREE.Material) {
  const group = new THREE.Group(), wood = loose(new THREE.MeshStandardMaterial({ color: 0x5a2416, roughness: 0.4 })), box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.userData.area = ""; group.add(q); return q; };
  { const s = new THREE.Shape(); s.moveTo(-0.23, 0); s.lineTo(0.23, 0); s.lineTo(0.23, 0.3); s.absarc(0, 0.3, 0.23, 0, Math.PI, false); s.lineTo(-0.23, 0); add(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 24 }), wood, 0, 0.05, -0.1); add(box(0.56, 0.05, 0.28), wood, 0, 0.025, 0); }
  add(new THREE.TorusGeometry(0.182, 0.012, 10, 48), brass, 0, 0.35, 0.115); for (const e of [-1, 1]) add(new THREE.SphereGeometry(0.022, 14, 10), brass, e * 0.24, 0.07, 0.12);
  const face = kit.picture(256, (c, D) => { c.fillStyle = "#efe2c2"; c.fillRect(0, 0, D, D); c.translate(D / 2, D / 2); c.fillStyle = "#2a1c18"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `600 ${D * 0.105}px "Playfair Display", Georgia, serif`; ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((n, i) => { c.save(); c.rotate((i / 12) * Math.PI * 2); c.translate(0, -D * 0.375); c.fillText(n, 0, 0); c.restore(); }); for (let i = 0; i < 60; i++) { c.save(); c.rotate((i / 60) * Math.PI * 2); c.fillRect(-0.7, -D * 0.47, i % 5 ? 1.2 : 2.6, D * 0.025); c.restore(); } });
  add(new THREE.CircleGeometry(0.175, 48), loose(new THREE.MeshStandardMaterial({ map: face, roughness: 0.7 })), 0, 0.35, 0.114);
  const dark = loose(new THREE.MeshStandardMaterial({ color: 0x18110f, roughness: 0.5 })), hand = (l: number, w: number, z: number) => { const h = add(new THREE.BoxGeometry(w, l, 0.003).translate(0, l * 0.38, 0), dark, 0, 0.35, z); return h; }, hours = hand(0.1, 0.012, 0.118), minutes = hand(0.15, 0.008, 0.121), seconds = hand(0.16, 0.003, 0.124);
  return { group, update(t: number) {
    const now = new Date(), m = now.getHours() * 60 + now.getMinutes(), off = 217 + 95 * Math.sin(t * 0.011), wrong = m + off - t * 0.4, turn = Math.PI * 2; // two to five hours out, and drifting
    hours.rotation.z = -(wrong / 720) * turn; minutes.rotation.z = -(wrong / 60) * turn; const s = Math.floor(t), k = Math.min(1, (t - s) * 9); seconds.rotation.z = ((s + k * k * (3 - 2 * k)) / 60) * turn; // the second hand steps, the other way round
  } };
}
/** A model of Ouranos itself, both lands and their bridges, hanging over its table. One metre to 165. */
function islandModel(kit: Kit, loose: (m: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial) {
  const k = 1 / 165, q = new THREE.Group(), w = new THREE.Group(); q.add(w); w.scale.setScalar(k); w.position.set(42 * k, 0, 85 * k);
  const turf = loose(new THREE.MeshStandardMaterial({ color: 0x6f8a3c, roughness: 1 })), rock = loose(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })), white = loose(new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.7 })), clay = loose(new THREE.MeshStandardMaterial({ color: 0xb9603a, roughness: 0.9 }));
  const far = new THREE.Group(); far.position.set(MID.x, 0, MID.z); w.add(far); const farH = (x: number, z: number) => farGround(x + MID.x, z + MID.z);
  for (const [to, top, under] of [[w, landTop(kit.homeGround, 4), landUnder(kit.homeGround, 0.32)], [far, land.landTop(farH, 4.5), land.landUnder(farH, 0.3)]] as const) to.add(new THREE.Mesh(top, turf), new THREE.Mesh(under.cliffs, rock), new THREE.Mesh(under.root, rock));
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, turn = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = turn; w.add(o); };
  const dome = (r: number, x: number, y: number, z: number, h: number) => { add(new THREE.CylinderGeometry(r, r * 1.08, h, 24), white, x, y + h / 2, z); add(new THREE.SphereGeometry(r * 0.94, 24, 12, 0, 7, 0, Math.PI / 2), white, x, y + h, z); };
  dome(12, 0, 0, 0, 7); dome(3.6, 0, 4, -57, 5); for (const e of [-1, 1]) { dome(3.4, e * 57, 3.4, -15, 4.5); add(new THREE.BoxGeometry(31, 7, 11), white, e * 30, 3.5, 27); add(new THREE.CylinderGeometry(0.1, 6.6, 3, 4, 1).rotateY(Math.PI / 4).scale(3.3, 1, 1.2), clay, e * 30, 8.5, 27); }
  dome(16, HOUSE.x, HOUSE.y, HOUSE.z, 16); add(new THREE.CylinderGeometry(10, 10, 13, 8).rotateY(Math.PI / 8), white, X, Y + 6.5, Z); add(new THREE.ConeGeometry(10.6, 11, 8).rotateY(Math.PI / 8), clay, X, Y + 18.5, Z);
  for (const b of BRIDGES) {
    const n = 14, turn = Math.atan2(b.dx, b.dz);
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n, x = b.a[0] + b.dx * b.len * f, z = b.a[1] + b.dz * b.len * f, y = deckY(b, b.len * f);
      const plank = new THREE.BoxGeometry(3.4, 0.9, b.len / n + 0.4).rotateX(-Math.atan2(deckY(b, b.len * (i + 1) / n) - deckY(b, b.len * i / n), b.len / n)); add(plank, clay, x, y, z, turn);
    }
  }
  // one mesh for each colour
  w.updateMatrixWorld(true);
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>(), keep = ["position", "normal", "color"];
  w.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const f = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld); for (const n of Object.keys(f.attributes)) if (!keep.includes(n) || (n === "color" && m.material !== rock)) f.deleteAttribute(n); by.set(m.material as THREE.Material, [...(by.get(m.material as THREE.Material) ?? []), f]); });
  q.clear(); for (const [m, list] of by) q.add(new THREE.Mesh(mergeGeometries(list)!, m));
  q.rotation.y = -0.3;
  return q;
}

/** A sheet of paper with two creases, lying not quite flat. The top of its writing is towards -z. */
function foldedSheet(w: number, d: number) {
  const o = new THREE.PlaneGeometry(w, d, 1, 12).rotateX(-Math.PI / 2), p = o.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = p.getZ(i) / d + 0.5, k = Math.abs(((v * 3) % 1) - 0.5) * 2; p.setY(i, 0.003 + (v < 1 / 3 ? 0.028 * (1 - v * 3) ** 1.6 : v > 2 / 3 ? 0.012 * (v * 3 - 2) : 0) + 0.0015 * k); }
  o.computeVertexNormals(); return o;
}
/** Lines of handwriting, too small to read from the sofa. */
function writing(kit: Kit) {
  return kit.picture(256, (c, D) => {
    const r = kit.dice(77); c.fillStyle = "#ecdcb6"; c.fillRect(0, 0, D, D);
    c.strokeStyle = "rgba(38,42,84,0.8)"; c.lineWidth = 1.5;
    for (let j = 0; j < 17; j++) { const y = 24 + j * 12.4, end = j % 6 === 5 ? 110 + r() * 60 : 226 - r() * 14; let x = 28; while (x < end) { const w = 8 + r() * 22; c.beginPath(); c.moveTo(x, y); for (let u = 0; u < w; u += 2.6) c.lineTo(x + u, y - r() * 5 + 1.5); c.stroke(); x += w + 5; } }
    c.fillStyle = "rgba(120,80,36,0.18)"; for (const y of [D / 3, (2 * D) / 3]) c.fillRect(0, y - 1.5, D, 3);
  });
}

/** The sign at the end: midnight blue with a gold line round it and a small star, lettered by hand. */
function signboard(kit: Kit) {
  return kit.picture(1024, (c, D) => {
    const g = c.createRadialGradient(D * 0.5, D * 0.4, D * 0.05, D * 0.5, D * 0.5, D * 0.75); g.addColorStop(0, "#34336a"); g.addColorStop(1, "#14122e"); c.fillStyle = g; c.fillRect(0, 0, D, D);
    c.strokeStyle = "#d9b566"; c.lineWidth = D * 0.012; c.strokeRect(D * 0.04, D * 0.04, D * 0.92, D * 0.92); c.lineWidth = D * 0.003; c.strokeRect(D * 0.062, D * 0.062, D * 0.876, D * 0.876);
    c.fillStyle = "#e6c67c"; c.beginPath(); for (let i = 0; i < 14; i++) { const a = (i * Math.PI) / 7 - Math.PI / 2, r = D * (i % 2 ? 0.026 : 0.066); c.lineTo(D * 0.5 + Math.cos(a) * r, D * 0.185 + Math.sin(a) * r); } c.fill();
    c.fillStyle = "#f6ead0"; c.textAlign = "center"; c.font = `600 ${D * 0.115}px "Playfair Display", Georgia, serif`; c.fillText(SIGN.title, D / 2, D * 0.385);
    c.font = `${D * 0.062}px "Playfair Display", Georgia, serif`; SIGN.words.forEach((l, i) => c.fillText(l, D / 2, D * (0.51 + i * 0.09)));
    c.fillStyle = "#e6c67c"; c.font = `italic ${D * 0.075}px "Playfair Display", Georgia, serif`; c.fillText(SIGN.by, D / 2, D * 0.86);
  });
}
/**
 * What appears at the end, standing in the air over the star in a soft light of its own: a painting never shown before with Ari's words
 * beneath it, or, until there is one, a painted sign that asks the visitor to subscribe.
 */
function makeUnseen(kit: Kit) {
  const group = new THREE.Group(), U = UNSEEN, fade = { value: 0 }; group.visible = false; group.userData.area = "";
  const art = U.picture ? new THREE.TextureLoader().load(asset(U.picture)) : signboard(kit);
  art.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(U.w, U.h), new THREE.MeshBasicMaterial({ map: art, transparent: true, opacity: 0, depthWrite: false })); group.add(face);
  const words = kit.picture(512, (c, D) => { c.clearRect(0, 0, D, D); c.fillStyle = "#f4e9cf"; c.textAlign = "center"; c.font = `italic ${D * 0.055}px "Playfair Display", Georgia, serif`; U.words.forEach((l, i) => c.fillText(l, D / 2, D * (0.18 + i * 0.09))); });
  words.colorSpace = THREE.SRGBColorSpace;
  const said = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: words, transparent: true, opacity: 0, depthWrite: false })); said.position.y = -U.h / 2 - 0.75; group.add(said);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(U.w * 2.4, U.h * 2.2), new THREE.ShaderMaterial({ uniforms: { uOn: fade }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 q; void main() { q = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float uOn; varying vec2 q; void main() { float d = length(q * vec2(1.0, 1.1)); gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * smoothstep(0.5, 0.12, d) * uOn * 0.35, 1.0); }" }));
  glow.position.z = -0.02; glow.renderOrder = 3; face.renderOrder = 5; said.renderOrder = 5; group.add(glow);
  return {
    group,
    /** `toward`: which way the visitor stands, since it always turns its face to them. */
    show(k: number, t: number, toward: number) {
      group.visible = k > 0.001; if (!group.visible) return;
      fade.value = k; (face.material as THREE.MeshBasicMaterial).opacity = k; (said.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.smoothstep(k, 0.5, 1);
      group.rotation.y = toward + 0.04 * Math.sin(t * 0.3); // it turns a little, as if breathing
    },
  };
}
