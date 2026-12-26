/*
 * What lives on the second land and takes notice of a visitor: long-finned fish that come up to the bank and swim along beside whoever
 * walks there, a heron that turns its head, and small birds, some the colours of fire and some of the sea, that stop singing and watch.
 */
import * as THREE from "three";
import { FAR_GROUND, groundLit } from "./baked";
import { country, farEdge, farGround, JETTY, offPath, POND, shore } from "./far-map";
import type { Kit } from "./kit";
import { waterTime } from "./water";

type V2 = [number, number];
const turnTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/* ---------- fish ---------- */
/** A carp a metre long before it is scaled, nose to +z, with fins like scarves. `fin`: how far a point is out along a fin; `along`: from nose to tail. */
function fishShape(fine: boolean) {
  const P: number[] = [], F: number[] = [], I: number[] = [], N = fine ? 14 : 9, R = fine ? 10 : 7, half = (t: number) => 0.115 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.06)) ** 0.75 * (1 - 0.55 * t), put = (x: number, y: number, z: number, fin: number) => { P.push(x, y, z); F.push(fin); return P.length / 3 - 1; };
  for (let j = 0; j <= N; j++) { const t = j / N, w = half(t); for (let i = 0; i <= R; i++) { const a = (i / R) * Math.PI * 2; put(Math.sin(a) * w, Math.cos(a) * w * 1.12, 0.5 - t * 0.72, 0); if (i < R && j < N) { const k = j * (R + 1) + i; I.push(k, k + 1, k + R + 1, k + 1, k + R + 2, k + R + 1); } } }
  const veil = (root: [number, number, number], tip: [number, number, number][], n: number) => { // a fan from a root to a wavy edge
    const c = put(...root, 0), ids = tip.map(([x, y, z], i) => [put((root[0] + x) / 2, (root[1] + y) / 2 + 0.01 * Math.sin(i * 2), (root[2] + z) / 2, 0.5), put(x, y, z, 1)]); for (let i = 0; i < n - 1; i++) { const [a, b] = ids[i], [d, e] = ids[i + 1]; I.push(c, a, d, a, b, d, b, e, d); }
  };
  const fan = (n: number, f: (t: number) => [number, number, number]) => Array.from({ length: n }, (_, i) => f(i / (n - 1))), n = fine ? 7 : 5;
  veil([0, 0, -0.2], fan(n, (t) => { const a = (t - 0.5) * 2; return [0.05 * Math.sin(t * 9), a * 0.2, -0.2 - 0.42 * (0.62 + 0.38 * Math.abs(a))]; }), n); // the tail, forked and long
  veil([0, 0, -0.2], fan(n, (t) => { const a = (t - 0.5) * 2; return [a * 0.13, 0.03, -0.2 - 0.36 * (0.7 + 0.3 * Math.abs(a))]; }), n); // and the same seen from above
  for (const e of [-1, 1]) veil([e * 0.085, -0.03, 0.24], fan(n, (t) => [e * (0.12 + 0.2 * Math.sin(0.5 + t * 1.6)), -0.05, 0.27 - 0.3 * t]), n);
  veil([0, 0.1, 0.12], fan(n, (t) => [0.02 * Math.sin(t * 7), 0.12 + 0.07 * Math.sin(Math.PI * Math.min(1, t * 1.2 + 0.1)), 0.18 - 0.36 * t]), n);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("fin", new THREE.Float32BufferAttribute(F, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function makeFish(to: THREE.Object3D, kit: Kit) {
  const n = kit.fancy ? 15 : 9, rnd = kit.dice(301), g = fishShape(kit.fancy), own = new Float32Array(n * 4), beat = new Float32Array(n * 2);
  // body colour, how much of it is spotted, and with what
  const kinds: [number, number][] = [[0, 0.1], [1, 0.45], [2, 0.15], [0, 0.35], [1, 0.05], [0, 0.0], [2, 0.4], [1, 0.6]];
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: waterTime, tGround: FAR_GROUND.light, uTop: { value: POND.y } },
    vertexShader: `attribute float fin; attribute vec4 own; attribute vec2 beat; varying vec3 vP, vN, vB; varying float vFin; varying vec4 vO; varying float vRise; uniform float uTop;
      void main() {
        vec3 p = position; float t = 0.5 - p.z, w = beat.x - t * 5.5, k = beat.y;
        p.x += sin(w) * (0.012 + 0.11 * t * t) * k * (1.0 + 0.5 * fin); p.xy += fin * 0.022 * vec2(sin(w * 0.7 + p.y * 9.0), cos(w * 0.6 + p.z * 11.0));
        vB = position; vFin = fin; vO = own; vec4 q = modelMatrix * instanceMatrix * vec4(p, 1.0); vP = q.xyz; vRise = uTop - q.y; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * q;
      }`,
    fragmentShader: `varying vec3 vP, vN, vB; varying float vFin, vRise; varying vec4 vO; uniform float uT; uniform sampler2D tGround;
      #include <common>
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        if (vRise < 0.012) discard;
        vec3 gold = vec3(0.95, 0.36, 0.03), white = vec3(0.93, 0.88, 0.8), black = vec3(0.035, 0.035, 0.05), c = vO.x < 0.5 ? gold : vO.x < 1.5 ? white : black, spot = vO.x < 0.5 ? white : vO.x < 1.5 ? gold : gold * 0.8;
        c = mix(c, spot, smoothstep(0.0, 0.09, vO.y + 0.32 - n2(vB.xz * vec2(7.0, 5.0) + vO.z) - 0.18)); c *= 0.82 + 0.3 * n2(vB.zy * 46.0) * (1.0 - vFin);
        vec3 V = normalize(cameraPosition - vP), N = normalize(vN); float up = abs(N.y) * 0.45 + 0.55, F = pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);
        vec3 lit = texture2D(tGround, (vP.xz - vec2(${FAR_GROUND.x.toFixed(1)}, ${FAR_GROUND.z.toFixed(1)})) / ${FAR_GROUND.span.toFixed(1)} + 0.5).rgb * 2.4 + vec3(0.5, 0.42, 0.33);
        // light wavers over them as it comes down through the ripples
        float web = pow(1.0 - abs(2.0 * n2(vP.xz * 3.1 + uT * vec2(0.5, 0.35)) - 1.0), 5.0);
        c *= lit * up * (0.8 + 0.7 * web); float go = max(vRise, 0.0) / max(0.3, V.y) + max(vRise, 0.0); vec3 pass = exp(-go * vec3(1.5, 1.0, 1.3)); c = c * pass + vec3(0.03, 0.055, 0.032) * (1.0 - pass);
        gl_FragColor = vec4(c, (1.0 - F) * mix(0.95, 0.42 - 0.18 * n2(vB.yz * 60.0), smoothstep(0.1, 0.7, vFin)) * exp(-go * 0.55));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const im = new THREE.InstancedMesh(g, mat, n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.renderOrder = 2; im.frustumCulled = false;
  const all = Array.from({ length: n }, (_, i) => { const a = rnd() * 6.28, r = rnd() * 0.7, k = kinds[i % kinds.length]; own.set([k[0], k[1], rnd() * 50, rnd()], i * 4); return { x: POND.x + Math.sin(a) * r * POND.rx, z: POND.z + Math.cos(a) * r * POND.rz, y: POND.y - 0.35, a: rnd() * 6.28, v: 0.3, w: rnd() * 6.28, s: (kit.fancy ? 0.42 : 0.46) + rnd() * 0.26, tx: 0, tz: 0, till: 0, fan: ((i + 0.5) / n) * 2 - 1, lag: 0.4 + rnd() * 1.4 }; });
  g.setAttribute("own", new THREE.InstancedBufferAttribute(own, 4)); const beats = new THREE.InstancedBufferAttribute(beat, 2); beats.setUsage(THREE.DynamicDrawUsage); g.setAttribute("beat", beats); to.add(im);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  let met = 0;
  /** The water nearest to a visitor by the pond, a little way out, or null when nobody is there. */
  const meeting = (cam: THREE.Vector3): V2 | null => {
    let x = cam.x, z = cam.z; const d = shore(x, z); if (d > 4.6 || cam.y > POND.y + 5) return null;
    if (d < -1.1) return [x, z]; // on the landing stage: beneath their feet
    for (let i = 0; i < 40 && shore(x, z) > -0.95; i++) { const l = Math.hypot(POND.x - x, POND.z - z); x += ((POND.x - x) / l) * 0.18; z += ((POND.z - z) / l) * 0.18; } return [x, z];
  };
  return (t: number, dt: number, cam: THREE.Vector3) => {
    im.visible = Math.hypot(cam.x - POND.x, cam.z - POND.z) < 75; if (!im.visible || dt <= 0) { if (im.visible && !met) met = 1; else if (!im.visible) return; }
    const to = meeting(cam), f = Math.min(dt, 0.05), away = Math.atan2(cam.x - POND.x, cam.z - POND.z);
    all.forEach((b, i) => {
      if (to) { const s = b.fan * 1.9, o = 0.15 + (i % 3) * 0.42; b.tx = to[0] + Math.cos(away) * s - Math.sin(away) * o; b.tz = to[1] - Math.sin(away) * s - Math.cos(away) * o; b.till = 0; }
      else if (t > b.till || Math.hypot(b.tx - b.x, b.tz - b.z) < 0.6) { b.till = t + 6 + Math.random() * 14; for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 0.85; b.tx = POND.x + Math.sin(a) * r * POND.rx; b.tz = POND.z + Math.cos(a) * r * POND.rz; if (shore(b.tx, b.tz) < -1.4) break; } }
      let dx = b.tx - b.x, dz = b.tz - b.z; const d = Math.hypot(dx, dz);
      for (const c of all) { if (c === b) continue; const ox = b.x - c.x, oz = b.z - c.z, l = Math.hypot(ox, oz); if (l < 0.42 && l > 1e-3) { dx += (ox / l) * (0.42 - l) * 5; dz += (oz / l) * (0.42 - l) * 5; } }
      if (shore(b.x, b.z) > -0.75) { dx += (POND.x - b.x) * 0.5; dz += (POND.z - b.z) * 0.5; } // never aground
      const want = to ? (d < 0.35 ? 0.05 : Math.min(1.9, 0.35 + d * 0.8)) : 0.28 + 0.16 * Math.sin(t * 0.4 + i), face = to && d < 0.5 ? away + b.fan * -0.5 : Math.atan2(dx, dz), by = turnTo(b.a, face); // those that have arrived look up at the visitor
      b.a += by * Math.min(1, f * (to ? 3.4 : 1.2)); b.v += (want * (0.35 + 0.65 * Math.max(0, Math.cos(by))) - b.v) * Math.min(1, f * 2.2 / b.lag);
      b.x += Math.sin(b.a) * b.v * f; b.z += Math.cos(b.a) * b.v * f; b.w += f * (3 + b.v * 9);
      const top = POND.y - (to ? 0.085 + (i % 4) * 0.03 : 0.26 + 0.12 * Math.sin(t * 0.21 + i * 1.9)); b.y += (Math.max(top, Math.min(top, farGround(b.x, b.z) + 0.1)) - b.y) * Math.min(1, f * 1.1);
      beat[i * 2] = b.w; beat[i * 2 + 1] = 0.5 + Math.min(1.1, b.v * 0.9);
      im.setMatrixAt(i, m.compose(p.set(b.x, b.y, b.z), q.setFromEuler(e.set(to && d < 0.6 ? -0.16 : 0, b.a, -by * 0.2, "YXZ")), sc.setScalar(b.s)));
    });
    im.instanceMatrix.needsUpdate = beats.needsUpdate = true;
  };
}

/* ---------- the heron ---------- */
/** Up to its ankles in the shallows, where the paved walk passes: which way from the pond's middle. */
export const HERON = (() => { const a = 1.3; let r = POND.rx; while (shore(POND.x + Math.sin(a) * r, POND.z + Math.cos(a) * r) > -0.4) r -= 0.05; return { x: POND.x + Math.sin(a) * r, z: POND.z + Math.cos(a) * r, turn: -1.9, s: 1.12 }; })();
function makeHeron(to: THREE.Object3D, kit: Kit, shapes: Map<string, THREE.BufferGeometry>) {
  const mat = groundLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), FAR_GROUND), g = new THREE.Group(), foot = farGround(HERON.x, HERON.z), leg = groundLit(new THREE.MeshStandardMaterial({ color: 0x6b5a3c, roughness: 0.7 }), FAR_GROUND);
  g.position.set(HERON.x, foot, HERON.z); g.rotation.y = HERON.turn; g.scale.setScalar(HERON.s); to.add(g);
  const body = new THREE.Mesh(shapes.get("heron")!, mat), head = new THREE.Mesh(shapes.get("heronhead")!, mat); head.position.set(0, 0.845, 0.135); body.add(head); g.add(body);
  for (const e of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.006, 0.4, 6).translate(0, 0.2, 0), leg); m.position.set(e * 0.038, 0, 0.02); g.add(m); const knee = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), leg); knee.position.set(e * 0.038, 0.2, 0.02); g.add(knee); }
  kit.shadowed(g); let look = 0, idle = 0.4, next = 0; kit.circs.push({ x: HERON.x, z: HERON.z, r: 0.3 });
  return (t: number, dt: number, cam: THREE.Vector3) => {
    const d = Math.hypot(cam.x - HERON.x, cam.z - HERON.z); g.visible = d < 110; if (!g.visible) return;
    if (t > next) { next = t + 3 + Math.random() * 6; idle = (Math.random() - 0.5) * 1.9; }
    const want = d < 13 ? Math.max(-1.9, Math.min(1.9, turnTo(HERON.turn, Math.atan2(cam.x - HERON.x, cam.z - HERON.z)))) : idle; // it moves its head all at once, then is still
    look += (want - look) * Math.min(1, dt * (d < 13 ? 5 : 3.5)); head.rotation.y = look; head.rotation.x = d < 13 ? -0.08 : 0.12; body.rotation.x = 0.012 * Math.sin(t * 0.8);
  };
}

/* ---------- small birds ---------- */
/** Boughs to sit on, in each scanned tree's own measure. */
const BOUGHS: Record<string, [number, number, number][]> = {
  olive: [[-0.27, 1.16, 0.07], [-0.13, 1.67, 1.02], [-0.89, 1.95, 1.43], [-0.68, 1.8, 1.01], [0, 0.76, 0.38], [0.39, 1.85, 1.22], [-0.57, 1.24, 0.16]],
  fig: [[0.08, 1.77, -1.16], [1.05, 1.47, -0.9], [-0.59, 1.8, -0.54], [-0.27, 1.35, 0.04], [0.03, 1.66, -0.64], [-0.16, 0.98, -0.37], [1.14, 1.65, -1.23]],
  violet: [[-2.34, 4.76, 0], [-0.08, 4.55, -3.57], [-0.67, 3.89, -2.05], [0.16, 7.13, -1.77], [-1.11, 7.4, -1.39], [0.93, 7.79, 1.66]],
};
const FIRE = [0xe23b12, 0xf07a14, 0xf6b21c, 0xb81d16], SEA = [0x0f8f98, 0x1b62b8, 0x37bfae, 0x24408f];
export type Song = { x: number; y: number; z: number; near: number };
/** `perches`: other places to sit, on what people have built here. */
function makeSongbirds(to: THREE.Object3D, kit: Kit, shapes: Map<string, THREE.BufferGeometry>, perches: THREE.Vector3[]) {
  const rnd = kit.dice(302), n = kit.fancy ? 44 : 26, spots: { p: THREE.Vector3; fire: boolean }[] = [], v = new THREE.Vector3();
  const fiery = (x: number, z: number) => country("grove", x, z) + country("scrub", x, z) + country("heath", x, z) * 0.8 > country("wet", x, z) + country("blossom", x, z) + country("wood", x, z) * 0.6 + 0.1;
  for (const [k, list] of Object.entries(BOUGHS)) for (const m of kit.planted[k] ?? []) { if (m.elements[14] > -100) { if (farEdge(m.elements[12], m.elements[14]) < 0) continue; } if (offPath(m.elements[12], m.elements[14]) > 10) continue; for (const b of list) { v.set(...b).applyMatrix4(m); spots.push({ p: v.clone(), fire: fiery(v.x, v.z) }); } }
  for (const p of perches) spots.push({ p, fire: fiery(p.x, p.z) });
  for (let i = 0; i < 900 && spots.length < 400; i++) { const x = -215 + rnd() * 345, z = -262 + rnd() * 245, o = offPath(x, z); if (o < 0.8 || o > 4 || farEdge(x, z) < 2 || shore(x, z) < 0.6 || rnd() > 0.35) continue; spots.push({ p: new THREE.Vector3(x, farGround(x, z), z), fire: fiery(x, z) }); }
  // they keep together in small flocks: a first one anywhere, and the rest near it
  const birds: { at: THREE.Vector3; from: THREE.Vector3; fly: number; a: number; look: number; next: number; tint: THREE.Color; s: number; ph: number; still: number }[] = [], free = [...spots];
  while (birds.length < n && free.length) {
    const first = free.splice(Math.floor(rnd() * free.length), 1)[0], some = [first, ...free.filter((q) => q.p.distanceTo(first.p) < 9).slice(0, 5)], pal = first.fire ? FIRE : SEA;
    for (const q of some) { const i = free.indexOf(q); if (i >= 0) free.splice(i, 1); if (birds.length < n) birds.push({ at: q.p, from: q.p.clone(), fly: 1, a: rnd() * 6.28, look: 0, next: 0, tint: new THREE.Color(pal[Math.floor(rnd() * pal.length)]), s: 1.25 + rnd() * 0.45, ph: rnd() * 6.28, still: 0 }); }
    for (let i = free.length - 1; i >= 0; i--) if (free[i].p.distanceTo(first.p) < 26) free.splice(i, 1);
  }
  const mat = groundLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), FAR_GROUND), of = (g: THREE.BufferGeometry, m: THREE.Material) => { const im = new THREE.InstancedMesh(g, m, birds.length); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; birds.forEach((b, i) => im.setColorAt(i, b.tint)); to.add(im); return im; };
  const wing = new THREE.BufferGeometry(); wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.022, 0.05, 0, 0.02, 0, 0, -0.022, 0.05, 0, 0.02, 0.1, 0, -0.022, 0, 0, -0.022, 0, 0, 0.022, 0, 0, -0.022, -0.05, 0, 0.02, -0.05, 0, 0.02, 0, 0, -0.022, -0.1, 0, -0.022], 3)); wing.computeVertexNormals();
  const flap = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 }); flap.onBeforeCompile = (sh) => { sh.uniforms.uT = waterTime; sh.vertexShader = "uniform float uT;\n" + sh.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position; { float b = sin(uT * 46.0 + float(gl_InstanceID)) * 0.95 + 0.1, l = abs(position.x); transformed.x *= cos(b); transformed.y += l * sin(b) + 0.055; }"); };
  const body = of(shapes.get("bird")!, mat), head = of(shapes.get("birdhead")!, mat), wings = of(wing, groundLit(flap, FAR_GROUND));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), nape = new THREE.Vector3(), songs: Song[] = [], NEAR = 9; let quiet = false;
  return {
    /** Those that sing just now: none while someone walks among them. */
    get songs() { return songs; }, get quiet() { return quiet; },
    /** For checks. */
    birds,
    update(t: number, dt: number, cam: THREE.Vector3) {
      songs.length = 0; quiet = false;
      birds.forEach((b, i) => {
        const d = Math.hypot(b.at.x - cam.x, b.at.z - cam.z), shown = d < (kit.fancy ? 75 : 48); if (!shown) { sc.setScalar(0); m.compose(b.at, q.identity(), sc); body.setMatrixAt(i, m); head.setMatrixAt(i, m); wings.setMatrixAt(i, m); if (d < 90) songs.push({ x: b.at.x, y: b.at.y, z: b.at.z, near: d }); return; }
        const watching = d < NEAR, to = Math.atan2(cam.x - b.at.x, cam.z - b.at.z); if (watching) quiet = true; else songs.push({ x: b.at.x, y: b.at.y, z: b.at.z, near: d });
        // too close: it flits to another seat nearby, and goes on watching from there
        if (d < 1.9 && Math.abs(b.at.y - cam.y) < 1.8 && b.fly >= 1) { const seat = spots.filter((s) => s.p.distanceTo(b.at) > 2.5 && s.p.distanceTo(b.at) < 14 && Math.hypot(s.p.x - cam.x, s.p.z - cam.z) > 3.5 && !birds.some((o) => o.at.distanceTo(s.p) < 0.3)); if (seat.length) { b.from.copy(b.at); b.at = seat[Math.floor(Math.random() * seat.length)].p; b.fly = 0; b.a = Math.atan2(b.at.x - b.from.x, b.at.z - b.from.z); } }
        if (b.fly < 1) b.fly = Math.min(1, b.fly + dt / (0.35 + b.from.distanceTo(b.at) * 0.13));
        else if (watching) { const off = turnTo(b.a, to); if (Math.abs(off) > 1.5) b.a += off * Math.min(1, dt * 4); b.look += (Math.max(-1.7, Math.min(1.7, turnTo(b.a, to))) - b.look) * Math.min(1, dt * 11); }
        else { if (t > b.next) { b.next = t + 0.4 + Math.random() * 2.2; b.still = (Math.random() - 0.5) * 2.2; if (Math.random() < 0.16) b.a += (Math.random() - 0.5) * 1.8; } b.look += (b.still - b.look) * Math.min(1, dt * 16); }
        const u = b.fly, air = u < 1, k = u * u * (3 - 2 * u), sing = !watching && !air ? Math.max(0, Math.sin(t * 0.7 + b.ph) - 0.75) * 4 : 0;
        p.lerpVectors(b.from, b.at, air ? k : 1); if (air) p.y += Math.sin(Math.PI * u) * (0.5 + b.from.distanceTo(b.at) * 0.09); else p.y += Math.max(0, Math.sin(t * 5 + b.ph)) * 0.002;
        q.setFromEuler(e.set(air ? 0.35 : -0.1 * sing, b.a, 0, "YXZ")); body.setMatrixAt(i, m.compose(p, q, sc.setScalar(b.s)));
        nape.set(0, 0.076, 0.019).multiplyScalar(b.s).applyQuaternion(q).add(p); q.setFromEuler(e.set(-0.35 * sing + 0.05 * Math.sin(t * 23 + b.ph) * sing, b.a + b.look, watching ? 0.18 * Math.sin(b.ph) : 0, "YXZ")); head.setMatrixAt(i, m.compose(nape, q, sc));
        q.setFromEuler(e.set(0.2, b.a, 0, "YXZ")); wings.setMatrixAt(i, m.compose(p, q, sc.setScalar(air ? b.s : 0)));
      });
      for (const im of [body, head, wings]) im.instanceMatrix.needsUpdate = true;
    },
  };
}

export function makeFauna(to: THREE.Object3D, kit: Kit, shapes: Map<string, THREE.BufferGeometry>, perches: THREE.Vector3[]) {
  // two on the posts of the landing stage
  for (const e of [-1, 1]) { const s = JETTY.back - JETTY.long + 0.12, u = Math.sin(JETTY.turn), v = Math.cos(JETTY.turn), o = e * (JETTY.half + 0.04); perches.push(new THREE.Vector3(POND.x + u * s + v * o, JETTY.y + (e > 0 ? 0.8 : 0.8), POND.z + v * s - u * o)); }
  const fish = makeFish(to, kit), heron = makeHeron(to, kit, shapes), birds = makeSongbirds(to, kit, shapes, perches);
  return { birds, update(t: number, dt: number, cam: THREE.Vector3) { fish(t, dt, cam); heron(t, dt, cam); birds.update(t, dt, cam); } };
}
