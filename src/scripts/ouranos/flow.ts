/* Small waters: pools too small for the pond's own shader, and water falling from one to the next. Sunlit colours match the fountain's. */
import * as THREE from "three";
import { FAR_GROUND } from "./baked";
import type { Kit } from "./kit";
import { waterTime } from "./water";
import { DUSK } from "./dusk";

const NOISE = `float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;
/** What a small pool mirrors: a picture of the surroundings of one of them, taken once. */
export type Mirror = { seen: { value: THREE.CubeTexture | null }; has: { value: number }; eve?: { value: number } };
export const makeMirror = (): Mirror => ({ seen: { value: null }, has: { value: 0 }, eve: { value: 0 } });

/**
 * A sheet of water, still or running. Its shape needs `depth` (metres to the bed) and, for running water, `run` (metres along its course) and `part` (how much of it there is, and how far it is still the pond it comes from).
 * `drop`: where water falls into it (x, z) and how strongly it is stirred; `pace`: how fast it runs.
 */
export function waterSkin(kit: Kit, mirror: Mirror, o: { drop?: [number, number, number]; pace?: number; bed?: number }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, defines: o.pace ? { RUNS: "" } : {},
    uniforms: { uEnvEve: mirror.eve ?? { value: 0 }, uEve: DUSK, uT: waterTime, uEnv: mirror.seen, uHas: mirror.has, uDrop: { value: new THREE.Vector3(...(o.drop ?? [0, 0, 0])) }, uPace: { value: o.pace ?? 0 }, uSun: { value: kit.sun }, tBed: { value: kit.scan("earth_col", true) }, tGround: FAR_GROUND.light, uBed: { value: o.bed ?? 1 } },
    vertexShader: `attribute float depth, run;\n#ifdef RUNS\nattribute vec2 part; varying vec2 vPart;\n#endif\nvarying vec3 vP; varying vec2 vD; void main() {\n#ifdef RUNS\nvPart = part;\n#endif\n vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vD = vec2(depth, run); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vP; varying vec2 vD;
      #ifdef RUNS
        varying vec2 vPart; // how much of it there is, and how much it is still the pond
      #endif
      uniform float uT, uHas, uPace, uBed, uEve, uEnvEve; uniform samplerCube uEnv; uniform vec3 uDrop, uSun; uniform sampler2D tBed, tGround;
      #include <common>
      ${NOISE}
      void main() {
        vec2 p = vP.xz; vec3 V = normalize(cameraPosition - vP); float px = length(fwidth(p)), calm = 1.0 - smoothstep(0.02, 0.2, px), foam = 0.0;
        vec2 s = vec2(0.0);
        for (int i = 0; i < 5; i++) { float f = float(i), a = f * 2.4 + 0.4, k = 7.0 + f * 6.0; vec2 d = vec2(cos(a), sin(a)); s += d * cos(dot(p + 0.12 * sin(p.yx * 2.3 + uT * 0.4), d) * k + uT * sqrt(k) * 0.9 + f * 1.7); }
        s *= 0.006 * calm;
        if (uDrop.z > 0.0) { vec2 v = p - uDrop.xy; float d = length(v) + 1e-3; s += v / d * (cos(d * 21.0 - uT * 11.0) * 0.6 + cos(d * 13.0 - uT * 7.3 + n2(p * 3.0) * 3.0) * 0.5) * uDrop.z * 0.13 * exp(-d * 1.15) * calm; foam = uDrop.z * smoothstep(0.55, 0.12, d + 0.3 * (n2(p * 9.0 + uT * vec2(1.7, -1.3)) - 0.5)) * (0.5 + 0.65 * n2(p * 26.0 + uT * vec2(-2.1, 1.4))) + uDrop.z * 0.45 * smoothstep(0.62, 0.82, n2(p * 15.0 - (p - uDrop.xy) * uT * 0.0 + uT * vec2(0.9, 0.7))) * exp(-d * 2.4); } // churned where it lands, and bubbles drifting off
        #ifdef RUNS
          float quick = 1.0 - vPart.y, go1 = uT * uPace, wx = p.x + 0.12 * sin(vD.y * 1.7 + p.x * 2.0), hurry = smoothstep(0.3, 0.05, vD.x);
          #define W(q) (n2(vec2(wx * 4.2, vD.y * 1.5 - go1 * 0.8) + (q)) * 0.55 + n2(vec2(wx * 9.0 + 3.0, vD.y * 3.6 - go1 * 1.7) + (q) * 2.3) * 0.3 + n2(vec2(wx * 21.0 + 9.0, vD.y * 8.5 - go1 * 3.6) + (q) * 5.0) * 0.15)
          float w0 = W(vec2(0.0)); vec2 rip = vec2(W(vec2(0.35, 0.0)) - w0, W(vec2(0.0, 0.35)) - w0) * (0.32 + 0.4 * hurry) * quick * mix(0.35, 1.0, calm); s += rip;
          foam += 0.4 * smoothstep(0.6, 0.8, w0 + 0.1 * hurry) * smoothstep(0.0, 0.05, vD.x) * smoothstep(0.17, 0.07, vD.x) * quick;
        #endif
        vec3 N = normalize(vec3(-s.x, 1.0, -s.y)), R = reflect(-V, N); R.y = abs(R.y) + 0.01; R = normalize(R);
        float F = 0.02 + 0.98 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
        vec3 T = refract(-V, N, 0.752); float deep = max(vD.x, 0.0), go = deep / max(0.25, -T.y); vec2 q = p + T.xz * go;
        vec3 lit = texture2D(tGround, (p - vec2(${FAR_GROUND.x.toFixed(1)}, ${FAR_GROUND.z.toFixed(1)})) / ${FAR_GROUND.span.toFixed(1)} + 0.5).rgb * 2.2 + 0.25;
        vec3 bed = texture2D(tBed, q * 0.6).rgb * vec3(1.35, 1.3, 1.05) * (0.7 + 0.6 * n2(q * 4.3)) * lit * uBed, light = exp(-(go + deep) * vec3(1.9, 1.1, 1.3));
        #ifdef RUNS
          { // pebbles, sorted by the current
            vec3 peb = vec3(0.0); float laid = 0.0;
            for (int l = 0; l < 2; l++) { // large ones lying on small
              vec2 u = (q + 0.05 * vec2(n2(q * 7.0), n2(q.yx * 7.0 + 4.0))) * (l == 0 ? 19.0 : 7.5) + float(l) * 13.7, c = floor(u); float d1 = 9.0, id = 0.0, big = 0.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 k = c + vec2(i, j), o = k + 0.1 + 0.8 * vec2(h2(k), h2(k + 31.7)) - u; float t = h2(k + 7.3), a = t * 6.28, w = 0.34 + 0.3 * h2(k + 3.9); o = vec2(o.x * cos(a) - o.y * sin(a), (o.x * sin(a) + o.y * cos(a)) * 1.35); float d = length(o) / w; if (d < d1) { d1 = d; id = t; } }
              float on = smoothstep(1.0, 0.86, d1) * (l == 0 ? 1.0 : step(0.35, h2(vec2(id, 9.0)))); peb = mix(peb, mix(vec3(0.30, 0.22, 0.14), vec3(0.62, 0.52, 0.38), id * id) * (0.55 + 0.45 * sqrt(max(0.0, 1.0 - d1 * d1))), on); laid = max(laid, on);
            }
            bed = mix(bed * 0.8, peb * lit * 0.8, laid * smoothstep(0.3, 0.6, n2(q * 1.3 + 5.0) * 0.5 + 0.45 * smoothstep(0.1, 0.4, vD.x)) * (1.0 - vPart.y));
          }
          bed = mix(bed, bed * vec3(0.62, 0.72, 0.5), vPart.y); light = mix(exp(-(go + deep) * vec3(1.0, 0.8, 1.25)), exp(-(go + deep) * vec3(2.6, 1.7, 2.2)), vPart.y);
        #endif
        vec3 env = mix(vec3(0.42, 0.5, 0.6), min(textureLod(uEnv, R, 1.0).rgb, vec3(5.0)), uHas);
        vec3 under = vec3(0.02, 0.05, 0.045) * (1.0 - light) * lit + bed * light;
        // in the evening the bed fades into the dark and the surface mirrors the dusk; until the dusk has its own picture, a day's sky takes the dusk's colours
        under *= mix(vec3(1.0), vec3(0.2, 0.23, 0.3), uEve); { float k = uEve * (1.0 - uEnvEve), lum = dot(env, vec3(0.3, 0.59, 0.11)); env = mix(env, vec3(lum) * vec3(1.0, 0.74, 0.9) * 0.8, k * 0.85); }
        vec3 col = mix(under, env, mix(F, 0.3 + 0.7 * F, uEve));
        #ifdef RUNS
          col += vec3(3.4, 2.4, 1.52) * 0.3 * pow(max(0.0, dot(R, uSun)), 220.0) * (0.3 + 1.2 * n2(p * 37.0 + uT * 2.0)) * min(vec3(1.0), lit);
        #else
          col += vec3(3.4, 2.4, 1.52) * 3.0 * pow(max(0.0, dot(R, uSun)), 700.0);
        #endif
        col = mix(col, vec3(0.86, 0.9, 0.92) * lit * mix(1.0, 0.42, uEve), clamp(foam, 0.0, 1.0) * 0.8);
        if (uEve > 0.0) { // and a few small lights drift just under the surface, each brightening and fading in its own time
          vec2 g = p * 2.2; float sp = 0.0;
          for (int l = 0; l < 2; l++) { vec2 gg = g + float(l) * vec2(0.37, 0.71), cc = floor(gg); float hh = h2(cc + float(l) * 13.0); if (hh < 0.6) continue;
            vec2 at = cc + 0.5 + 0.3 * vec2(sin(uT * 0.21 + hh * 31.0), cos(uT * 0.17 + hh * 17.0)); float d = length(gg - at), tw = 0.5 + 0.5 * sin(uT * (0.6 + hh) + hh * 40.0);
            sp += (exp(-d * d * 900.0) * 1.4 + exp(-d * d * 60.0) * 0.12) * tw * tw; }
          #ifdef RUNS
            sp *= 0.0; // not in quick water
          #endif
          col += vec3(0.55, 1.0, 0.82) * sp * uEve * smoothstep(0.05, 0.25, vD.x);
        }
        gl_FragColor = vec4(col, max(smoothstep(0.0, 0.05, vD.x), F * smoothstep(-0.01, 0.015, vD.x)));
        #ifdef RUNS
          gl_FragColor.a *= vPart.x;
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * Falling water as a thin sheet that breaks into strands. The shape's `flow`: across (-1 to 1), metres fallen, and how whole it still is
 * (1 at the lip, 0 where it has become mist). `soft`: over how many metres it comes up out of the water that feeds it.
 */
