/*
 * The sky theatre: stone steps in a half round, with nothing for a stage but the sky. A great ring of stone stands at the rim, and while
 * somebody is there, paintings come and go in it like weather.
 */
import * as THREE from "three";
import { picture } from "./lettering";
import { outOf, THEATRE } from "./places-map";
import type { Kit } from "./kit";
import type { Readable } from "./reader";
import type { PlaceData } from "./places-data";

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** Part of a ring lying flat: from radius `a` to `b`, between two bearings, `h` high. */
function arc(a: number, b: number, from: number, to: number, h: number, n: number) {
  const s = new THREE.Shape(), at = (r: number, t: number) => [Math.sin(t) * r, -Math.cos(t) * r] as const; s.moveTo(...at(a, from)); for (let i = 1; i <= n; i++) s.lineTo(...at(a, from + ((to - from) * i) / n)); for (let i = n; i >= 0; i--) s.lineTo(...at(b, from + ((to - from) * i) / n)); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2);
}
/** Seconds a painting stays, and how long one takes to turn into the next. */
const STAY = 13, TURN = 5;

export function makeTheatre(to: THREE.Object3D, kit: Kit, data: PlaceData) {
  const { mats, nm, fancy } = kit, T = THEATRE, all = new THREE.Group(), loose = new THREE.Group(), rnd = kit.dice(63);
  for (const g of [all, loose]) { g.position.set(T.x, T.y, T.z); g.rotation.y = T.turn; to.add(g); g.updateMatrixWorld(true); } all.userData.area = "theatre";
  const rose = nm("rosestone", new THREE.MeshStandardMaterial({ color: 0xb4604c, roughness: 0.85 })), put = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, turn = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.rotation.y = turn; all.add(q); return q; };
  /* the steps: long curved stones, no two rows cut alike. A flight of narrow treads runs up through the middle */
  for (let i = 0; i < T.rows; i++) {
    const a = T.first + i * T.deep, n = Math.round((2 * T.spread * a) / 1.45), off = (i % 2) * 0.5, y = i * T.rise;
    for (let k = -1; k < n; k++) { const s = (2 * T.spread) / n, f = Math.max(-T.spread, -T.spread + (k + off) * s), t = Math.min(T.spread, -T.spread + (k + 1 + off) * s); if (t - f < 0.02) continue; const g = 0.006 / a, h = 0.3 + 0.34 + (rnd() - 0.5) * 0.012; put(arc(a, a + T.deep + 0.02, Math.PI + f + g, Math.PI + t - g, h, 5).rotateY(0), (k + i) % 5 === 2 ? mats.marble : mats.stone, 0, y - 0.3, 0); }
  }
  /* the floor before them: rounds of slabs about a star */
  { const w = T.first / 4.5; for (let r = 1; r < 5; r++) { const a = (r - 0.5) * w, n = 6 * r + 2; for (let k = 0; k < n; k++) { const s = (Math.PI * 2) / n, o = r * 0.4; put(arc(a, Math.min(T.first - 0.01, a + w) - 0.012, k * s + o + 0.006 / a, (k + 1) * s + o - 0.006 / a, 0.16, 4), r % 2 ? mats.stone : mats.marble, 0, -0.125, 0); } } put(new THREE.CylinderGeometry(0.5 * w - 0.012, 0.5 * w - 0.012, 0.16, 28), rose, 0, -0.045, 0); }
  /* a low wall along the rim, and in its middle the ring */
  const R = T.wide, foot = 0.34, mid = foot + R + 0.3; for (const e of [-1, 1]) for (let k = 0; k < 4; k++) { const a = e * (0.5 + k * 0.24); put(arc(5.05, 5.35, a - 0.115, a + 0.115, 0.6 + 0.5, 3), k % 2 ? mats.stone : mats.whitewash, 0, -0.5, 0); put(arc(4.98, 5.42, a - 0.122, a + 0.122, 0.09, 3), mats.marble, 0, 0.6, 0); const [x, z] = outOf(T, Math.sin(a) * 5.2, -Math.cos(a) * -5.2); kit.circs.push({ x, z, r: 0.62 }); }
  put(box(3.6, 1.0, 1.15), mats.stone, 0, foot / 2 - 0.5 + 0.17, T.ring); put(box(2.7, 0.3, 0.85), mats.marble, 0, foot + 0.12, T.ring);
  { const n = 26, D = 0.46; for (let k = 0; k < n; k++) { const s = (Math.PI * 2) / n, g = arc(R, R + (k % 2 ? 0.46 : 0.5), k * s + 0.004, (k + 1) * s - 0.004, k % 2 ? D : D + 0.05, 4).translate(0, -(k % 2 ? D : D + 0.05) / 2, 0).rotateX(Math.PI / 2); put(g, k % 13 === 0 ? rose : k % 2 ? mats.stone : mats.marble, 0, mid, T.ring); }
    put(new THREE.TorusGeometry(R - 0.01, 0.045, fancy ? 8 : 6, fancy ? 90 : 56), mats.gold, 0, mid, T.ring - 0.12); }
  for (const x of [-1.2, 0, 1.2]) { const [a, b] = outOf(T, x, T.ring); kit.circs.push({ x: a, z: b, r: 0.75 }); }
  /* a stone with the words, to one side */
  put(box(0.5, 0.95, 0.34), mats.stone, -2.75, 0.42, 2.1, 2.45); { const q = put(box(0.86, 0.07, 0.62), mats.marble, -2.75, 0.97, 2.1, 2.45); q.rotation.order = "YXZ"; q.rotation.x = 0.42; } { const [x, z] = outOf(T, -2.75, 2.1); kit.circs.push({ x, z, r: 0.42 }); }
  kit.shadowed(all);

  /* what is seen in the ring */
  const none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); none.needsUpdate = true;
  const u = { a: { value: none as THREE.Texture }, b: { value: none as THREE.Texture }, fa: { value: 1 }, fb: { value: 1 }, turn: { value: 0 }, here: { value: 0 }, t: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.CircleGeometry(R + 0.04, 64), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec2 p; void main() { p = position.xy / " + (R + 0.04).toFixed(3) + "; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D a, b; uniform float fa, fb, turn, here, t; varying vec2 p;
      float h(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float f(vec2 q) { return 0.5 * n(q) + 0.28 * n(q * 2.1 + 3.0) + 0.15 * n(q * 4.3 + 7.0) + 0.07 * n(q * 8.7); }
      vec3 show(sampler2D m, float wide, vec2 q) { q *= 0.94; q = wide > 1.0 ? vec2(q.x / wide, q.y) : vec2(q.x, q.y * wide); return texture2D(m, q * 0.5 + 0.5).rgb; }
      void main() {
        vec2 q = gl_FrontFacing ? p : vec2(-p.x, p.y); float c = f(q * 2.4 + vec2(t * 0.05, t * 0.02)), w = smoothstep(0.0, 0.3, turn * 1.3 - c);
        vec2 bend = (vec2(f(q * 3.0 + t * 0.06), f(q * 3.0 - t * 0.05 + 9.0)) - 0.5) * 0.12; float loose = sin(turn * 3.1416);
        vec3 k = mix(show(a, fa, q + bend * loose), show(b, fb, q + bend * loose), w);
        k = mix(k, vec3(0.93, 0.92, 0.95), 0.55 * loose * smoothstep(0.35, 0.75, c)); // cloud drifts through while one turns into the next
        float edge = 1.0 - smoothstep(0.72, 1.0, length(p) + (c - 0.5) * 0.32), come = smoothstep(0.0, 0.35, here * 1.35 - c);
        gl_FragColor = vec4(k, edge * come * 0.97);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); (sky.material as THREE.ShaderMaterial).toneMapped = false; sky.position.set(0, mid, T.ring); sky.rotation.y = Math.PI; sky.renderOrder = 5; sky.visible = false; loose.add(sky);

  const eye = T.y + 1.5, words = outOf(T, -2.75, 2.1), seat = outOf(T, 0, -(T.first + 3 * T.deep + 0.25));
  const readables: Readable[] = [{ kind: "stone", idea: "worlds", x: words[0], z: words[1], y: eye, near: 1.8 }];
  let i = Math.floor(rnd() * data.worlds.length), clock = 0, coming = false, held: THREE.Texture[] = [];
  const load = async () => { const p = data.worlds[i++ % data.worlds.length], t = await picture(p[fancy ? 1 : 0]); return { t, wide: t.image.width / t.image.height }; };
  const away = () => { held.forEach((t) => t.dispose()); held = []; u.a.value = u.b.value = none; u.turn.value = 0; clock = 0; sky.visible = false; };
  return {
    readables, seat: { x: seat[0], z: seat[1], look: T.turn, y: T.y + 3 * T.rise + 1.5 },
    /** For checks: how much of the ring is filled, and how many pictures are held. */
    get showing() { return { here: u.here.value, held: held.length }; },
    update(t: number, dt: number, cam: THREE.Vector3) {
      const [x, z] = [cam.x - T.x, cam.z - T.z], d = Math.hypot(x, z), here = d < 15; u.t.value = t;
      if (!held.length) { if (!here || coming) return; coming = true; void load().then((p) => { u.a.value = p.t; u.fa.value = p.wide; held.push(p.t); sky.visible = true; }).catch(() => {}).finally(() => { coming = false; }); return; }
      u.here.value = THREE.MathUtils.clamp(u.here.value + (here ? dt / 4 : -dt / 3), 0, 1); if (!here) { if (u.here.value <= 0 && !coming) away(); return; }
      clock += dt; if (clock < STAY) return;
      if (held.length < 2) { if (coming) return; coming = true; void load().then((p) => { u.b.value = p.t; u.fb.value = p.wide; held.push(p.t); clock = STAY; }).catch(() => { clock = 0; }).finally(() => { coming = false; }); return; }
      u.turn.value = Math.min(1, u.turn.value + dt / TURN); if (u.turn.value >= 1) { held.shift()!.dispose(); u.a.value = held[0]; u.fa.value = u.fb.value; u.b.value = none; u.turn.value = 0; clock = 0; }
    },
  };
}
