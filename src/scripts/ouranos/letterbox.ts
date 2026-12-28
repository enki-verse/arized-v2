/* On the first island: a letterbox where the land ends in the west, and a mirror in the chapel in which visitors see themselves as light. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { groundLit, HOME_GROUND } from "./baked";
import type { Kit } from "./kit";

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** A stone post with a small enamelled box on it, under a roof of its own. Its flag stands up once a letter lies in it. */
export function makeLetterbox(kit: Kit, at: { x: number; z: number; turn: number }) {
  const g = new THREE.Group(), y = kit.homeGround(at.x, at.z), lit = (m: THREE.MeshStandardMaterial) => groundLit(m, HOME_GROUND, 0.5), put = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, h = 0, z = 0, to: THREE.Object3D = g) => { const q = new THREE.Mesh(geo, m); q.position.set(x, h, z); to.add(q); return q; };
  g.position.set(at.x, y, at.z); g.rotation.y = at.turn; kit.scene.add(g);
  const turned = (pts: [number, number][], n: number) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n);
  const stone = lit(kit.surface(new THREE.MeshStandardMaterial({ color: 0xd8cbb0, roughness: 0.85 }), "marble")), red = lit(new THREE.MeshStandardMaterial({ color: 0x9c2f22, roughness: 0.38 })), brass = lit(new THREE.MeshStandardMaterial({ color: 0xc79a45, roughness: 0.3, metalness: 0.8 })), dark = lit(new THREE.MeshStandardMaterial({ color: 0x140d0c, roughness: 0.9 }));
  put(turned([[0.27, -0.3], [0.27, 0.07], [0.24, 0.1], [0.15, 0.13], [0.13, 0.2], [0.105, 0.86], [0.14, 0.92], [0.2, 0.96], [0.2, 1.0], [0, 1.0]], 28), stone);
  // the box: rounded on top, a slot under a little lip, a door with a keyhole
  const s = new THREE.Shape(); s.moveTo(-0.17, 0); s.lineTo(-0.17, 0.26); s.absarc(0, 0.26, 0.17, Math.PI, 0, true); s.lineTo(0.17, 0); s.closePath(); put(new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 20 }), red, 0, 1.01, -0.12);
  put(box(0.22, 0.022, 0.012), dark, 0, 1.3, 0.134); put(box(0.25, 0.012, 0.035).rotateX(0.5), brass, 0, 1.322, 0.142); put(box(0.23, 0.17, 0.008), red, 0, 1.13, 0.135); put(mergeGeometries([box(0.012, 0.17, 0.012).translate(-0.12, 1.13, 0.137), box(0.012, 0.17, 0.012).translate(0.12, 1.13, 0.137), box(0.25, 0.012, 0.012).translate(0, 1.05, 0.137), box(0.25, 0.012, 0.012).translate(0, 1.218, 0.137), new THREE.CylinderGeometry(0.014, 0.014, 0.01, 16).rotateX(Math.PI / 2).translate(0.085, 1.13, 0.142)])!, brass);
  const env = new THREE.Shape(); env.moveTo(-0.055, -0.036); env.lineTo(0.055, -0.036); env.lineTo(0.055, 0.036); env.lineTo(-0.055, 0.036); env.closePath(); put(new THREE.ExtrudeGeometry(env, { depth: 0.003, bevelEnabled: false }), lit(new THREE.MeshStandardMaterial({ color: 0xf0e6cd, roughness: 0.8 })), 0, 1.14, 0.139); for (const e of [-1, 1]) put(box(0.066, 0.004, 0.002), brass, e * 0.0275, 1.158, 0.1435).rotation.z = e * 0.58; // an envelope on its door
  const flag = new THREE.Group(); flag.position.set(0.19, 1.16, 0); g.add(flag); put(mergeGeometries([box(0.01, 0.2, 0.018).translate(0, 0.09, 0), box(0.01, 0.06, 0.09).translate(0, 0.16, 0.036)])!, brass, 0, 0, 0, flag); flag.rotation.x = Math.PI / 2;
  kit.shadowed(g); kit.circs.push({ x: at.x, z: at.z, r: 0.34 }); let up = false, now = 0;
  return { x: at.x, z: at.z, y: y + 1.4, /** A letter has been left in it. */ posted() { up = true; }, update(dt: number) { const want = up ? 1 : 0; if (now === want) return; now += Math.sign(want - now) * Math.min(dt * 1.6, Math.abs(want - now)); flag.rotation.x = (Math.PI / 2) * (1 - now * now * (3 - 2 * now)); } };
}

/**
 * The mirror: it shows the room behind the visitor, and in it, where they stand, a figure made of light. `at`: the middle of the glass,
 * which looks towards `turn`; `floor`: the height of the floor.
 */
