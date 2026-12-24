/*
 * The bridge that hangs: planks on ropes between two pairs of oak posts. It swings a little in the wind, and more underfoot.
 * All of it is drawn along x with the side ways along z, then turned into place; the swing is worked out in those terms, both
 * in the vertex shader and for the visitor's eye.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type Bridge, deckY, onBridge } from "./bridges";
import type { Kit } from "./kit";

export function makeRopeBridge(b: Bridge, ground: { a: (x: number, z: number) => number; b: (x: number, z: number) => number }, kit: Kit) {
  const g = new THREE.Group(), L = b.len, W = b.half + 0.1, rnd = kit.dice(61);
  g.position.set(b.a[0], 0, b.a[1]); g.rotation.y = Math.atan2(-b.dz, b.dx);
  const swing = { value: new THREE.Vector4() }, tread = { value: new THREE.Vector2(-99, 0) }; // sideways, as an S, up and down, twist; where the visitor stands, and how far that presses it down
  const hung = (m: THREE.MeshStandardMaterial) => {
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uSwing: swing, uTread: tread });
      sh.vertexShader = "uniform vec4 uSwing; uniform vec2 uTread;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        { float f = clamp(position.x / ${L.toFixed(2)}, 0.0, 1.0), w = sin(3.14159 * f), d = (position.x - uTread.x) / 3.2;
          transformed.z += uSwing.x * w + uSwing.y * sin(6.28318 * f);
          transformed.y += (uSwing.z + position.z * uSwing.w) * w - uTread.y * exp(-d * d) * min(1.0, w * 3.0); }`);
    };
    m.customProgramCacheKey = () => "hung"; return m;
  };
  const strands = kit.picture(128, (c, D) => { c.fillStyle = "#8d744e"; c.fillRect(0, 0, D, D); for (let i = -4; i < 9; i++) { const x = (i * D) / 4; for (let k = 0; k < 10; k++) { c.strokeStyle = `rgba(${k < 5 ? "58,42,24" : "222,196,150"},${0.1 + 0.05 * Math.abs(k - 5)})`; c.lineWidth = 3; c.beginPath(); c.moveTo(x + k * 3.2, 0); c.lineTo(x + k * 3.2 + D / 2, D); c.stroke(); } } });
  const grain = kit.picture(256, (c, D) => { c.fillStyle = "#c9c0b2"; c.fillRect(0, 0, D, D); for (let i = 0; i < 260; i++) { const y = rnd() * D, v = rnd() < 0.6 ? "60,46,34" : "240,232,218"; c.strokeStyle = `rgba(${v},${0.08 + rnd() * 0.2})`; c.lineWidth = 0.6 + rnd() * 1.6; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(D * 0.3, y + rnd() * 6 - 3, D * 0.6, y + rnd() * 6 - 3, D, y); c.stroke(); } });
  for (const t of [strands, grain]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  const rope = hung(new THREE.MeshStandardMaterial({ map: strands, roughness: 0.95 })), wood = hung(new THREE.MeshStandardMaterial({ map: grain, vertexColors: true, roughness: 0.9 }));
  const ropes: THREE.BufferGeometry[] = [], woods: THREE.BufferGeometry[] = [];

  /** A rope through points: its strands keep their size however long it is. */
  const cord = (p: THREE.Vector3[], r: number, segs: number, round = kit.fancy ? 7 : 5) => {
    const c = p.length === 2 ? new THREE.LineCurve3(p[0], p[1]) : new THREE.CatmullRomCurve3(p), t = new THREE.TubeGeometry(c, segs, r, round, false), uv = t.attributes.uv, len = c.getLength();
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), (uv.getX(i) * len) / (r * 9));
    ropes.push(t.toNonIndexed());
  };
  const tint = new THREE.Color();
  const board = (w: number, h: number, d: number, m: THREE.Matrix4, shade: number) => {
    const o = new THREE.BoxGeometry(w, h, d).toNonIndexed(), n = o.attributes.position.count, c = new Float32Array(n * 3), uv = o.attributes.uv, u0 = rnd(), v0 = rnd(), along = d > w;
    tint.setRGB(0.36, 0.27, 0.185).multiplyScalar(shade);
    for (let i = 0; i < n; i++) { c.set([tint.r, tint.g, tint.b], i * 3); const p = o.attributes.position, a = along ? p.getZ(i) : Math.max(w, h) === h ? p.getY(i) : p.getX(i), q = along ? p.getX(i) + p.getY(i) : Math.max(w, h) === h ? p.getX(i) + p.getZ(i) : p.getZ(i) + p.getY(i); uv.setXY(i, u0 + a * 0.7, v0 + q * 1.4); }
    o.setAttribute("color", new THREE.BufferAttribute(c, 3)); woods.push(o.applyMatrix4(m));
  };
  const rail = (s: number) => deckY(b, s) + 0.98 + 0.72 * Math.pow(Math.abs((2 * s) / L - 1), 7); // high at the posts, then down to the hand
  const at = (s: number, y: number, z: number) => new THREE.Vector3(s, y, z), run = (y: (s: number) => number, z: number, n = 34) => Array.from({ length: n + 1 }, (_, i) => at((i / n) * L, y((i / n) * L), z));

  // the planks, no two alike
  const e = new THREE.Euler(), q = new THREE.Quaternion();
  for (let s = 0.1; s < L; ) {
    const d = 0.2 + rnd() * 0.08, c = s + d / 2, up = Math.atan2(deckY(b, c + 0.1) - deckY(b, c - 0.1), 0.2);
    board(d, 0.045, 2 * W + (rnd() - 0.5) * 0.16, new THREE.Matrix4().compose(at(c, deckY(b, c) - 0.03 + (rnd() - 0.5) * 0.012, (rnd() - 0.5) * 0.05), q.setFromEuler(e.set((rnd() - 0.5) * 0.02, (rnd() - 0.5) * 0.05, up + (rnd() - 0.5) * 0.03)), new THREE.Vector3(1, 1, 1)), 0.72 + rnd() * 0.6);
    s += d + 0.022 + rnd() * 0.02;
  }
  for (const z of [-1, 1]) {
    const Z = z * (W + 0.02);
    for (const o of [0.72, 0]) cord(run((s) => deckY(b, s) - 0.085, z * (W - 0.12 - o)), 0.034, 70); // what the planks are tied to
    cord([at(-0.32, deckY(b, 0) + 1.72, Z), ...run(rail, Z)], 0.036, 90);
    cord(run((s) => deckY(b, s) + 0.48, Z), 0.018, 60, 5);
    const n = Math.round(L / 1.25);
    for (let i = 0; i <= n; i++) { // hangers, with a lashing where each meets the rail
      const s = 0.12 + ((L - 0.24) * i) / n, y = deckY(b, s); cord([at(s, y - 0.09, z * (W - 0.1)), at(s, y + 0.1, Z), at(s, rail(s), Z)], 0.013, 4, 4);
      cord([at(s - 0.05, rail(s) + 0.001, Z), at(s + 0.05, rail(s + 0.05), Z)], 0.05, 1, 6);
      if (i < n) { const t = s + (L - 0.24) / n; cord([at(s, y + 0.02, Z), at(t, rail(t), Z)], 0.009, 1, 4); cord([at(s, rail(s), Z), at(t, deckY(b, t) + 0.02, Z)], 0.009, 1, 4); }
    }
  }
  // posts at either end, wound with rope and stayed to a peg behind them
  for (const [s, h, to] of [[-0.34, ground.a, -1], [L + 0.34, ground.b, 1]] as const) for (const z of [-1, 1]) {
    const Z = z * (W + 0.2), wx = (u: number, v: number) => [b.a[0] + b.dx * u - b.dz * v, b.a[1] + b.dz * u + b.dx * v] as const, [x, y] = wx(s, Z), foot = h(x, y), top = deckY(b, s) + 2.05;
    const one = new THREE.Vector3(1, 1, 1), lean = q.setFromEuler(e.set(z * 0.035, 0, -to * 0.05)).clone();
    board(0.27, top - foot + 0.9, 0.27, new THREE.Matrix4().compose(at(s, (top + foot - 0.9) / 2, Z), lean, one), 0.95);
    board(0.35, 0.07, 0.35, new THREE.Matrix4().compose(at(s + to * 0.05, top + 0.02, Z), lean, one), 0.8);
    for (let i = 0; i < 6; i++) { const t = new THREE.TorusGeometry(0.187, 0.036, 6, 18).rotateX(Math.PI / 2 + 0.06).translate(s + to * 0.035, top - 0.42 + i * 0.066, Z), uv = t.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getY(k), uv.getX(k) * 5); ropes.push(t.toNonIndexed()); }
    const back = s + to * 2.3, Zb = Z + z * 0.55, [px, pz] = wx(back, Zb), peg = h(px, pz);
    cord([at(s, top - 0.25, Z), at(back, peg + 0.22, Zb)], 0.03, 1); board(0.1, 0.75, 0.1, new THREE.Matrix4().compose(at(back + to * 0.04, peg + 0.06, Zb), q.setFromEuler(e.set(0, 0.6, to * 0.4)), one), 0.7);
    kit.circs.push({ x, z: y, r: 0.22 });
  }
  for (const s of [0.0, L]) board(0.3, 0.16, 2 * W + 0.7, new THREE.Matrix4().makeTranslation(s, deckY(b, s) - 0.09, 0), 0.8); // sills
  for (const [list, mat] of [[ropes, rope], [woods, wood]] as const) {
    const m = new THREE.Mesh(mergeGeometries(list.map((o) => { o.deleteAttribute("uv1"); return o; }))!, mat); m.castShadow = m.receiveShadow = true; m.name = "rope bridge"; g.add(m);
  }

  let last = 0, stir = 0, was = new THREE.Vector2();
  return {
    group: g,
    /** Let it swing. `still` keeps it to a breath of wind, for those who asked for less movement. */
    update(t: number, eye: THREE.Vector3, still: boolean) {
      const dt = Math.min(0.1, Math.max(0, t - last)); last = t;
      const [s, o] = onBridge(b, eye.x, eye.z), here = s > -1 && s < L + 1 && Math.abs(o) < b.half + 0.8, pace = dt > 0 ? Math.min(8, Math.hypot(eye.x - was.x, eye.z - was.y) / dt) : 0; was.set(eye.x, eye.z);
      stir += ((here ? Math.min(1, pace / 5) : 0) - stir) * (1 - Math.exp(-dt * (here && pace > 1 ? 0.9 : 0.35)));
      const k = still ? 0.3 : 1, wind = 0.6 + 0.4 * Math.sin(t * 0.13);
      swing.value.set((0.07 * wind + 0.1 * stir) * k * Math.sin(t * 1.15), (0.02 + 0.035 * stir) * k * Math.sin(t * 1.9 + 1), (0.012 + 0.03 * stir) * k * Math.sin(t * 2.6 + 0.4), (0.008 + 0.018 * stir) * k * Math.sin(t * 1.15 + 0.7));
      tread.value.set(s, here ? 0.07 : 0);
    },
    over: (x: number, z: number) => { const [s, o] = onBridge(b, x, z); return s > 0 && s < L && Math.abs(o) < b.half + 0.8; },
    /** How far the planks under a point have been carried, [x, up, z], and how much they lean. */
    sway(x: number, z: number): [number, number, number, number] {
      const [s, o] = onBridge(b, x, z); if (s < 0 || s > L || Math.abs(o) > b.half + 0.8) return [0, 0, 0, 0];
      const f = s / L, w = Math.sin(Math.PI * f), v = swing.value, side = v.x * w + v.y * Math.sin(2 * Math.PI * f);
      return [-b.dz * side, (v.z + o * v.w) * w - 0.05 * Math.min(1, w * 3), b.dx * side, v.w * w];
    },
  };
}
