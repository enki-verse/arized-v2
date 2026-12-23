/*
 * The water of Ouranos: the pools, and what falls in the fountain.
 *
 * A pool is one opaque disc that works out what light would do: part mirrors the surroundings (a picture taken once from
 * the middle of the pool, see `reflect`), part bends down to the mosaic floor. Its ripples spread from where water lands.
 * Falling water leaves the stone at some moment and drops for `tau` seconds, so everything about it depends on
 * `time - tau`: patterns travel, speed up and stretch as real water does.
 */
import * as THREE from "three";

export const waterTime = { value: 0 };
const TAU = Math.PI * 2, G = 9.8;

const COMMON = `
  uniform float uT; uniform samplerCube uEnv; uniform float uHas; uniform vec3 uC; uniform float uRoom; uniform vec3 uSun;
  float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  // what is seen from p towards d: the picture was taken from uC, so aim at where the ray meets the walls around
  vec3 around(vec3 p, vec3 d, float blur) {
    vec3 o = p - uC; float b = dot(o, d);
    vec3 at = o + d * (-b + sqrt(max(0.0, b * b - dot(o, o) + uRoom * uRoom)));
    return mix(vec3(0.42, 0.5, 0.6), min(textureLod(uEnv, at, blur).rgb, vec3(6.0)), uHas);
  }
`;
const SUNLIGHT = "vec3(3.4, 2.4, 1.52)", SKYLIGHT = "vec3(0.62, 0.72, 0.86)";
const FINISH = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