export function makeMirrorOfLight(kit: Kit, at: THREE.Vector3, turn: number, floor: number) {
  const W = 0.86, H = 1.96, g = new THREE.Group(); g.position.copy(at); g.rotation.y = turn; kit.scene.add(g); g.updateMatrixWorld(true);
  const outline = (w: number, h: number) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, -h / 2); s.lineTo(-r, h / 2 - r); s.absarc(0, h / 2 - r, r, Math.PI, 0, true); s.lineTo(r, -h / 2); s.closePath(); return s; };
  const frame = outline(W + 0.17, H + 0.17); frame.holes.push(new THREE.Path(outline(W, H).getPoints(24))); const gilt = new THREE.MeshStandardMaterial({ color: 0xd2a04a, roughness: 0.34, metalness: 0.75 });
  const f = new THREE.Mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 3, curveSegments: 28 }), gilt); f.castShadow = f.receiveShadow = true; g.add(f);
  { const rays: THREE.BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const a = ((i - 4) / 4) * 1.15, l = i % 2 ? 0.1 : 0.16, r = W / 2 + 0.1; rays.push(new THREE.ConeGeometry(0.016, l, 5).translate(0, r + l / 2, 0).rotateZ(-a).translate(0, H / 2 - W / 2, 0.02)); } g.add(new THREE.Mesh(mergeGeometries(rays)!, gilt)); } // a rising sun above it
  const u = { room: { value: null as THREE.Texture | null }, eye: { value: new THREE.Vector3() }, t: { value: 0 }, ground: { value: floor - at.y }, near: { value: 0 } };
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(outline(W, H), 24), new THREE.ShaderMaterial({
    uniforms: u, vertexShader: "varying vec3 p, w, n0; void main() { p = position; n0 = mat3(modelMatrix) * vec3(0.0, 0.0, 1.0); vec4 q = modelMatrix * vec4(position, 1.0); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }",
    fragmentShader: `uniform samplerCube room; uniform vec3 eye; uniform float t, ground, near; varying vec3 p, w, n0;
      float h(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float limb(vec2 q, vec2 a, vec2 b, float ra, float rb) { vec2 d = b - a, o = q - a; float k = clamp(dot(o, d) / dot(d, d), 0.0, 1.0); return length(o - d * k) - mix(ra, rb, k); }
      float join(float a, float b, float k) { float m = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, m) - k * m * (1.0 - m); }
      /** Metres outside a standing figure, 1.76 tall; q is measured from between its feet. */
      float body(vec2 q) {
        float s = 0.012 * sin(t * 1.1), d = length((q - vec2(0.0, 1.62 + s)) * vec2(1.18, 1.0)) - 0.125; vec2 m = vec2(abs(q.x), q.y);
        d = join(d, limb(q, vec2(0.0, 1.5 + s), vec2(0.0, 1.38), 0.05, 0.06), 0.04); d = join(d, limb(m, vec2(0.0, 1.32 + s), vec2(0.15, 1.33 + s), 0.09, 0.065), 0.06); d = join(d, limb(q, vec2(0.0, 1.26 + s), vec2(0.0, 0.98), 0.155, 0.125), 0.08);
        d = join(d, limb(m, vec2(0.19, 1.3 + s), vec2(0.27, 0.98), 0.05, 0.04), 0.03); d = join(d, limb(m, vec2(0.27, 0.98), vec2(0.29, 0.74), 0.04, 0.034), 0.02); return join(d, limb(m, vec2(0.075, 0.92), vec2(0.1, 0.06), 0.095, 0.05), 0.06);
      }
      void main() {
        vec3 v = normalize(w - cameraPosition), r = reflect(v, normalize(n0)); vec3 c = textureCube(room, r).rgb * vec3(0.62, 0.66, 0.74);
        // the reflection stands as far behind the glass as the visitor before it: a ray through p meets it twice as far from the eye
        vec2 q = vec2(2.0 * (p.x - eye.x), 2.0 * p.y - eye.y - ground); float d = body(q), mist = n(q * 5.0 + vec2(0.0, -t * 0.35)) * 0.6 + n(q * 11.0 + vec2(t * 0.1, -t * 0.6)) * 0.4;
        float in_ = smoothstep(0.012, -0.03, d + (mist - 0.5) * 0.035), halo = exp(-max(d, 0.0) * 7.0) * (0.55 + 0.45 * mist), heart = exp(-length(q - vec2(0.0, 1.22)) * 4.2) * (0.85 + 0.15 * sin(t * 1.1)); vec2 cell = floor(q * 26.0); float star = step(0.93, h(cell)) * smoothstep(0.42, 0.0, length(fract(q * 26.0) - 0.5)) * (0.5 + 0.5 * sin(t * 2.0 + h(cell + 3.0) * 40.0));
        vec3 gold = vec3(1.0, 0.74, 0.36), white = vec3(1.0, 0.95, 0.86), light = mix(gold, white, clamp(heart * 1.2 + 0.35 * mist, 0.0, 1.0)) * (0.75 + 0.7 * heart + 0.35 * mist) + star * 0.9;
        c = mix(c, light * 1.25, in_ * near) + gold * halo * (1.0 - in_) * 0.55 * near;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); glass.position.z = 0.012; g.add(glass);
  return { g, /** Look about the room once, from in front of the glass. */ look(size: number) { g.visible = false; u.room.value = kit.around(new THREE.Vector3(at.x + Math.sin(turn) * 1.6, at.y + 0.2, at.z + Math.cos(turn) * 1.6), size); g.visible = true; }, update(t: number, cam: THREE.Vector3) { u.t.value = t; u.eye.value.copy(cam); g.worldToLocal(u.eye.value); const e = u.eye.value; g.visible = !!u.room.value; u.near.value = e.z > 0 ? 1 - THREE.MathUtils.smoothstep(Math.hypot(e.x, e.z), 3.4, 5.4) : 0; } };
}