export function fallSkin(o: { pace: number; fine: number; bright?: number; soft?: number }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: waterTime, uEve: DUSK, fogColor: { value: new THREE.Color() }, uBright: { value: o.bright ?? 1 } },
    vertexShader: "attribute vec3 flow; varying vec3 vF; void main() { vF = flow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vF; uniform float uT, uBright, uEve;
      #include <common>
      ${NOISE}
      void main() {
        float v = vF.y - uT * ${o.pace.toFixed(2)} + 0.4 * n2(vec2(vF.x * 3.0, uT * 0.7)), x = vF.x * ${o.fine.toFixed(1)};
        float a = n2(vec2(x * 2.2, v * 0.55)), b = n2(vec2(x * 5.0 + 7.0, v * 1.3)), c = n2(vec2(x * 11.0 + 3.0, v * 3.1));
        float strands = a * 0.5 + b * 0.35 + c * 0.25, edge = 1.0 - smoothstep(0.55, 1.0, abs(vF.x) + 0.25 * (a - 0.5));
        float open = mix(0.62, 0.12, vF.z), cover = smoothstep(open, open + 0.34, strands) * edge * smoothstep(0.0, 0.35, vF.z)${o.soft ? ` * smoothstep(0.0, ${o.soft.toFixed(2)}, vF.y)` : ""};
        vec3 col = mix(vec3(0.50, 0.60, 0.68), vec3(1.22, 1.17, 1.08), smoothstep(0.35, 0.85, strands)) * uBright;
        col *= mix(vec3(1.0), vec3(0.42, 0.36, 0.46), uEve); // in the evening falling water takes the dusk's light, not the day's
        gl_FragColor = vec4(col, cover * mix(0.5, 0.86, smoothstep(0.4, 0.8, strands)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
/** A sheet that leaves a lip and falls: `path` gives its middle for each step, `wide` half its width there, `whole` how whole it is. */
export function sheet(path: THREE.Vector3[], across: THREE.Vector3, wide: (t: number) => number, whole: (t: number) => number, sides = 6, bulge = 0.12) {
  const P: number[] = [], Q: number[] = [], I: number[] = [], out = new THREE.Vector3(across.z, 0, -across.x); let run = 0;
  path.forEach((c, j) => {
    if (j) run += c.distanceTo(path[j - 1]); const t = j / (path.length - 1), w = wide(t);
    for (let i = 0; i <= sides; i++) { const u = (i / sides) * 2 - 1, b = bulge * (1 - u * u) * t; P.push(c.x + across.x * u * w + out.x * b, c.y, c.z + across.z * u * w + out.z * b); Q.push(u, run, whole(t)); if (i < sides && j + 1 < path.length) { const k = j * (sides + 1) + i; I.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1); } }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("flow", new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(I); return g;
}
/** A round of water with its depth, drawn out to where the ground comes up through it. */
export function pool(cx: number, cz: number, y: number, edge: (x: number, z: number) => number, bed: (x: number, z: number) => number, reach: number, NA = 40, NR = 8) {
  const P: number[] = [], D: number[] = [], I: number[] = [];
  for (let i = 0; i <= NA; i++) {
    const a = (i / NA) * Math.PI * 2; let r1 = reach * 0.5; while (r1 < reach * 1.6 && edge(cx + Math.sin(a) * r1, cz + Math.cos(a) * r1) < 0.3) r1 += 0.04;
    for (let j = 0; j <= NR; j++) { const r = r1 * Math.pow(j / NR, 0.75), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; P.push(x, y, z); D.push(y - bed(x, z)); if (i < NA && j < NR) { const k = i * (NR + 1) + j; I.push(k, k + 1, k + NR + 2, k, k + NR + 2, k + NR + 1); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("depth", new THREE.Float32BufferAttribute(D, 1)); g.setAttribute("run", new THREE.Float32BufferAttribute(new Float32Array(D.length), 1)); g.setIndex(I); return g;
}
