/*
 * A maze of clipped leaves on the western headland, entered beneath two old trees that have grown into one another. A path that ends
 * always ends at something: a flower as tall as a door that opens as one comes near, a bowl of water, or a hooded figure from Ari's
 * painting "Wanderer", which has turned round when one looks again. In the middle lies a still pool.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FAR_GROUND, groundLit } from "./baked";
import { farGround } from "./far-map";
import { type Mirror, waterSkin } from "./flow";
import { ARCH, findAt, inMaze, MAZE, MAZE_FINDS, MAZE_GAPS, MAZE_WALLS } from "./garden-map";
import type { Kit } from "./kit";
import { makeLeafage } from "./leafage";

type Spray = { p: THREE.Vector3; n: THREE.Vector3; s: number; k: number };
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function makeMaze(to: THREE.Object3D, kit: Kit, mirror: Mirror, shapes: Map<string, THREE.BufferGeometry>) {
  const { fancy } = kit, rnd = kit.dice(151), all = new THREE.Group(), leaves = makeLeafage(kit), sprays: Spray[] = [], cores: THREE.BufferGeometry[] = [], perches: THREE.Vector3[] = [], dense = fancy ? 25 : 8.5, big = fancy ? 0.29 : 0.48; to.add(all);
  /** One length of hedge along a line, rounded on top and a little uneven, its ends closed. */
  const hedge = (line: THREE.Vector3[], half: number) => {
    const P: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [], tall = MAZE.tall, prof: [number, number][] = [[-1, 0], [-1.04, 0.5], [-1.02, 1.2], [-1, tall - 0.22], [-0.82, tall - 0.04], [0, tall + 0.03], [0.82, tall - 0.04], [1, tall - 0.22], [1.02, 1.2], [1.04, 0.5], [1, 0]], NP = prof.length; let run = 0;
    const across = line.map((_, j) => { const a = line[Math.max(0, j - 1)], b = line[Math.min(line.length - 1, j + 1)]; return new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize(); });
    line.forEach((c, j) => {
      if (j) run += c.distanceTo(line[j - 1]); let up = 0; const y = farGround(c.x, c.z) - 0.12, end = j === 0 || j === line.length - 1 ? 0.8 : 1;
      prof.forEach(([u, v], i) => { if (i) up += Math.hypot((u - prof[i - 1][0]) * half, v - prof[i - 1][1]); const bump = 1 + 0.07 * Math.sin(c.x * 2.3 + v * 3) * Math.cos(c.z * 2.7 + u); P.push(c.x + across[j].x * u * half * bump * end, y + v * (1 + 0.012 * Math.sin(c.x * 1.7 + c.z * 1.3)), c.z + across[j].z * u * half * bump * end); U.push(run / 1.15, up / 1.15); const l = 0.45 + 0.85 * Math.min(1, v / 1.7) ** 0.8; C.push(l * 0.9, l * 0.95, l * 0.85); if (i + 1 < NP && j + 1 < line.length) { const k = j * NP + i; I.push(k, k + 1, k + NP, k + 1, k + NP + 1, k + NP); } });
    });
    for (const [k0, flip] of [[0, 1], [(line.length - 1) * NP, 0]]) for (let i = 1; i + 1 < NP; i++) flip ? I.push(k0, k0 + i + 1, k0 + i) : I.push(k0, k0 + i, k0 + i + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); cores.push(g);
    // sprays of leaves over both faces, the top and the two ends
    const lay = (c: THREE.Vector3, n: THREE.Vector3, v: number) => sprays.push({ p: new THREE.Vector3(c.x, farGround(c.x, c.z) - 0.1 + v, c.z), n, s: big, k: (0.7 + 0.75 * Math.min(1, v / 1.6)) * (0.9 + rnd() * 0.25) });
    for (let j = 0; j + 1 < line.length; j++) {
      const a = line[j], b = line[j + 1], l = a.distanceTo(b), n = across[j], spot = () => new THREE.Vector3().lerpVectors(a, b, rnd());
      for (const e of [-1, 1]) for (let k = 0; k < l * tall * dense; k++) if (k + rnd() < l * tall * dense) { const c = spot(), v = 0.08 + rnd() * (tall - 0.12); lay(c.addScaledVector(n, e * half * 1.03), new THREE.Vector3(n.x * e, 0.15, n.z * e), v); }
      for (let k = 0; k < l * half * 2 * dense; k++) if (k + rnd() < l * half * 2 * dense) { const c = spot(); lay(c.addScaledVector(n, (rnd() * 2 - 1) * half * 0.9), new THREE.Vector3(0, 1, 0), tall + 0.01); }
      if (rnd() < 0.05 * l) { const c = spot(); perches.push(new THREE.Vector3(c.x, farGround(c.x, c.z) + tall + 0.06, c.z)); }
    }
    for (const [i, e] of [[0, -1], [line.length - 1, 1]]) { const d = new THREE.Vector3(-across[i].z * e, 0, across[i].x * e); for (let k = 0; k < half * 2 * tall * dense; k++) lay(line[i].clone().addScaledVector(across[i], (rnd() * 2 - 1) * half * 0.9).addScaledVector(d, 0.03), d, 0.1 + rnd() * (tall - 0.12)); }
    for (let j = 0; j + 1 < line.length; j += 2) { // rounded at its ends, so those stay back from the opening
      const last = Math.min(line.length - 1, j + 2), a = line[j].clone(), b = line[last].clone(), inset = new THREE.Vector3().subVectors(b, a).setLength(half * 0.9);
      if (j === 0) a.add(inset); if (last === line.length - 1) b.sub(inset); kit.segs.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, r: half + 0.02 });
    }
  };
  MAZE.rings.forEach((R, i) => { // from one gap to the next
    const gaps = MAZE_GAPS.filter((g) => g.ring === i).map((g) => [((g.a % 6.2832) + 6.2832) % 6.2832, g.half / R]).sort((a, b) => a[0] - b[0]);
    gaps.forEach(([a, w], k) => { const [b, v] = gaps[(k + 1) % gaps.length], from = a + w + 0.1 / R, to = (b <= a ? b + 6.2832 : b) - v - 0.1 / R, n = Math.ceil(((to - from) * R) / 0.55); hedge(Array.from({ length: n + 1 }, (_, j) => { const [x, z] = inMaze(from + ((to - from) * j) / n, R); return new THREE.Vector3(x, 0, z); }), MAZE.half); });
  });
  for (const w of MAZE_WALLS) hedge(Array.from({ length: 5 }, (_, j) => { const [x, z] = inMaze(w.a, MAZE.rings[w.from] + 0.3 + ((MAZE.rings[w.from + 1] - MAZE.rings[w.from] - 0.6) * j) / 4); return new THREE.Vector3(x, 0, z); }), MAZE.half * 0.8);
  const core = new THREE.Mesh(mergeGeometries(cores)!, leaves.core); core.castShadow = core.receiveShadow = true; core.name = "hedge"; core.userData.area = "hedge"; all.add(core); leaves.core.name = "hedge"; // only shades the ground in blender/bake.py
  const cards = leaves.lay(sprays, 152); all.add(cards);

  perches.push(...makeArch(all, kit, leaves));

  /* stone: the pool's kerb and the bowls */
  const y = farGround(MAZE.x, MAZE.z), kerb = new THREE.Mesh(new THREE.LatheGeometry([[1.22, -0.1], [1.22, 0.13], [1.25, 0.16], [1.5, 0.16], [1.55, 0.12], [1.58, -0.15]].map(([a, b]) => new THREE.Vector2(a, b)), 72), kit.mats.stone); kerb.position.set(MAZE.x, y, MAZE.z);
  const stone = new THREE.Group(); stone.userData.area = "garden"; stone.add(kerb); kit.circs.push({ x: MAZE.x, z: MAZE.z, r: 1.22 }); // up to the kerb, so that there is room to walk round it
  const skin = waterSkin(kit, mirror, { bed: 0.5 }), disc = (r: number, x: number, h: number, z: number, deep: number) => { const g = new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), n = g.attributes.position.count; g.setAttribute("depth", new THREE.Float32BufferAttribute(new Float32Array(n).fill(deep), 1)); g.setAttribute("run", new THREE.Float32BufferAttribute(new Float32Array(n), 1)); const m = new THREE.Mesh(g, skin); m.position.set(x, h, z); m.renderOrder = 1; all.add(m); };
  disc(1.235, MAZE.x, y + 0.085, MAZE.z, 0.55);
  const flowers: ReturnType<typeof makeFlower>[] = []; let figure: THREE.Object3D | null = null, spot = { x: 0, z: 0 };
  for (const f of MAZE_FINDS) {
    const p = findAt(f), g = farGround(p.x, p.z);
    if (f.kind === "flower") { const o = makeFlower(kit, f.tone); o.group.position.set(p.x, g, p.z); o.group.rotation.y = p.turn; all.add(o.group); flowers.push(o); kit.circs.push({ x: p.x, z: p.z, r: 0.5 }); }
    else if (f.kind === "bowl") {
      const b = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.1], [0.27, -0.1], [0.27, 0.06], [0.2, 0.1], [0.12, 0.2], [0.095, 0.42], [0.12, 0.58], [0.24, 0.68], [0.42, 0.78], [0.5, 0.9], [0.5, 0.93], [0.45, 0.93], [0.36, 0.83], [0, 0.78]].map(([a, c]) => new THREE.Vector2(a, c)), 48), kit.mats.stone); b.position.set(p.x, g, p.z); stone.add(b); disc(0.44, p.x, g + 0.9, p.z, 0.12); kit.circs.push({ x: p.x, z: p.z, r: 0.45 }); perches.push(new THREE.Vector3(p.x + 0.47, g + 0.935, p.z));
    } else {
      const m = new THREE.Mesh(shapes.get("wanderer")!, groundLit(kit.surface(new THREE.MeshStandardMaterial({ color: 0xb98f63, vertexColors: true, roughness: 0.95 }), "marble"), FAR_GROUND, 0.8)); m.position.set(p.x, g - 0.01, p.z); m.rotation.y = p.turn + Math.PI; figure = kit.shadowed(m); all.add(m); spot = p; kit.circs.push({ x: p.x, z: p.z, r: 0.42 });
    }
  }
  all.add(kit.shadowed(stone));
  let seen = false; const way = new THREE.Vector3();
  return {
    perches, eye: new THREE.Vector3(MAZE.x, y + 1.3, MAZE.z),
    /** For checks: which way the figure looks. */
    get figure() { return { x: spot.x, z: spot.z, turn: figure!.rotation.y }; },
    /** `ahead`: the way the visitor looks. */
    update(t: number, dt: number, cam: THREE.Vector3, ahead: THREE.Vector3) {
      const d = Math.hypot(cam.x - MAZE.x, cam.z - MAZE.z); all.visible = d < 190; if (!all.visible) return;
      cards.visible = d < (fancy ? 80 : 45);
      for (const f of flowers) f.update(t, dt, cam);
      way.set(spot.x - cam.x, 0, spot.z - cam.z); const l = way.length(), look = (way.x * ahead.x + way.z * ahead.z) / Math.max(1e-3, l * Math.hypot(ahead.x, ahead.z));
      if (look > 0.8 && l < 7.5) seen = true; else if (seen && look < 0.15 && l < 16) { const a = Math.atan2(-way.x, -way.z); if (Math.abs(turn(a - figure!.rotation.y)) > 0.1) { figure!.rotation.y = a; if (l < 9) kit.reshade(); } }
    },
  };
}

