/*
 * The bridges between the islands: planks on ropes between two pairs of oak posts. They swing a little in the wind, and more underfoot.
 * Each is drawn along x with the side ways along z, then turned into place; the swing is worked out in those terms, both
 * in the vertex shader and for the visitor's eye.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type Bridge, BRIDGES, deckY, onBridge } from "./bridges";
import type { Kit } from "./kit";
import { nextFrame } from "./scanned";

const S01 = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);
type Ends = { a: (x: number, z: number) => number; b: (x: number, z: number) => number };

/** The boards in the scanned timber, from the left edge of one to its right edge, as parts of the picture's width. */
const BOARDS = [[28, 146], [173, 300], [328, 457], [473, 590], [618, 737], [764, 879], [906, 1018]].map(([a, b]) => [(a + 3) / 1024, (b - 3) / 1024]);
const CHUNK = 10; // knots, lashings and loose fibres are drawn for this many metres at a time, near the visitor

/** All of them, with the ground at either end of each. */
export async function makeRopeBridges(ground: Ends, kit: Kit) {
  const group = new THREE.Group(), all: ReturnType<typeof ropeBridge>[] = [], rnd = kit.dice(60);
  const hairs = kit.picture(128, (c, D) => { c.clearRect(0, 0, D, D); c.lineCap = "round"; for (let i = 0; i < 60; i++) { const x = rnd() * D, up = rnd() < 0.5 ? -1 : 1, l = D * (0.16 + rnd() * rnd() * 0.32), b = (rnd() - 0.5) * 60; c.strokeStyle = `rgba(${165 + rnd() * 40},${140 + rnd() * 35},${98 + rnd() * 30},0.85)`; c.lineWidth = 1.1 + rnd() * 0.9; c.beginPath(); c.moveTo(x, D / 2); c.quadraticCurveTo(x + b * 0.2, D / 2 + up * l * 0.6, x + b, D / 2 + up * l); c.stroke(); } });
  for (const [i, b] of BRIDGES.entries()) { const one = ropeBridge(b, ground, kit, hairs, 61 + i); all.push(one); group.add(one.group); await nextFrame(); }
  return {
    group,
    update(t: number, eye: THREE.Vector3, still: boolean) { for (const b of all) b.update(t, eye, still); },
    over: (x: number, z: number) => all.some((b) => b.over(x, z)),
    /** How far the planks under a point have been carried, [x, up, z], and how much they lean. */
    sway: (x: number, z: number): [number, number, number, number] => all.find((b) => b.over(x, z))?.sway(x, z) ?? [0, 0, 0, 0],
  };
}