type Surroundings = { uEnv: { value: THREE.CubeTexture | null }; uHas: { value: number }; uC: { value: THREE.Vector3 }; uRoom: { value: number }; uSun: { value: THREE.Vector3 } };
/** One place with water. `centre` is where its reflections are taken from, `room` how far off the walls around it are. */
export function makeWaters(centre: THREE.Vector3, room: number, sun: THREE.Vector3) {
  const env: Surroundings = { uEnv: { value: null }, uHas: { value: 0 }, uC: { value: centre }, uRoom: { value: room }, uSun: { value: sun } };
  let target: THREE.WebGLCubeRenderTarget | null = null;
  return {
    /** Still or stirred water: a disc of radius r. `land` is the radius at which falling water meets it (0: none). */
    pool(r: number, depth: number, land = 0, stem = false) {
      const mat = new THREE.ShaderMaterial({
        lights: true,
        defines: { ...(land ? { STIRRED: "" } : {}), ...(stem ? { STEM: "" } : {}) },
        uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...env, uT: waterTime, uR: { value: r }, uD: { value: depth }, uL: { value: land } },
        vertexShader: `varying vec3 vP;
          #include <common>
          #include <shadowmap_pars_vertex>
          void main() {
            #include <beginnormal_vertex>
            #include <defaultnormal_vertex>
            #include <begin_vertex>
            #include <project_vertex>
            #include <worldpos_vertex>
            #include <shadowmap_vertex>
            vP = (modelMatrix * vec4(position, 1.0)).xyz;
          }`,
        fragmentShader: `varying vec3 vP; uniform float uR, uD, uL;
          #include <common>
          #include <packing>
          #include <lights_pars_begin>
          #include <shadowmap_pars_fragment>
          #include <shadowmask_pars_fragment>
          ${COMMON}
          // slope of the surface at p; px is the size of a screen pixel there, so that far ripples calm down instead of flickering
          vec2 slope(vec2 p, float px) {
            vec2 s = vec2(0.0);
            float calm = 1.0 - smoothstep(0.05, 0.25, px);
            vec2 q = p + 0.12 * vec2(sin(p.y * 2.3 + uT * 0.5), sin(p.x * 2.7 - uT * 0.4));
            for (int i = 0; i < 6; i++) {
              float f = float(i), a = f * 2.4 + 0.7, k = 5.0 + f * 3.1;
              vec2 d = vec2(cos(a), sin(a));
              s += d * cos(dot(q, d) * k + uT * sqrt(k) * 0.9 + f * 1.7) * AMBIENT;
            }
            #ifdef STIRRED
              // rings from the places where the thickest strands land; they cross and mix on their way to the rim
              for (int i = 0; i < 13; i++) {
                float f = float(i), a = f * ${(TAU / 13).toFixed(5)} + h1(f) * 0.4, k = 26.0 + 16.0 * h1(f + 3.0);
                vec2 v = p - uL * vec2(cos(a), sin(a));
                float d = length(v) + 0.02;
                s += v / d * cos(d * k - uT * (9.0 + 4.0 * h1(f + 9.0)) + f) * 0.17 * exp(-d * 1.25) / (0.55 + d) * calm;
              }
              // single drops
              for (int l = 0; l < 2; l++) {
                vec2 g = p * 3.4 + float(l) * vec2(0.5, 0.37), c = floor(g);
                float o = h2(c + float(l) * 17.0), u = uT * (1.1 + o) + o * 9.0, n = floor(u); u = fract(u);
                vec2 v = fract(g) - 0.5 - 0.25 * (vec2(h2(c + n), h2(c - n + 5.0)) - 0.5);
                float d = length(v) + 1e-3, w = d - u * 0.36;
                s += v / d * cos(w * 42.0) * exp(-w * w * 260.0) * (1.0 - u) * 0.45 * calm * exp(-abs(length(p) - uL) * 1.5);
              }
            #endif
            return s;
          }
          float caustic(vec2 p, float t) {
            vec2 i = p; float c = 1.0;
            for (int n = 0; n < 4; n++) {
              float tt = t * (1.0 - 3.5 / float(n + 1));
              i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
              c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / 0.005), p.y / (cos(i.y + tt) / 0.005)));
            }
            return pow(abs(1.17 - pow(c / 4.0, 1.4)), 8.0);
          }
          vec3 stone(vec3 n, float lit) { return vec3(0.84, 0.78, 0.68) * (${SUNLIGHT} * max(dot(n, uSun), 0.0) * lit * 0.318 + ${SKYLIGHT} * 0.5); }
          // distance to an upright round thing of radius r; -1: missed
          float round_(vec2 o, vec2 d, float r) { float a = dot(d, d), b = dot(o, d), k = b * b - a * (dot(o, o) - r * r); return k < 0.0 ? -1.0 : (-b - sqrt(k)) / a; }
          vec3 mirrored(vec3 p, vec3 d) {
            vec2 o = p.xz - uC.xz;
            // the inside of the rim opposite
            float a = dot(d.xz, d.xz), b = dot(o, d.xz), far = (-b + sqrt(max(0.0, b * b - a * (dot(o, o) - uR * uR)))) / max(a, 1e-5);
            vec2 q = o + d.xz * far; float high = d.y * far;
            vec3 c = mix(stone(normalize(vec3(-q.x, 0.4, -q.y)), 0.55), around(p, d, 1.0), smoothstep(0.12, 0.24, high));
            if (high < 0.12) return c;
            #ifdef STEM
              float u = round_(o, d.xz, 0.33), y = d.y * u;
              if (u > 0.0 && y > 0.25 && y < 1.75) c = stone(normalize(vec3(o + d.xz * u, 0.0).xzy), 0.8);
              u = round_(o, d.xz, 0.6); y = d.y * u;
              if (u > 0.0 && y < 0.28) c = stone(normalize(vec3(o + d.xz * u, 0.1).xzy), 0.8);
              // the bowl, seen from below
              u = 2.02 / max(d.y, 1e-3);
              float r = length(o + d.xz * u);
              c = mix(c, stone(vec3(0.0, -1.0, 0.0), 0.0) * mix(0.75, 1.25, smoothstep(0.3, 1.2, r)), smoothstep(1.26, 1.18, r));
              // and the falling water in front of it all
              u = round_(o, d.xz, uL * 0.95); y = d.y * u;
              if (u > 0.0 && y < 2.2) { q = o + d.xz * u; c = mix(c, vec3(1.0, 0.98, 0.94), 0.3 * smoothstep(0.45, 0.8, n2(vec2(atan(q.y, q.x) * 9.0, y - uT * 3.0)))); }
            #endif
            return c;
          }
          void main() {
            vec2 p = vP.xz - uC.xz;
            vec3 V = normalize(cameraPosition - vP);
            float px = length(fwidth(p)), rad = length(p);
            vec2 s = slope(p, px);
            vec3 N = normalize(vec3(-s.x, 1.0, -s.y));
            N = normalize(N + V * max(0.0, 0.09 - dot(N, V))); // a slope facing away would be hidden behind the next ripple
            float lit = getShadowMask();
            // down through the surface to the floor, the wall or the foot of the stem
            vec3 T = refract(-V, N, 0.752);
            float go = uD / max(0.2, -T.y);
            float a = dot(T.xz, T.xz), b = dot(p, T.xz), wall = (-b + sqrt(max(0.0, b * b - a * (rad * rad - uR * uR)))) / max(a, 1e-5);
            vec3 below; vec2 q = p + T.xz * min(go, wall);
            float web = clamp(caustic(mod((q + s * 0.25) * 3.4, 6.2831853) - 250.0, uT * 0.55 + 23.0), 0.0, 1.6);
            vec3 sunIn = ${SUNLIGHT} * 0.318 * lit * (0.5 + 1.5 * web);
            if (wall < go) below = vec3(0.72, 0.70, 0.62) * (sunIn * 0.45 + ${SKYLIGHT} * 0.38);
            else {
              vec2 g = q / 0.085, c = floor(g), e = abs(fract(g) - 0.5);
              float w = max(length(fwidth(p / 0.085)), 0.02), joint = smoothstep(0.5 - 0.07 - w, 0.5 - 0.05, max(e.x, e.y)) * clamp(0.9 - w, 0.0, 1.0);
              float tone = mix(0.80 + 0.34 * h2(c), 0.97, clamp(w * 1.2, 0.0, 1.0));
              below = mix(vec3(0.62, 0.70, 0.64) * tone, vec3(0.42, 0.47, 0.43), joint) * (sunIn + ${SKYLIGHT} * 0.42);
              below *= mix(0.62, 1.0, smoothstep(0.0, 0.35, uR - length(q)));
            }
            #ifdef STEM
              float foot = round_(p, T.xz, 0.72);
              if (foot > 0.0 && foot < go) { go = foot; below = stone(normalize(vec3(p + T.xz * foot, 0.0).xzy), lit) * 0.8; }
              below *= mix(0.6, 1.0, smoothstep(0.72, 1.2, length(q)));
            #endif
            float path = min(go, wall) + uD;
            below = below * exp(-path * vec3(0.72, 0.22, 0.24)) + vec3(0.012, 0.035, 0.04) * (0.4 + 0.6 * lit);
            // the mirror
            vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.01; R = normalize(R);
            float F = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
            vec3 col = mix(below, mirrored(vP, R), F);
            // sparks of sun
            float nh = max(dot(N, normalize(V + uSun)), 0.0);
            col += ${SUNLIGHT} * min(pow(nh, 1400.0) * 9.0, 4.0) * lit * (0.25 + F);
            #ifdef STIRRED
              // foam: bubbles born where the water lands, thinning as they drift outward
              float an = atan(p.y, p.x), out_ = rad - uL;
              // two drifts take turns, so the bubbles never stretch however long you stay
              float u1 = fract(uT * 0.2), u2 = fract(uT * 0.2 + 0.5);
              vec2 way = p / max(rad, 0.05) * 0.4, f1 = p - way * u1 + floor(uT * 0.2) * 3.7, f2 = p - way * u2 + floor(uT * 0.2 + 0.5) * 5.3;
              float froth = mix(n2(f1 * 34.0) * 0.55 + n2(f1 * 71.0 + 9.0) * 0.45, n2(f2 * 34.0) * 0.55 + n2(f2 * 71.0 + 9.0) * 0.45, abs(u1 * 2.0 - 1.0)), patch_ = n2(vec2(an * 5.0 + 3.0, uT * 0.9)) * 0.5 + n2(p * 5.0 - uT * 0.5) * 0.5;
              float ring = out_ + 0.09 * (n2(vec2(an * 4.0 + 9.0, uT * 0.4)) - 0.5);
              float dense = exp(-ring * ring * 60.0) * 0.34 * (0.5 + n2(vec2(an * 7.0, uT * 1.3))) + exp(-abs(out_) * 2.6) * 0.3;
              float foam = smoothstep(1.0 - dense, 1.4 - dense, froth * 0.75 + patch_ * 0.5);
              col = mix(col, vec3(0.93) * (${SUNLIGHT} * 0.24 * lit + ${SKYLIGHT} * 0.55), foam * 0.7);
            #endif
            gl_FragColor = vec4(col, 1.0);
            ${FINISH}
          }`.replace("AMBIENT", land ? "0.018" : "0.02"),
      });
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 64), mat);
      m.rotation.x = -Math.PI / 2;
      m.receiveShadow = true;
      m.userData.water = true;
      return m;
    },
    /**
     * A sheet of water thrown from a ring (radius r0, height y0) outward at vr and upward at vy, falling until yEnd.
     * It leaves the ring whole, gathers into `n` strands, and the strands neck and break into drops.
     */
    sheet(o: { n: number; r0: number; y0: number; vr: number; vy: number; yEnd: number; wide: number; seed: number; film?: number; swirl?: number }) {
      const end = (o.vy + Math.sqrt(o.vy * o.vy + 2 * G * (o.y0 - o.yEnd))) / G, U = Math.max(48, o.n * 3), V = 26;
      const pos: number[] = [], at: number[] = [], idx: number[] = [];
      for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
        const t = (j / V) * end, a = (i / U) * TAU, r = o.r0 + o.vr * t;
        pos.push(Math.cos(a) * r, o.y0 + o.vy * t - (G / 2) * t * t, Math.sin(a) * r);
        at.push(i / U, t);
        if (i < U && j < V) { const q = j * (U + 1) + i; idx.push(q, q + 1, q + U + 1, q + 1, q + U + 2, q + U + 1); }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(at, 2));
      geo.setIndex(idx);
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { ...env, uT: waterTime, uN: { value: o.n }, uEnd: { value: end }, uW: { value: o.wide }, uSeed: { value: o.seed }, uFilm: { value: o.film ?? 0 }, uRV: { value: new THREE.Vector2(o.r0, o.vr) } },
        vertexShader: `varying vec2 vU; varying vec3 vP; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `varying vec2 vU; varying vec3 vP; uniform float uN, uEnd, uW, uSeed, uFilm; uniform vec2 uRV;
          ${COMMON}
          void main() {
            float tau = vU.y, born = uT - tau, f = tau / uEnd, u = vU.x * uN, id = floor(u), k = id + uSeed * 31.0;
            float metres = 6.2831853 * (uRV.x + uRV.y * tau) / uN;                 // width of one strand's share of the ring
            float px = max(length(vec2(dFdx(u), dFdy(u))) * metres, 1e-5);         // width of a pixel
            float rate = h1(k), centre = 0.5 + 0.28 * (n2(vec2(k * 7.3, born * 1.1)) * 2.0 - 1.0);
            // the strand narrows as it speeds up, and beads that began as faint swellings grow until it parts
            float w = uW * (0.45 + 0.9 * rate) / (1.0 + 2.7 * sqrt(f)) * smoothstep(0.02, 0.3, rate + 0.35 * n2(vec2(k, born * 0.8)));
            float bead = n2(vec2(k * 3.1, born * 41.0)) * 0.62 + n2(vec2(k * 5.7 + 40.0, born * 19.0)) * 0.38;
            w *= 1.0 + (bead - 0.52) * mix(0.5, 5.0, smoothstep(0.1, 1.0, f));
            w += uFilm * exp(-tau * 17.0) * metres * (0.3 + 0.5 * n2(vec2(u * 1.7, born * 5.0)));
            float x = (u - id - centre) * metres;
            x += 0.004 * (n2(vec2(k, born * 21.0)) - 0.5);
            float cover = clamp((w - abs(x)) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * max(w, 0.0) / px);
            if (cover < 0.01) discard;
            float s = clamp(x / max(w, px * 0.5), -0.96, 0.96);
            float a = vU.x * 6.2831853;
            vec3 V = normalize(cameraPosition - vP), O = vec3(cos(a), 0.0, sin(a)), S = vec3(-sin(a), 0.0, cos(a));
            if (dot(O, V) < 0.0) O = -O;
            vec3 N = normalize(S * s + O * sqrt(1.0 - s * s) + vec3(0.0, (bead - 0.5) * 0.9, 0.0));
            float F = 0.03 + 0.97 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);
            vec3 through = around(vP, refract(-V, N, 0.752), 1.5), back = around(vP, reflect(-V, N), 1.5);
            vec3 col = mix(through * vec3(0.93, 0.98, 1.0), back, F);
            col += ${SUNLIGHT} * min(pow(max(dot(N, normalize(V + uSun)), 0.0), 60.0) * 0.9, 1.4);
            // air caught in it: brighter the further it has fallen
            col = mix(col, vec3(0.95, 0.99, 1.03), 0.12 + 0.14 * f);
            gl_FragColor = vec4(col, cover * mix(0.62, 0.9, F) * smoothstep(1.0, 0.93, f));
            ${FINISH}
          }`,
      });
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 2; m.userData.water = true;
      return m;
    },
    /** Loose drops, each flying a real arc again and again; quick ones are drawn long, as an eye or a camera would see them. */
    drops(list: { r: number; y: number; vr: number; vy: number; life: number; size: number }[], rnd: () => number) {
      const n = list.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4);
      list.forEach((d, i) => { A.set([d.r, d.y, d.vr, d.vy], i * 4); B.set([d.life, d.size, rnd(), rnd()], i * 4); });
      const geo = new THREE.InstancedBufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
      geo.setIndex([0, 1, 2, 0, 2, 3]);
      geo.setAttribute("aA", new THREE.InstancedBufferAttribute(A, 4));
      geo.setAttribute("aB", new THREE.InstancedBufferAttribute(B, 4));
      geo.instanceCount = n;
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { uT: waterTime, uH: { value: 900 } },
        vertexShader: `attribute vec4 aA, aB; uniform float uT, uH; varying vec2 vQ; varying float vA;
          float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
          void main() {
            float c = uT / aB.x + aB.z, t = fract(c) * aB.x, a = 6.2831853 * h1(floor(c) * 0.173 + aB.w);
            vec3 out_ = vec3(cos(a), 0.0, sin(a));
            vec3 p = out_ * (aA.x + aA.z * t) + vec3(0.0, aA.y + aA.w * t - 4.9 * t * t, 0.0);
            vec3 v = out_ * aA.z + vec3(0.0, aA.w - 9.8 * t, 0.0);
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            vec2 d = (modelViewMatrix * vec4(v, 0.0)).xy; float sp = length(d); d = sp > 1e-3 ? d / sp : vec2(0.0, 1.0);
            float least = -mv.z / (projectionMatrix[1][1] * uH * 0.5) * 0.8, w = max(aB.y, least);
            vA = min(1.0, aB.y / least) * smoothstep(0.0, 0.06, t);
            mv.xy += vec2(d.y, -d.x) * position.x * w + d * position.y * (w + sp * 0.009);
            vQ = position.xy;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `varying vec2 vQ; varying float vA;
          void main() {
            float d = dot(vQ, vQ); if (d > 1.0) discard;
            gl_FragColor = vec4(mix(vec3(0.62, 0.72, 0.8), vec3(1.35, 1.28, 1.16), smoothstep(0.7, 0.0, length(vQ - vec2(-0.25, 0.2)))), (1.0 - d * d) * 0.7 * vA);
            ${FINISH}
          }`,
      });
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false; m.renderOrder = 2; m.userData.water = true;
      const size = new THREE.Vector2();
      m.onBeforeRender = (r) => { mat.uniforms.uH.value = r.getDrawingBufferSize(size).y; };
      return m;
    },
    /** Take the picture that the water mirrors, leaving out what moves (`hide`) and the water itself. */
    reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, size: number, hide: THREE.Object3D[]) {
      target ??= new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      const off = new Set(hide.filter((o) => o.visible));
      scene.traverse((o) => { if (o.userData.water && o.visible) off.add(o); });
      for (const o of off) o.visible = false;
      const cam = new THREE.CubeCamera(0.1, 1400, target);
      cam.position.copy(centre);
      scene.add(cam); cam.updateMatrixWorld(true);
      cam.update(renderer, scene);
      scene.remove(cam);
      for (const o of off) o.visible = true;
      env.uEnv.value = target.texture; env.uHas.value = 1;
    },
  };
}