/* ---------- the arch ---------- */
function makeArch(to: THREE.Object3D, kit: Kit, leaves: ReturnType<typeof makeLeafage>) {
  const g = new THREE.Group(), rnd = kit.dice(161), V = THREE.Vector3, { wide, tall } = ARCH, y0 = farGround(ARCH.x, ARCH.z), limbs: THREE.BufferGeometry[] = [], boughs: THREE.Vector3[] = [], half = wide / 2;
  g.position.set(ARCH.x, y0, ARCH.z); g.rotation.y = ARCH.turn; to.add(g); g.updateMatrixWorld(true);
  const limb = (pts: THREE.Vector3[], r0: number, r1: number, round: number, twist = 0) => {
    const c = new THREE.CatmullRomCurve3(pts), long = c.getLength(), n = Math.max(6, Math.round(long * (kit.fancy ? 7 : 4))), q = new V(), t = new THREE.TubeGeometry(c, n, 1, round), p = t.attributes.position, uv = t.attributes.uv, col = new Float32Array(p.count * 3);
    for (let a = 0; a <= n; a++) { const f = a / n; c.getPointAt(f, q); const r = r0 + (r1 - r0) * f ** 0.8; for (let b = 0; b <= round; b++) { const k = a * (round + 1) + b, w = (b / round) * Math.PI * 2, s = r * (1 + 0.16 * Math.sin(3 * w + f * twist * 6 + pts[0].x) + 0.09 * Math.sin(5 * w - f * 9)) * (1 + 0.8 * Math.max(0, 0.14 - f) * (r0 > 0.2 ? 4 : 0)); p.setXYZ(k, q.x + (p.getX(k) - q.x) * s, q.y + (p.getY(k) - q.y) * s, q.z + (p.getZ(k) - q.z) * s); uv.setXY(k, b / round * Math.max(1, Math.round(r0 * 9)), (f * long) / 0.9); const l = 0.62 + 0.38 * Math.min(1, q.y / 0.8); col.set([l, l, l], k * 3); } }
    t.computeVertexNormals(); t.setAttribute("color", new THREE.BufferAttribute(col, 3)); limbs.push(t); boughs.push(...c.getSpacedPoints(Math.max(2, Math.round(long * 2.2))).slice(1)); return c;
  };
  // each climbs, leans in, and winds once round the other above the way
  for (const e of [-1, 1]) {
    const c = limb([new V(e * (half + 0.12), -0.25, 0.1 * e), new V(e * (half + 0.02), 0.7, 0.02), new V(e * (half + 0.13), 1.6, -0.1 * e), new V(e * (half - 0.08), 2.55, 0.05 * e), new V(e * half * 0.55, 3.45, 0.2 * e), new V(0, 3.95 + e * 0.09, 0.03 * e), new V(-e * half * 0.42, 4.1, -0.22 * e), new V(-e * half * 0.85, 4.45, -0.05 * e), new V(-e * (half + 0.35), 5.0, 0.25 * e)], 0.27, 0.07, kit.fancy ? 16 : 9, 1);
    for (const [f, d, u, w] of [[0.4, 0.8, 1.25, 0.7], [0.45, 0.7, 1.5, -0.8], [0.5, 0.6, 1.5, 0.3], [0.62, 0, 1.4, 0.9], [0.7, -0.5, 1.2, -0.9], [0.85, -0.7, 0.9, 0.5]]) { const s = c.getPointAt(f), tip = new V(s.x + e * d * 1.1, s.y + u, s.z + w * 1.2); limb([s, s.clone().lerp(tip, 0.45).add(new V(e * 0.15, 0.18, 0)), tip], 0.085, 0.022, 7); for (let k = 0; k < 2; k++) limb([s.clone().lerp(tip, 0.55), tip.clone().add(new V((rnd() - 0.5) * 1.3, 0.2 + rnd() * 0.5, (rnd() - 0.5) * 1.3))], 0.032, 0.01, 5); }
    for (let k = 0; k < 5; k++) { const a = k * 1.3 + e, s = new V(e * (half + 0.1), 0.18, 0.1 * e); limb([s, s.clone().add(new V(Math.sin(a) * 0.4, -0.12, Math.cos(a) * 0.4)), s.clone().add(new V(Math.sin(a) * 0.95, -0.36, Math.cos(a) * 0.95))], 0.13, 0.04, 7); }
    const p = new V(e * (half + 0.05), 0, 0).applyMatrix4(g.matrixWorld); kit.circs.push({ x: p.x, z: p.z, r: 0.34 });
  }
  const bark = groundLit(new THREE.MeshStandardMaterial({ map: kit.scan("scan-olive-bark_col", true), normalMap: kit.scan("scan-olive-bark_nrm"), vertexColors: true, roughness: 0.95, color: new THREE.Color(1.9, 1.75, 1.6) }), FAR_GROUND); for (const t of [bark.map!, bark.normalMap!]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const wood = new THREE.Mesh(mergeGeometries(limbs)!, bark); wood.castShadow = wood.receiveShadow = true; g.add(wood);
  // a crown over the boughs, open underneath
  const crown: Spray[] = [], mid = new V(0, 3.9, 0), high = boughs.filter((b) => b.y > 3.1), n = kit.fancy ? 2100 : 800;
  for (let i = 0; i < n; i++) { const b = high[Math.floor(rnd() * high.length)], p = new V(b.x + (rnd() - 0.5) * 0.95, b.y + (rnd() - 0.35) * 0.85, b.z + (rnd() - 0.5) * 1.0); if (Math.abs(p.x) < half + 0.3 && p.y < 3.0 + 0.15 * Math.abs(p.x)) continue; const o = p.clone().sub(mid).multiply(new V(0.6, 1, 0.8)); crown.push({ p, n: o.normalize().add(new V(0, 0.35, 0)), s: kit.fancy ? 0.4 : 0.58, k: 0.95 + 0.6 * Math.min(1, Math.max(0, (p.y - 3) / 2)) }); }
  const im = leaves.lay(crown, 162, 1.1); im.castShadow = true; g.add(im); void tall;
  return boughs.filter((b, i) => b.y > 2.2 && b.y < 4.4 && i % 6 === 0).slice(0, 7).map((b) => b.clone().add(new V(0, 0.07, 0)).applyMatrix4(g.matrixWorld));
}

/* ---------- flowers as tall as a door ---------- */
/** Petals from the heart outwards: colour near the heart, the body of the petal, and its edge; how many, how long and how wide. */
const TONES: { heart: number; mid: number; edge: number; core: number; n: [number, number]; long: number; wide: number; curl: number }[] = [
  { heart: 0x5c0f1c, mid: 0xe2421f, edge: 0xffa24a, core: 0xe9b02c, n: [9, 7], long: 0.92, wide: 0.42, curl: 0.35 },
  { heart: 0xfbe7a0, mid: 0xb06ad0, edge: 0xe9c4f2, core: 0xf2c53a, n: [7, 6], long: 0.96, wide: 0.52, curl: 0.2 },
  { heart: 0xe8e39a, mid: 0xfff3e2, edge: 0xffffff, core: 0xeaa11f, n: [13, 9], long: 0.9, wide: 0.27, curl: 0.15 },
  { heart: 0x0b1c4c, mid: 0x1f5fc4, edge: 0x67d3d8, core: 0xf6d25a, n: [8, 6], long: 0.94, wide: 0.46, curl: 0.42 },
];
function makeFlower(kit: Kit, tone: number) {
  const T = TONES[tone], group = new THREE.Group(), rnd = kit.dice(170 + tone), nu = kit.fancy ? 14 : 6, nv = kit.fancy ? 16 : 8, c = [T.heart, T.mid, T.edge].map((h) => new THREE.Color(h)), k = new THREE.Color();
  const P: number[] = [], C: number[] = [], U: number[] = [], I: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const v = j / nv, u = (i / nu) * 2 - 1, w = T.wide * Math.sin(Math.PI * Math.min(1, 0.09 + 0.8 * v ** 0.8)) ** 0.8, ruffle = 0.03 * Math.sin(u * 7 + v * 5) * v;
    P.push(u * w, v * T.long * (1 - 0.1 * u * u * v), 0.16 * u * u * (1 - 0.4 * v) + T.curl * (v * 0.55 - v * v * 0.95) + ruffle); k.copy(c[0]).lerp(c[1], Math.min(1, v * 3.2)).lerp(c[2], Math.max(0, Math.max(v, Math.abs(u) * 0.9) - 0.62) * 1.9); C.push(k.r, k.g, k.b); U.push(u, v);
    if (i < nu && j < nv) { const q = j * (nu + 1) + i; I.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
  }
  const petal = new THREE.BufferGeometry(); petal.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); petal.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); petal.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); petal.setIndex(I); petal.computeVertexNormals();
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55 }); Object.assign(skin, { defines: { STANDARD: "", USE_UV: "" } }); skin.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
    { // veins that fan out from the heart, and a softer, paler rib
      float fan = vUv.x * mix(4.0, 11.0, vUv.y), w = fwidth(fan), a = abs(fract(fan + 0.13 * sin(vUv.y * 17.0 + vUv.x * 5.0)) - 0.5) * 2.0, fine = 1.0 - smoothstep(0.35, 1.0, w); diffuseColor.rgb *= 1.0 - 0.34 * fine * smoothstep(0.66, 1.0, a) * (1.0 - 0.6 * vUv.y); diffuseColor.rgb *= 0.86 + 0.22 * smoothstep(0.0, 0.5, abs(vUv.x)) + 0.1 * (1.0 - smoothstep(0.0, 0.07, abs(vUv.x))) ; }`).replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * 0.34;"); }; skin.customProgramCacheKey = () => "petal"; // light comes through them
  const n = T.n[0] + T.n[1], im = new THREE.InstancedMesh(petal, groundLit(skin, FAR_GROUND, 0.8), n), head = new THREE.Group(); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; head.position.set(0, 1.42, 0.12); head.rotation.x = -0.12; head.add(im); group.add(head);
  const plain = groundLit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), FAR_GROUND, 0.8), paint = (g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => THREE.Color) => { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) f(p.getX(i), p.getY(i), p.getZ(i)).toArray(a, i * 3); q.setAttribute("color", new THREE.BufferAttribute(a, 3)); q.deleteAttribute("uv"); q.computeVertexNormals(); return q; };
  // the heart: a cushion packed with small heads in the spirals that seeds make
  const gold = new THREE.Color(T.core), dark = gold.clone().multiplyScalar(0.3), heart: THREE.BufferGeometry[] = [paint(new THREE.SphereGeometry(0.2, 20, 12).scale(1, 1, 0.55), () => dark)], many = kit.fancy ? 150 : 70;
  for (let i = 0; i < many; i++) { const a = i * 2.39996, d = 0.195 * Math.sqrt((i + 0.5) / many), z = 0.11 * Math.sqrt(Math.max(0, 1 - (d / 0.2) ** 2)), l = 0.65 + 0.5 * (d / 0.2); heart.push(paint(new THREE.IcosahedronGeometry(kit.fancy ? 0.0115 : 0.017, 0).translate(Math.sin(a) * d, Math.cos(a) * d, z + 0.006), () => k.copy(gold).multiplyScalar(l).clone())); }
  head.add(new THREE.Mesh(mergeGeometries(heart)!, plain));
  // stalk and broad leaves
  const green = new THREE.Color(0x3f6b2a), pale = new THREE.Color(0x7fa24a), parts = [paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.1, -0.1), new THREE.Vector3(0.03, 0.5, -0.13), new THREE.Vector3(-0.02, 1.05, -0.12), new THREE.Vector3(0, 1.38, 0.02), new THREE.Vector3(0, 1.42, 0.09)]), 20, 0.042, 9), () => green)];
  for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(1, 1, 4, 8), p = g.attributes.position, a = i * 1.7 + rnd(), long = 0.75 + rnd() * 0.35, up = 0.25 + i * 0.14; for (let q = 0; q < p.count; q++) { const v = p.getY(q) + 0.5, u = p.getX(q) * 2, w = 0.17 * Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.94)) ** 0.7, r = v * long, h = up + 0.42 * v - 0.55 * v * v + 0.05 * Math.abs(u); p.setXYZ(q, Math.sin(a) * r + Math.cos(a) * u * w, h, Math.cos(a) * r - Math.sin(a) * u * w - 0.12); } parts.push(paint(g, (x, _y, z) => k.copy(green).lerp(pale, 0.5 + 0.5 * Math.sin(x * 40 + z * 31) * 0.4).clone())); }
  const body = new THREE.Mesh(mergeGeometries(parts)!, plain); group.add(kit.shadowed(body));
  let open = 0.25, set = -1; const m = new THREE.Object3D(), at = new THREE.Vector3();
  const pose = (t: number) => { for (let i = 0; i < n; i++) { const inner = i >= T.n[0], ring = inner ? T.n[1] : T.n[0], a = ((inner ? i - T.n[0] + 0.5 : i) / ring) * 6.2832 + (inner ? 0.2 : 0), shut = (1 - open) * (inner ? 1.3 : 1.2) + (inner ? 0.3 : 0.06) + 0.02 * Math.sin(t * 0.7 + i); m.position.set(Math.sin(a) * 0.15, Math.cos(a) * 0.15, inner ? 0.02 : -0.03); m.rotation.set(0, 0, -a); m.rotateX(shut); m.scale.setScalar((inner ? 0.74 : 1) * (0.94 + 0.12 * ((i * 7) % 5) / 5)); m.updateMatrix(); im.setMatrixAt(i, m.matrix); } im.instanceMatrix.needsUpdate = true; };
  pose(0);
  return { group, update(t: number, dt: number, cam: THREE.Vector3) { const d = group.getWorldPosition(at).distanceTo(cam), want = d < 6.5 ? 1 : 0.25; if (d > 26) return; open += (want - open) * Math.min(1, dt * 0.9); if (Math.abs(open - set) > 0.004 || (d < 7 && Math.floor(t * 12) !== Math.floor((t - dt) * 12))) { pose(t); if (Math.abs(open - set) > 0.05) { set = open; if (kit.fancy) kit.reshade(); } } head.rotation.z = 0.03 * Math.sin(t * 0.6 + tone); } };
}
