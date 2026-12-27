/*
 * A pond in the hollow: still water with no made edge. It mirrors a picture of what stands around it, taken once, and lets the
 * eye down to a muddy floor where it is shallow or seen from above.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FAR_GROUND, groundLit } from "./baked";
import { farGround, JETTY, POND, shore } from "./far-map";
import { byStream } from "./garden-map";
import type { Kit } from "./kit";
import type { Mirror } from "./flow";
import { waterTime } from "./water";
import { DUSK } from "./dusk";

/** The boat's length, and where it lies on the water: x, z, and the cosine and sine of its turn. */
const BOAT = 3.1, afloat = { value: new THREE.Vector4(0, -1e4, 1, 0) };
export function makePond(kit: Kit) {
  // rings from the middle to just past the shore, where the ground comes up through the water
  const NA = 96, NR = 18, P: number[] = [], D: number[] = [], I: number[] = [];
  for (let i = 0; i <= NA; i++) {
    const a = (i / NA) * Math.PI * 2; let reach = POND.rz * 0.6; while (shore(POND.x + Math.sin(a) * reach, POND.z + Math.cos(a) * reach) < 0.7) reach += 0.05;
    for (let j = 0; j <= NR; j++) { const r = reach * Math.pow(j / NR, 0.7), x = POND.x + Math.sin(a) * r, z = POND.z + Math.cos(a) * r; P.push(x, POND.y, z); D.push((POND.y - farGround(x, z)) * (byStream(x, z)[0] < 2.4 ? 1 - THREE.MathUtils.smoothstep(shore(x, z), -0.5, 0.65) : 1)); } // it gives way to the stream where that leaves
  }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const k = i * (NR + 1) + j; I.push(k, k + 1, k + NR + 2, k, k + NR + 2, k + NR + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("depth", new THREE.Float32BufferAttribute(D, 1)); geo.setIndex(I);
  const seen = { value: null as THREE.CubeTexture | null }, has = { value: 0 }, envEve = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uEnvEve: envEve, uEve: DUSK, uT: waterTime, uBoat: afloat, uEnv: seen, uHas: has, uC: { value: new THREE.Vector3(POND.x, POND.y + 1.5, POND.z) }, uSun: { value: kit.sun }, tBed: { value: kit.scan("earth_col", true) } },
    vertexShader: "attribute float depth; varying vec3 vP; varying float vD; void main() { vP = position; vD = depth; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vP; varying float vD; uniform float uT, uHas, uEve, uEnvEve; uniform vec4 uBoat; uniform samplerCube uEnv; uniform vec3 uC, uSun; uniform sampler2D tBed;
      #include <common>
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      // what it mirrors stands on its banks: the picture is laid on an upright wall round the shore
      vec3 around(vec3 d) { vec2 R = vec2(${(POND.rx + 1.5).toFixed(1)}, ${(POND.rz + 1.5).toFixed(1)}); vec3 o = vP - uC; vec2 u = o.xz / R, v = d.xz / R; float a = max(dot(v, v), 1e-5), b = dot(u, v), t = (-b + sqrt(max(0.0, b * b - a * (dot(u, u) - 1.0)))) / a; vec3 at = o + d * min(t, 60.0); return mix(vec3(0.42, 0.5, 0.6), min(textureLod(uEnv, at, 0.6).rgb, vec3(6.0)), uHas); }
      /** Inside the boat, by the curve of its own planks: there is no water there. */
      bool dry(vec2 p) {
        vec2 b = p - uBoat.xy; b = vec2(b.x * uBoat.z - b.y * uBoat.w, b.x * uBoat.w + b.y * uBoat.z);
        float t = b.y / ${(BOAT / 2).toFixed(3)}, rise = 0.16 * t * t + (t > 0.0 ? 0.12 * t * t * t : 0.0), v = (0.34 + rise) / (0.46 + 0.55 * rise); if (abs(t) > 1.0 || v > 1.0) return false;
        float s = pow(v, 1.389); return abs(b.x) < 0.62 * pow(max(0.0, 1.0 - pow(abs(t * 1.02 - 0.08), 2.6)), 0.62) * (0.86 + 0.14 * v) * sqrt(max(0.0, 1.0 - s * s)) - 0.014;
      }
      void main() {
        if (dry(vP.xz)) discard;
        vec2 p = vP.xz; vec3 V = normalize(cameraPosition - vP);
        float px = length(fwidth(p)), calm = 1.0 - smoothstep(0.04, 0.3, px), gust = smoothstep(0.35, 0.8, n2(p * 0.22 + uT * vec2(0.11, 0.05))); // cat's paws: the wind roughens it in patches
        vec2 s = vec2(0.0);
        for (int i = 0; i < 6; i++) { float f = float(i), a = f * 2.4 + 0.7, k = 3.2 + f * 3.3; vec2 d = vec2(cos(a), sin(a)); s += d * cos(dot(p + 0.2 * sin(p.yx * 1.3 + uT * 0.3), d) * k + uT * sqrt(k) * 0.9 + f * 1.7); }
        s *= (0.004 + 0.012 * gust) * calm;
        // a fish rises now and then, and its ring spreads
        for (int l = 0; l < 3; l++) { float f = float(l), u = uT * 0.11 + f * 0.37, n = floor(u); u = fract(u) * 9.0; vec2 c = uC.xz + (vec2(h2(vec2(n, f)), h2(vec2(f + 7.0, n))) - 0.5) * vec2(19.0, 11.0), v = p - c; float d = length(v) + 1e-3, w = d - u * 0.55; if (u < 5.0) s += v / d * cos(w * 26.0) * exp(-w * w * 22.0) * 0.09 * exp(-u * 0.75) * calm; }
        vec3 N = normalize(vec3(-s.x, 1.0, -s.y)), R = reflect(-V, N); R.y = abs(R.y) + 0.01; R = normalize(R);
        float c = clamp(dot(N, V), 0.0, 1.0), F = 0.02 + 0.98 * pow(1.0 - c, 5.0);
        vec3 T = refract(-V, N, 0.752); float deep = max(vD, 0.0), go = deep / max(0.25, -T.y);
        vec2 q = p + T.xz * go;
        vec3 bed = texture2D(tBed, q * 0.45).rgb * vec3(0.9, 0.95, 0.75) * (0.75 + 0.5 * n2(q * 1.7)) * vec3(1.5, 1.3, 1.0);
        vec3 light = exp(-(go + deep) * vec3(2.6, 1.7, 2.2)), murk = vec3(0.03, 0.055, 0.032);
        vec3 under = murk * (1.0 - light) + bed * light, mir = around(R);
        // in the evening the bed fades into the dark, the surface turns to a mirror of the dusk, and what it mirrors takes the dusk's colour
        under *= mix(vec3(1.0), vec3(0.2, 0.23, 0.3), uEve); { float k = uEve * (1.0 - uEnvEve), lum = dot(mir, vec3(0.3, 0.59, 0.11)); mir = mix(mir, vec3(lum) * vec3(1.0, 0.74, 0.9) * 0.8, k * 0.85); } // until the dusk has its own picture, a day's sky is turned to the dusk's colours
        vec3 col = mix(under, mir, mix(F, 0.3 + 0.7 * F, uEve));
        col += vec3(3.4, 2.4, 1.52) * 6.0 * pow(max(0.0, dot(normalize(R), uSun)), 900.0) * smoothstep(0.5, 1.0, vD); // by the banks, plants and boat stand in its way
        if (uEve > 0.0) { // and a few small lights drift just under the surface, each brightening and fading in its own time
          vec2 g = p * 1.6; float sp = 0.0;
          for (int l = 0; l < 2; l++) { vec2 gg = g + float(l) * vec2(0.37, 0.71), cc = floor(gg); float hh = h2(cc + float(l) * 13.0); if (hh < 0.55) continue;
            vec2 at = cc + 0.5 + 0.32 * vec2(sin(uT * 0.21 + hh * 31.0), cos(uT * 0.17 + hh * 17.0)); float d = length(gg - at), tw = 0.5 + 0.5 * sin(uT * (0.6 + hh) + hh * 40.0);
            sp += (exp(-d * d * 900.0) * 1.4 + exp(-d * d * 60.0) * 0.12) * tw * tw; }
          col += vec3(0.55, 1.0, 0.82) * sp * uEve * smoothstep(0.05, 0.3, vD);
        }
        gl_FragColor = vec4(col, max(smoothstep(0.0, 0.07, vD), F * smoothstep(-0.01, 0.02, vD)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat), pictures: { day?: THREE.CubeTexture; dusk?: THREE.CubeTexture } = {}; m.frustumCulled = true;
  return { mesh: m, /** The same picture, for what runs out of it. */ mirrored: { seen, has, eve: envEve } as Mirror, /** Take the picture that it mirrors. */ mirror(eve = 0) { // one picture by day, and one taken the first time the dusk has come; each kept
    const take = () => { m.visible = false; const t = kit.around(new THREE.Vector3(POND.x, POND.y + 1.5, POND.z), kit.fancy ? 256 : 128); m.visible = true; return t; };
    if (eve) seen.value = pictures.dusk ??= take(); else seen.value = pictures.day ??= take(); envEve.value = eve ? 1 : 0; has.value = 1; } };
}

/** The landing stage, and a small boat tied to it. */
export function makeJetty(kit: Kit) {
  const g = new THREE.Group(), rnd = kit.dice(63), list: THREE.BufferGeometry[] = [], { long, half, y } = JETTY;
  g.position.set(POND.x + Math.sin(JETTY.turn) * JETTY.back, 0, POND.z + Math.cos(JETTY.turn) * JETTY.back); g.rotation.y = JETTY.turn + Math.PI; // +z leads out over the water
  const grain = kit.picture(256, (q, D) => { q.fillStyle = "#c9c2b6"; q.fillRect(0, 0, D, D); for (let i = 0; i < 260; i++) { const v = rnd() * D; q.strokeStyle = `rgba(${rnd() < 0.6 ? "62,50,40" : "240,234,222"},${0.08 + rnd() * 0.2})`; q.lineWidth = 0.6 + rnd() * 1.6; q.beginPath(); q.moveTo(0, v); q.lineTo(D, v + rnd() * 5 - 2.5); q.stroke(); } });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.anisotropy = 4;
  const wood = groundLit(new THREE.MeshStandardMaterial({ map: grain, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), FAR_GROUND);
  const paint = (o: THREE.BufferGeometry, r: number, gr: number, b: number, k = 0.8 + rnd() * 0.45) => { const q = o.index ? o.toNonIndexed() : o, n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([r * k, gr * k, b * k], i * 3); q.setAttribute("color", new THREE.BufferAttribute(a, 3)); return q; };
  const oak = [0.33, 0.27, 0.2] as const, box = (w: number, h: number, d: number, x: number, v: number, z: number, turn = 0) => list.push(paint(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, v, z), ...oak));
  for (let s = 0.02; s < long; ) { const d = 0.17 + rnd() * 0.05; box(2 * half + (rnd() - 0.5) * 0.12, 0.045, d, (rnd() - 0.5) * 0.05, y - 0.024 + (rnd() - 0.5) * 0.01, s + d / 2, (rnd() - 0.5) * 0.03); s += d + 0.016; }
  for (const e of [-1, 1]) { box(0.11, 0.15, long, e * (half - 0.16), y - 0.12, long / 2); for (const z of [2.2, 4.1, long - 0.12]) list.push(paint(new THREE.CylinderGeometry(0.075, 0.085, z > 5 ? 2.3 : 1.7, 9).translate(e * (half + 0.04), z > 5 ? y - 0.35 : y - 0.75, z), ...oak)); }
  const add = (into: THREE.Object3D, l: THREE.BufferGeometry[]) => { const m = new THREE.Mesh(mergeGeometries(l)!, wood); m.castShadow = m.receiveShadow = true; into.add(m); };
  add(g, list);

  // the boat: a skin drawn over its ribs, fuller in the middle and drawn up towards the bow
  const boat = new THREE.Group(), parts: THREE.BufferGeometry[] = [], NS = 22, NC = 12, L = BOAT, rib = (t: number, k: number, inset: number) => { const w = (0.62 - inset) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t * 1.02 - 0.08), 2.6)), 0.62), a = (k / NC) * Math.PI, rise = 0.16 * t * t + (t > 0 ? 0.12 * t ** 3 : 0), v = Math.sin(a) ** 0.72; return [-Math.cos(a) * w * (0.86 + 0.14 * v), 0.34 + rise - v * (0.46 - inset + rise * 0.55), (t * L) / 2]; };
  for (const inset of [0, 0.035]) { const P: number[] = [], U: number[] = []; for (let i = 0; i < NS; i++) for (let k = 0; k < NC; k++) { const q = (a: number, b: number) => rib((a / NS) * 2 - 1, b, inset), v = [q(i, k), q(i, k + 1), q(i + 1, k + 1), q(i, k), q(i + 1, k + 1), q(i + 1, k)]; for (const [n, p] of v.entries()) { P.push(...p); U.push((n === 0 || n === 1 || n === 3 ? i : i + 1) / 5, k / 5); } } const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); o.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); o.computeVertexNormals(); parts.push(inset ? paint(o, 0.4, 0.3, 0.2, 1) : paint(o, 0.16, 0.3, 0.36, 1)); }
  for (const k of [0, NC]) parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => new THREE.Vector3(...(rib((i / 14) * 2 - 1, k, 0) as [number, number, number])))), 28, 0.024, 6), 0.42, 0.3, 0.18, 1.1));
  for (const [z, w] of [[-0.75, 0.86], [0.12, 1.04], [0.92, 0.85]]) parts.push(paint(new THREE.BoxGeometry(w, 0.03, 0.24).translate(0, 0.2, z), 0.42, 0.31, 0.2));
  for (const e of [-1, 1]) { parts.push(paint(new THREE.CylinderGeometry(0.018, 0.022, 2.1, 7).rotateX(Math.PI / 2 - 0.09).translate(e * 0.17, 0.27, 0.1), 0.5, 0.38, 0.24)); parts.push(paint(new THREE.BoxGeometry(0.11, 0.018, 0.5).rotateX(-0.09).translate(e * 0.17, 0.36, 1.2), 0.5, 0.38, 0.24)); }
  for (const x of [-0.27, -0.09, 0.09, 0.27]) parts.push(paint(new THREE.BoxGeometry(0.165, 0.018, Math.abs(x) > 0.2 ? 1.7 : 2.2).translate(x, Math.abs(x) > 0.2 ? -0.045 : -0.062, 0.05), 0.4, 0.3, 0.19)); // boards to stand on
  add(boat, parts); boat.position.set(-half - 0.85, POND.y, long - 1.5); boat.rotation.y = 0.16; g.add(boat);
  g.updateMatrixWorld(true); { const at = boat.getWorldPosition(new THREE.Vector3()), turn = g.rotation.y + boat.rotation.y; afloat.value.set(at.x, at.z, Math.cos(turn), Math.sin(turn)); }
  const line = new THREE.Mesh(paint(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-half - 0.04, y + 0.42, long - 0.12), new THREE.Vector3(-half - 0.3, y - 0.12, long - 0.05), new THREE.Vector3(-half - 0.64, POND.y + 0.56, long + 0.02)), 14, 0.012, 5), 0.62, 0.5, 0.34, 1), wood); g.add(line);
  return { group: g, update(t: number) { boat.rotation.z = 0.018 * Math.sin(t * 0.9); boat.rotation.x = 0.01 * Math.sin(t * 1.25 + 1); boat.position.y = POND.y + 0.008 * Math.sin(t * 1.1); } };
}