function ropeBridge(b: Bridge, ground: Ends, kit: Kit, hairs: THREE.Texture, seed: number) {
  const g = new THREE.Group(), L = b.len, W = b.half + 0.1, { fancy } = kit, rnd = kit.dice(seed), any = (r: number) => (rnd() - 0.5) * 2 * r, long = { value: L }, give = Math.min(1.25, Math.max(0.6, L / 57)); // a longer bridge swings further
  g.position.set(b.a[0], 0, b.a[1]); g.rotation.y = Math.atan2(-b.dz, b.dx);
  const swing = { value: new THREE.Vector4() }, tread = { value: new THREE.Vector2(-99, 0) }; // sideways, as an S, up and down, twist; where the visitor stands, and how far that presses it down
  const hung = (m: THREE.MeshStandardMaterial) => {
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uSwing: swing, uTread: tread, uLong: long });
      sh.vertexShader = "uniform vec4 uSwing; uniform vec2 uTread; uniform float uLong;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        { float f = clamp(position.x / uLong, 0.0, 1.0), w = sin(3.14159 * f), d = (position.x - uTread.x) / 3.2;
          transformed.z += uSwing.x * w + uSwing.y * sin(6.28318 * f);
          transformed.y += (uSwing.z + position.z * uSwing.w) * w - uTread.y * exp(-d * d) * min(1.0, w * 3.0); }`);
    };
    m.customProgramCacheKey = () => "hung"; return m;
  };
  const rope = hung(new THREE.MeshStandardMaterial({ map: kit.scan("rope_col", true), normalMap: kit.scan("rope_nrm"), vertexColors: true, roughness: 0.95, envMapIntensity: 0.6 }));
  const wood = hung(new THREE.MeshStandardMaterial({ map: kit.scan("old_planks_02_col", true), normalMap: kit.scan("old_planks_02_nrm"), normalScale: new THREE.Vector2(1.5, 1.5), vertexColors: true, roughness: 0.88, envMapIntensity: 0.6 }));
  const fuzz = hung(new THREE.MeshStandardMaterial({ map: hairs, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.6 }));
  type Bag = { ropes: THREE.BufferGeometry[]; woods: THREE.BufferGeometry[]; hairs: THREE.BufferGeometry[] };
  const bag = (): Bag => ({ ropes: [], woods: [], hairs: [] }), main = bag(), deck = bag(), fine = Array.from({ length: Math.ceil(L / CHUNK) }, bag), near = (s: number) => fine[Math.min(fine.length - 1, Math.max(0, Math.floor(s / CHUNK)))];
  const at = (s: number, y: number, z: number) => new THREE.Vector3(s, y, z), one = at(1, 1, 1), e = new THREE.Euler(), q = new THREE.Quaternion(), tint = new THREE.Color();
  const dye = (o: THREE.BufferGeometry, f: (i: number) => THREE.Color) => { const n = o.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) f(i).toArray(c, i * 3); o.setAttribute("color", new THREE.BufferAttribute(c, 3)); return o; };

  /** A rope through points. Its strands keep their size however long it is; each piece has seen a little more or less of the weather. */
  const cord = (to: Bag, p: THREE.Vector3[], r: number, segs: number, round: number, age = 0.85 + rnd() * 0.35, m?: THREE.Matrix4) => {
    const c = p.length === 2 ? new THREE.LineCurve3(p[0], p[1]) : new THREE.CatmullRomCurve3(p, false, "centripetal"), t = new THREE.TubeGeometry(c, segs, r, round, false), uv = t.attributes.uv, len = c.getLength(), from = rnd();
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), from + (uv.getX(i) * len) / (r * 2.4));
    dye(t, () => tint.setRGB(age * 1.12, age * 1.06, age)); to.ropes.push(m ? t.applyMatrix4(m) : t);
  };
  /** A rope wound round something straight: `n` turns about the x axis, each lying against the last. */
  const coil = (n: number, R: number, r: number, per = 9, up = 0) => Array.from({ length: Math.round(n * per) + 1 }, (_, i) => { const a = up + (i / per) * Math.PI * 2, k = R + r * (0.9 + any(0.12)); return at((i / per - n / 2) * r * 2.05, Math.cos(a) * k, Math.sin(a) * k); });

  /**
   * A piece of old timber, along z: sawn, but no longer quite straight, its edges worn round. `wear` is how pale feet have trodden its middle.
   */
  const timber = (to: Bag, w: number, h: number, d: number, m: THREE.Matrix4, shade: THREE.Color, wear = 0, bow = 0) => {
    const S = fancy ? 5 : 2, c = Math.min(h * 0.3, 0.014), ring: [number, number][] = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2 - c], [w / 2 - c * 1.3, h / 2], [-w / 2 + c * 1.3, h / 2], [-w / 2, h / 2 - c]], R = ring.length;
    const [u0, u1] = BOARDS[Math.floor(rnd() * BOARDS.length)], v0 = rnd(), turn = rnd() < 0.5 ? 1 : -1, P: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [], twist = any(0.02);
    for (let i = 0; i <= S; i++) {
      const f = i / S, z = (f - 0.5) * d, wide = 1 + any(0.035), y = -bow * 4 * f * (1 - f), lean = twist * (f - 0.5) * 2, pale = 1 + wear * (1 - Math.abs(f - 0.5) * 2.6);
      for (let j = 0; j <= R; j++) { const [a, b2] = ring[j % R], x = a * wide; P.push(x, b2 + y + x * lean, z); U.push(u0 + (u1 - u0) * (0.5 + (turn * a) / Math.max(w, 0.2) + (j === 0 || j === R ? 0.02 : 0)), v0 + (z * turn) / 2); const k = pale * (b2 < 0 ? 0.72 : 1); C.push(shade.r * k, shade.g * k, shade.b * k); }
      if (i) for (let j = 0; j < R; j++) { const n = R + 1, p0 = (i - 1) * n + j, p1 = p0 + 1, p2 = p0 + n, p3 = p2 + 1; I.push(p0, p1, p2, p1, p3, p2); }
    }
    for (const i of [0, S]) { const n = R + 1, base = P.length / 3; for (let j = 0; j < R; j++) { P.push(...P.slice((i * n + j) * 3, (i * n + j) * 3 + 3)); U.push(u0 + 0.02 + ring[j][0] * 0.05, v0 + ring[j][1] * 0.05); C.push(shade.r * 0.5, shade.g * 0.47, shade.b * 0.43); } for (let j = 1; j < R - 1; j++) I.push(base, ...(i ? [base + j, base + j + 1] : [base + j + 1, base + j])); }
    const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); o.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); o.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); o.setIndex(I); o.computeVertexNormals();
    to.woods.push(o.applyMatrix4(m));
  };
  /** A round post, standing on y = 0: a trunk without its bark, dished and split by the weather. */
  const trunk = (r: number, h: number, m: THREE.Matrix4) => {
    const N = fancy ? 18 : 11, K = fancy ? 9 : 5, o = new THREE.CylinderGeometry(1, 1, h, N, K, true).translate(0, h / 2, 0), p = o.attributes.position, uv = o.attributes.uv, [u0, u1] = BOARDS[Math.floor(rnd() * BOARDS.length)], a0 = rnd() * 6, lumps = [any(1), any(1), any(1)];
    for (let i = 0; i < p.count; i++) {
      const a = uv.getX(i) * Math.PI * 2, y = p.getY(i), f = y / h, k = r * (1.08 - 0.16 * f) * (1 + 0.035 * Math.sin(3 * a + a0 + f * lumps[0] * 3) + 0.02 * Math.sin(5 * a + lumps[1] * 9)) * (f > 0.995 ? 0.93 : 1);
      p.setX(i, Math.sin(a) * k + 0.018 * Math.sin(f * 5 + a0)); p.setZ(i, Math.cos(a) * k + 0.014 * Math.sin(f * 4 + lumps[2] * 6));
      const t = (uv.getX(i) * 4) % 2, fold = t > 1 ? 2 - t : t; uv.setXY(i, u0 + (u1 - u0) * fold, y / 2 + a0);
    }
    o.computeVertexNormals(); // the seam up its back is hardly seen, but keep it smooth
    { const n = o.attributes.normal; for (let j = 0; j <= K; j++) { const a = j * (N + 1), z = a + N; const x = n.getX(a) + n.getX(z), y = n.getY(a) + n.getY(z), w = n.getZ(a) + n.getZ(z), l = Math.hypot(x, y, w); n.setXYZ(a, x / l, y / l, w / l); n.setXYZ(z, x / l, y / l, w / l); } }
    dye(o, (i) => { const f = p.getY(i) / h; return tint.setRGB(1.5, 1.52, 1.6).multiplyScalar(0.62 + 0.4 * S01(f * 4)); }); main.woods.push(o.applyMatrix4(m));
    const top = new THREE.CircleGeometry(r * 0.87, N).rotateX(-Math.PI / 2).translate(0.018 * Math.sin(5 + a0), h, 0.014 * Math.sin(4 + lumps[2] * 6)), tu = top.attributes.uv; for (let i = 0; i < tu.count; i++) tu.setXY(i, u0 + tu.getX(i) * 0.08, tu.getY(i) * 0.08);
    dye(top, () => tint.setRGB(1.4, 1.35, 1.3)); main.woods.push(top.applyMatrix4(m));
  };

  /* the planks, no two alike */
  const planks: { s: number; d: number; y: number }[] = [];
  for (let s = 0.12; s < L - 0.06; ) {
    const d = Math.min(0.17 + rnd() * 0.12, L - s), c = s + d / 2, up = Math.atan2(deckY(b, c + 0.1) - deckY(b, c - 0.1), 0.2), h = 0.042 + rnd() * 0.016, y = deckY(b, c) - 0.028 + any(0.007), fresh = rnd() < 0.07, l = fresh ? 1.9 : 1.05 + rnd() * 0.65, grey = rnd();
    timber(deck, d, h, 2 * W + any(0.09), new THREE.Matrix4().compose(at(c, y, any(0.035)), q.setFromEuler(e.set(any(0.012), any(0.022), up + any(0.03))), one), new THREE.Color(l * (1.12 - 0.06 * grey), l * (1.14 + 0.08 * grey), l * (1.1 + 0.36 * grey)), 0.22, 0.008 + rnd() * 0.016);
    planks.push({ s: c, d, y: y + h / 2 }); s += d + 0.014 + rnd() * rnd() * 0.035;
  }

  /* what they hang from */
  const many = fancy ? 9 : 6, spans = Math.round(L / 1.25), posts = Array.from({ length: spans + 1 }, (_, i) => 0.12 + ((L - 0.24) * (i + (i && i < spans ? any(0.09) : 0))) / spans);
  const high = (s: number) => deckY(b, s) + 0.98 + 0.72 * Math.pow(Math.abs((2 * s) / L - 1), 7); // high at the posts, then down to the hand
  for (const z of [-1, 1]) {
    const Z = z * (W + 0.03), wave = (s: number) => Z + 0.022 * Math.sin(s * 1.7 + z) + 0.013 * Math.sin(s * 3.9 + 2 * z);
    /** The hand rope dips a little between one hanger and the next. */
    const rail = (s: number) => { let i = 0; while (i < spans - 1 && posts[i + 1] < s) i++; const f = Math.min(1, Math.max(0, (s - posts[i]) / (posts[i + 1] - posts[i]))); return high(s) - 0.035 * 4 * f * (1 - f); };
    const along = (y: (s: number) => number, w: (s: number) => number, step: number) => { const n = Math.ceil(L / step); return Array.from({ length: n + 1 }, (_, i) => { const s = (i / n) * L; return at(s, y(s), w(s)); }); };
    for (const o of [0.12, 0.8]) cord(main, along((s) => deckY(b, s) - 0.092, () => z * (W - o), 1.6), 0.04, Math.round(L * 1.2), many - 1); // what the planks are tied to
    cord(main, [at(-0.36, deckY(b, 0) + 1.7, Z + z * 0.21), ...along(rail, wave, 0.42), at(L + 0.36, deckY(b, L) + 1.7, Z + z * 0.21)], 0.04, Math.round(L * (fancy ? 4 : 2.4)), many);
    cord(main, along((s) => deckY(b, s) + 0.5 + 0.012 * Math.sin(s * 5), (s) => (wave(s) + z * (W + 0.05)) / 2, 0.6), 0.019, Math.round(L * 1.7), many - 3);
    for (let i = 0; i <= spans; i++) {
      const s = posts[i], y = deckY(b, s), top = rail(s), zt = wave(s), to = near(s);
      cord(main, [at(s, y - 0.14, z * (W - 0.12)), at(s + any(0.01), y - 0.06, z * (W + 0.045)), at(s + any(0.015), y + 0.5, z * (W + 0.05)), at(s, top + 0.03, zt)], 0.0145, 7, 5);
      const tilt = Math.atan2(rail(s + 0.05) - rail(s - 0.05), 0.1), m = new THREE.Matrix4().compose(at(s, top, zt), q.setFromEuler(e.set(0, 0, tilt)), one);
      cord(to, coil(3.5, 0.04, 0.0135, fancy ? 9 : 6, rnd() * 6), 0.0135, fancy ? 44 : 20, fancy ? 6 : 4, 0.95 + rnd() * 0.25, m); // a whipping where each meets the rail
      cord(to, coil(1.6, 0.02, 0.0125, 8), 0.0125, 14, 4, 1, new THREE.Matrix4().compose(at(s, y + 0.5 + 0.012 * Math.sin(s * 5), z * (W + 0.045)), q.identity(), one));
      { const l = 0.07 + rnd() * 0.16, out = any(0.05); cord(to, [at(s + 0.05, top - 0.03, zt + z * 0.035), at(s + 0.058, top - 0.07, zt + z * 0.05), at(s + 0.06 + out, top - 0.07 - l, zt + z * (0.045 + rnd() * 0.03))], 0.0105, 6, 4); if (fancy) tuft(to, at(s + 0.06 + out, top - 0.085 - l, zt + z * 0.055), 0.06, Math.PI / 2); } // its loose end
      if (i === spans) continue;
      const t = posts[i + 1], yt = deckY(b, t), slack = 0.02 + rnd() * 0.04, mid = (s + t) / 2, lace = (y0: number, z0: number, y1: number, z1: number) => cord(main, [at(s, y0, z0), at(mid + any(0.03), (y0 + y1) / 2 - slack, (z0 + z1) / 2 + z * 0.012), at(t, y1, z1)], 0.0095, 5, 4);
      lace(y + 0.0, z * (W + 0.05), rail(t) - 0.03, wave(t)); lace(top - 0.03, zt, yt + 0.0, z * (W + 0.05));
    }
    // each plank is bound down to the rope beneath it
    for (const p of planks) for (const o of fancy ? [-0.013, 0.013] : [0]) { const zz = z * (W - 0.12) + o + any(0.006), a = p.d / 2 + 0.006, sl = (deckY(b, p.s + a) - deckY(b, p.s - a)) / 2; cord(near(p.s), [at(p.s - a - 0.004, p.y - 0.09 - sl, zz), at(p.s - a, p.y - 0.008 - sl, zz), at(p.s - a + 0.03, p.y + 0.009 - sl * 0.7, zz), at(p.s + a - 0.03, p.y + 0.009 + sl * 0.7, zz), at(p.s + a, p.y - 0.008 + sl, zz), at(p.s + a + 0.004, p.y - 0.09 + sl, zz)], 0.0115, fancy ? 9 : 6, 4); }
    // loose fibres all along the hand rope
    if (fancy) for (let s = 0.1; s < L; s += 0.09) tuft(near(s), at(s, rail(s), wave(s)), 0.13, rnd() * 6);
  }
  function tuft(to: Bag, p: THREE.Vector3, size: number, turn: number) { const o = new THREE.PlaneGeometry(size, size); dye(o, () => tint.setRGB(1, 1, 1)); to.hairs.push(o.applyMatrix4(new THREE.Matrix4().compose(p, q.setFromEuler(e.set(turn, 0, turn === Math.PI / 2 ? Math.PI / 2 : any(0.2))), one))); }

  /* posts at either end, wound with rope and stayed to a peg behind them */
  for (const [s, h, to] of [[-0.36, ground.a, -1], [L + 0.36, ground.b, 1]] as const) for (const z of [-1, 1]) {
    const Z = z * (W + 0.24), wx = (u: number, v: number) => [b.a[0] + b.dx * u - b.dz * v, b.a[1] + b.dz * u + b.dx * v] as const, [x, y] = wx(s, Z), foot = h(x, y) - 0.9, top = deckY(b, s) + 2.02 + any(0.06), R = 0.155;
    const m = new THREE.Matrix4().compose(at(s, foot, Z), q.setFromEuler(e.set(z * 0.035 + any(0.01), rnd() * 6, -to * 0.05)), one), upright = new THREE.Matrix4().makeRotationZ(Math.PI / 2), wound = (n: number, r: number, height: number) => cord(main, coil(n, R * 1.0, r, 12, rnd() * 6), r, Math.round(n * (fancy ? 20 : 11)), fancy ? 7 : 5, 1, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, height, 0)).multiply(upright));
    trunk(R, top - foot, m); wound(6.5, 0.036, deckY(b, s) + 1.68 - foot); wound(3.5, 0.036, deckY(b, s) - 0.02 - foot);
    const back = s + to * 2.3, Zb = Z + z * 0.55, [px, pz] = wx(back, Zb), peg = h(px, pz), tie = at(s + to * 0.1, deckY(b, s) + 1.6, Z), end = at(back, peg + 0.2, Zb);
    cord(main, [tie, tie.clone().lerp(end, 0.35).add(at(0, -0.06, 0)), tie.clone().lerp(end, 0.7).add(at(0, -0.07, 0)), end], 0.033, 16, many - 1);
    const pm = new THREE.Matrix4().compose(at(back - to * 0.12, peg - 0.35, Zb), q.setFromEuler(e.set(0, 0, -to * 0.42)), one); trunk(0.072, 0.82, pm);
    cord(main, coil(2.5, 0.074, 0.03, 10, 1), 0.03, 30, 6, 1, pm.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.62, 0)).multiply(upright));
    kit.circs.push({ x, z: y, r: 0.22 });
  }
  const beam = new THREE.Color(1.3, 1.3, 1.32);
  for (const [s, to] of [[-0.02, -1], [L + 0.02, 1]]) timber(main, 0.26, 0.2, 2 * W + 0.62, new THREE.Matrix4().compose(at(s + to * 0.04, deckY(b, s) - 0.1, 0), q.setFromEuler(e.set(0, any(0.01), 0)), one), beam, 0.15); // sills

  const build = (from: Bag, shadow: boolean, into: THREE.Object3D) => {
    for (const [list, mat] of [[from.ropes, rope], [from.woods, wood], [from.hairs, fuzz]] as const) {
      if (!list.length) continue;
      const m = new THREE.Mesh(mergeGeometries(list)!, mat); m.castShadow = shadow; m.receiveShadow = true; m.userData.airy = true; m.name = "rope bridge"; into.add(m);
    }
    return into;
  };
  build(main, true, g); build(deck, false, g);
  { // the planks' shadow comes from one plain strip beneath them, so their edges are not speckled by each other's
    const n = Math.round(L), o = new THREE.PlaneGeometry(L, 2 * W, n, 1).rotateX(-Math.PI / 2).translate(L / 2, 0, 0), p = o.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, deckY(b, p.getX(i)) - 0.12);
    const m = new THREE.Mesh(o, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); m.castShadow = true; m.name = "rope bridge"; g.add(m);
  }
  const small = fine.map((f, i) => { const o = build(f, false, new THREE.Group()); o.visible = false; g.add(o); const s = (i + 0.5) * CHUNK; return { o, x: b.a[0] + b.dx * s, y: deckY(b, s), z: b.a[1] + b.dz * s }; }), sees = fancy ? 26 : 17;

  let last = 0, stir = 0, was = new THREE.Vector2();
  return {
    group: g,
    /** Let it swing. `still` keeps it to a breath of wind, for those who asked for less movement. */
    update(t: number, eye: THREE.Vector3, still: boolean) {
      const dt = Math.min(0.1, Math.max(0, t - last)); last = t;
      for (const f of small) f.o.visible = Math.hypot(f.x - eye.x, f.y - eye.y, f.z - eye.z) < sees;
      const [s, o] = onBridge(b, eye.x, eye.z), here = s > -1 && s < L + 1 && Math.abs(o) < b.half + 0.8, pace = dt > 0 ? Math.min(8, Math.hypot(eye.x - was.x, eye.z - was.y) / dt) : 0; was.set(eye.x, eye.z);
      stir += ((here ? Math.min(1, pace / 5) : 0) - stir) * (1 - Math.exp(-dt * (here && pace > 1 ? 0.9 : 0.35)));
      const k = (still ? 0.3 : 1) * give, wind = 0.6 + 0.4 * Math.sin(t * 0.13);
      swing.value.set((0.07 * wind + 0.1 * stir) * k * Math.sin(t * 1.15), (0.02 + 0.035 * stir) * k * Math.sin(t * 1.9 + 1), (0.012 + 0.03 * stir) * k * Math.sin(t * 2.6 + 0.4), (0.008 + 0.018 * stir) * k * Math.sin(t * 1.15 + 0.7));
      tread.value.set(s, here ? 0.07 : 0);
    },
    over: (x: number, z: number) => { const [s, o] = onBridge(b, x, z); return s > 0 && s < L && Math.abs(o) < b.half + 0.8; },
    sway(x: number, z: number): [number, number, number, number] {
      const [s, o] = onBridge(b, x, z), f = s / L, w = Math.sin(Math.PI * f), v = swing.value, side = v.x * w + v.y * Math.sin(2 * Math.PI * f);
      return [-b.dz * side, (v.z + o * v.w) * w - 0.05 * Math.min(1, w * 3), b.dx * side, v.w * w];
    },
  };
}
