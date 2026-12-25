/*
 * The second land: a hill with a house on it, meadows, crags and a library, across the clouds to the north.
 * It is built after the first island is up and running, a piece at a time, so nobody waits for it at the door.
 */
import * as THREE from "three";
import { bakeLater, FAR_GROUND, groundLit, HOME_GROUND, loadLight } from "./baked";
import { BRIDGES, bridgeEdge, DECK, deckY, LINKS, onBridge, type Bridge, type P2 } from "./bridges";
import { makeChains } from "./chains";
import { makeFarGround } from "./far-ground";
import { CLEARINGS, COUNTRIES, country, type Country, curve, farEdge, farFloor, farGround, FORECOURT, GLADE, HOUSE, JETTY, jettyAt, land, LIBRARY, MID, octagon, offDirt, offPath, offStone, onJetty, PATHS, POND, shore, sunk } from "./far-map";
import { makeHouse } from "./house";
import type { Kit } from "./kit";
import { makeLibrary } from "./library";
import { makeJetty, makePond } from "./pond";
import { makeRopeBridge } from "./rope-bridge";
import { tower } from "./land";
import { nextFrame } from "./scanned";
import { makeWild } from "./wild";

const S = THREE.MathUtils.smoothstep;
/** Rock towers: x, z, height, radius. They stand near the rim, and lead the eye from place to place. */
const CRAGS = [[-74, -250, 20, 7], [56, -219, 24, 6.5], [112, -205, 22, 7], [-152, -146, 22, 7], [-206, -60, 18, 6], [-122, -164, 16, 5.5], [-30, -243, 15, 5], [-96, -116, 13, 4.5], [118, -160, 14, 5], [-190, -84, 13, 5]];

export async function makeFar(kit: Kit, { baked }: { baked: boolean }) {
  const { scene, fancy, mats, circs } = kit, all = new THREE.Group(), local = new THREE.Group();
  local.position.set(MID.x, 0, MID.z); scene.add(all, local);
  const here = (x: number, z: number) => farGround(x + MID.x, z + MID.z), turf = (x: number, z: number) => here(x, z) - sunk(x + MID.x, z + MID.z);
  await nextFrame();

  /* the land itself */
  local.add(await makeFarGround(land.landTop(turf, fancy ? 1 : 1.35), kit)); await nextFrame();
  const under = land.landUnder(here, fancy ? 0.9 : 0.6);
  { const c = new THREE.Mesh(under.cliffs, mats.rock); c.castShadow = c.receiveShadow = true; local.add(c, new THREE.Mesh(under.root, mats.rock)); }
  await nextFrame();
  for (const [i, [cx, cz, h, r]] of CRAGS.entries()) {
    let x = cx, z = cz; // set back from the rim as far as its foot needs
    for (let k = 0; k < 40 && farEdge(x, z) < r * 0.85; k++) { const [a, b] = land.inland(x - MID.x, z - MID.z); x += a * 0.8; z += b * 0.8; }
    if (offPath(x, z) < r) { console.warn("Ouranos: no room for a crag at", cx, cz); continue; }
    const m = new THREE.Mesh(tower(h, r, 300 + i, fancy ? 0.8 : 0.55), mats.rock);
    m.position.set(x, farGround(x, z) - 1.2, z); m.castShadow = m.receiveShadow = true;
    all.add(m); circs.push({ x, z, r: r * 0.95 });
    await nextFrame();
  }

  /* what people built */
  for (const b of BRIDGES) if (!b.rope) { all.add(makeBridge(b, kit)); await nextFrame(); }
  const hung = makeRopeBridge(BRIDGES.find((b) => b.rope)!, { a: kit.homeGround, b: farGround }, kit); all.add(hung.group); await nextFrame();
  all.add(makeChains(kit)); await nextFrame();
  makeBenches(all, kit);
  makeHouse(all, kit); await nextFrame();
  const library = await makeLibrary(all, kit);
  await nextFrame();
  const stones = pave(kit); all.add(...stones.map((s) => s.m)); await nextFrame();

  /* what grows */
  const solid = (x: number, z: number, pad: number) => circs.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + pad);
  const rnd = kit.dice(41), spot = () => [MID.x + (rnd() * 2 - 1) * land.reach, MID.z + (rnd() * 2 - 1) * land.reach] as const;
  plant(kit, spot, rnd, solid);
  await stoneField(kit, spot, rnd, solid);
  const pond = makePond(kit), stage = makeJetty(kit); all.add(pond.mesh, stage.group); await nextFrame();
  const wild = await makeWild(all, kit, solid);
  kit.flowers(fancy ? 2600 : 1200, {
    on: FAR_GROUND, rnd: kit.dice(43), spot, height: farGround,
    drift: (x, z) => farEdge(x, z) > 3 && offPath(x, z) > 0.8 && !solid(x, z, 0) && gold(x, z) < 0.2 && shore(x, z) > 3 && COUNTRIES.every((k) => k === "blossom" || country(k, x, z) < 0.3), // the rest has flowers of its own
    one: (x, z) => farEdge(x, z) > 0.6 && offPath(x, z) > 0.1 && bridgeEdge(x, z) < -0.5 && shore(x, z) > 0.8 && !solid(x, z, 0),
  });
  await nextFrame();
  const hue = new THREE.Color();
  const grass = await kit.grass({
    on: FAR_GROUND, rnd: kit.dice(42), reach: land.reach, edge: farEdge, height: farGround, gone: fancy ? 130 : 85,
    bare: (x, z) => offStone(x, z) < 0.05 || offDirt(x, z) < 0.12 + 0.55 * (chance(x, z) - 0.62) || shore(x, z) < 0.25 || onJetty(x, z, 0.1) || bridgeEdge(x, z) > -0.5 || chance(z + 3.1, x) > turfAt(x, z).thick || circs.some((c) => c.r > 2 && Math.hypot(c.x - x, c.z - z) < c.r * 0.9),
    tall: (x, z) => (1 + 0.75 * gold(x, z)) * turfAt(x, z).tall * (0.45 + 0.55 * S(offDirt(x, z), -0.2, 0.9)), // trodden short beside the paths
    tint: (x, z, c) => { const g = gold(x, z), k = turfAt(x, z); c.lerp(hue.setRGB(...k.hue), k.dye); if (g > 0) c.lerp(hue.setRGB(2.5, 1.45, 0.75), g * 0.9); },
  });

  const light = async () => {
    if (!baked) return;
    const on = (area: string, parent: THREE.Object3D = all, room?: string, eye?: string) => bakeLater(scene, parent, area, !fancy, room, eye);
    await Promise.all([
      loadLight(FAR_GROUND.name + (kit.fancy ? "" : "-s")).then((t) => { FAR_GROUND.light.value = t; }), on("bridges"), on("house"), on("library"), on("study", library.room, "true", library.eye),
    ]).catch((e) => console.warn("Ouranos: baked light missing", e));
  };
  await light();
  library.frost(); pond.mirror();

  return {
    edge: (x: number, z: number) => Math.max(farEdge(x, z), bridgeEdge(x, z)),
    floor: farFloor,
    /** Paved, for the sound of steps. */
    paved: (x: number, z: number) => offStone(x, z) < 0 || (bridgeEdge(x, z) > 0 && !hung.over(x, z)),
    /** On planks. */
    planks: (x: number, z: number) => hung.over(x, z) || onJetty(x, z),
    /** How far the swinging bridge carries whoever stands on it, and how it leans. */
    sway: hung.sway,
    homes: wild.homes, glade: GLADE, blossoming: (x: number, z: number) => country("blossom", x, z),
    indoors: library.indoors,
    walks: walks(),
    readables: library.readables,
    update(t: number, cam: THREE.Vector3) {
      grass(cam);
      for (const s of stones) s.m.visible = Math.hypot(cam.x - s.x, cam.z - s.z) < s.r + 120;
      library.update(t, cam); wild.update(cam); stage.update(t); hung.update(t, cam, kit.calm());
    },
  };
}
export type Far = Awaited<ReturnType<typeof makeFar>>;

/** The corn-gold slope either side of the stairs, from Ari's painting "Ouranous". */
const front = (x: number, z: number) => Math.cos(Math.atan2(x - HOUSE.x, z - HOUSE.z) - HOUSE.turn); // 1 straight before the house, down the stairs
const gold = (x: number, z: number) => S(front(x, z), 0.55, 0.86) * (1 - S(Math.hypot(x - HOUSE.x, z - HOUSE.z), 44, 56)) * S(Math.hypot(x - HOUSE.x, z - HOUSE.z), 23, 27);

/** What the grass is like in each kind of country: how thick, how tall, and its colour over the usual green, with how much of that. */
const TURF: Record<Country, { thick: number; tall: number; hue: [number, number, number]; dye: number }> = {
  wood: { thick: 0.22, tall: 0.75, hue: [0.62, 0.7, 0.5], dye: 0.8 }, wet: { thick: 1, tall: 1.65, hue: [0.72, 1.12, 0.62], dye: 0.8 }, scrub: { thick: 0.42, tall: 0.6, hue: [2.0, 1.5, 1.35], dye: 0.75 },
  heath: { thick: 1, tall: 0.5, hue: [1.12, 1.12, 0.95], dye: 0.7 }, blossom: { thick: 1, tall: 0.85, hue: [0.78, 1.02, 0.95], dye: 0.7 }, grove: { thick: 0.9, tall: 1.15, hue: [1.65, 1.25, 0.7], dye: 0.6 },
};
const turfAt = (() => {
  const now = { x: NaN, z: NaN, thick: 1, tall: 1, dye: 0, hue: [1, 1, 1] as [number, number, number] };
  return (x: number, z: number) => {
    if (x === now.x && z === now.z) return now;
    Object.assign(now, { x, z, thick: 1, tall: 1, dye: 0 }); let most = 0;
    for (const k of COUNTRIES) { const w = country(k, x, z), t = TURF[k]; if (w <= 0) continue; now.thick += (t.thick - now.thick) * w; now.tall += (t.tall - now.tall) * w; if (w > most) { most = w; now.hue = t.hue; now.dye = t.dye * w; } }
    return now;
  };
})();
/** A steady chance number for a place, from 0 to 1. */
const chance = (x: number, z: number) => { const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return v - Math.floor(v); };

/* ---------- bridges ---------- */
/**
 * One slender arch of stone from cliff to cliff, its flanks opened by a row of smaller arches.
 * Drawn along x with the deck's own rise, then turned into place.
 */
function makeBridge(b: Bridge, kit: Kit) {
  const { mats } = kit, g = new THREE.Group(); g.userData.area = "bridges";
  g.position.set(b.a[0], 0, b.a[1]); g.rotation.y = Math.atan2(-b.dz, b.dx);
  const L = b.len, W = DECK + 0.32, IN = Math.min(8, L * 0.1), depth = 5 + L * 0.11; // how far the arch's feet stand below the deck
  const top = (s: number) => deckY(b, s) - 0.42, far = (s: number) => Math.abs((2 * (s - IN)) / (L - 2 * IN) - 1), low = (s: number) => deckY(b, L / 2) - 1.5 - depth * Math.pow(far(s), 2.3), n = Math.round(L / 0.9);
  // the arch with its flank
  const side = new THREE.Shape(); side.moveTo(-3, b.ya - 1.4);
  for (let i = 0; i <= n; i++) { const s = (i / n) * L; side.lineTo(s, top(s) - (s < IN || s > L - IN ? 0.25 : 0)); }
  side.lineTo(L + 3, b.yb - 1.4); side.lineTo(L + 3, low(L) - 2); side.lineTo(L, low(L) - 2);
  for (let i = n; i >= 0; i--) { const s = (i / n) * L; side.lineTo(s, low(s)); }
  side.lineTo(0, low(0) - 2); side.lineTo(-3, low(0) - 2); side.closePath();
  const GAP = 3.3, half = Math.floor(L / 2 / GAP);
  for (let k = -half; k <= half; k++) {
    const c = L / 2 + k * GAP, w = 1.15, crown = Math.min(top(c - w), top(c + w)) - 0.75, foot = (s: number) => low(s) + 1.05;
    if (c < IN + 1 || c > L - IN - 1 || crown - w < Math.max(foot(c - w), foot(c + w)) + 0.15) continue;
    const hole = new THREE.Path(); hole.moveTo(c - w, foot(c - w)); hole.lineTo(c - w, crown - w); hole.absarc(c, crown - w, w, Math.PI, 0, true); hole.lineTo(c + w, foot(c + w));
    for (let i = 5; i >= 0; i--) hole.lineTo(c - w + (2 * w * i) / 6, foot(c - w + (2 * w * i) / 6));
    side.holes.push(hole);
  }
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(side, { depth: 2 * W - 0.5, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, 0.25 - W), mats.wall);
  g.add(body);
  /** A moulding run along the deck: its outline as [across, up] pairs, anticlockwise seen from the far end. */
  const run = (line: [number, number][], s0: number, s1: number, mat: THREE.Material) => {
    const m = Math.max(2, Math.round((s1 - s0) / 0.9)), P: number[] = [], I: number[] = [], k = line.length;
    for (let i = 0; i <= m; i++) { const s = s0 + ((s1 - s0) * i) / m; for (let j = 0; j < k; j++) P.push(s, deckY(b, s) + line[j][1], line[j][0]); }
    const G: number[] = [];
    const quad = (a: number, c: number, d: number, e: number) => { for (const q of [a, c, d, a, d, e]) G.push(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]); };
    for (let i = 0; i < m; i++) for (let j = 0; j < k; j++) { const a = i * k + j, c = i * k + ((j + 1) % k); quad(a, a + k, c + k, c); }
    for (let j = 1; j < k - 1; j++) I.push(0, j, j + 1);
    for (let j = 0; j < I.length; j += 3) for (const base of [0, m * k]) for (const q of base ? [I[j], I[j + 2], I[j + 1]] : [I[j], I[j + 1], I[j + 2]]) G.push(P[(q + base) * 3], P[(q + base) * 3 + 1], P[(q + base) * 3 + 2]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(G, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((G.length / 3) * 2), 2)); geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, mat));
  };
  const box = (z0: number, z1: number, y0: number, y1: number): [number, number][] => [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];
  run(box(-W, W, -0.44, -0.05), 0, L, mats.stone);
  for (const e of [-1, 1]) {
    const flip = (l: [number, number][]) => (e > 0 ? l : l.map(([z, y]) => [-z, y] as [number, number]).reverse());
    run(flip([[W - 0.06, -0.46], [W + 0.12, -0.34], [W + 0.16, -0.2], [W + 0.16, -0.06], [W - 0.06, -0.06]]), 0.5, L - 0.5, mats.marble); // string course
    run(flip(box(W - 0.29, W + 0.02, -0.1, 0.8)), 0.5, L - 0.5, mats.wall); // parapet
    run(flip([[W - 0.37, 0.79], [W + 0.1, 0.79], [W + 0.1, 0.89], [W - 0.05, 0.96], [W - 0.22, 0.96], [W - 0.37, 0.89]]), 0.5, L - 0.5, mats.marble); // coping
    const posts = Math.max(2, Math.round((L - 1) / 7.2));
    for (let i = 0; i <= posts; i++) {
      const end = i === 0 || i === posts, s = 0.5 + ((L - 1) * i) / posts, h = end ? 1.75 : 1.12, w = end ? 0.72 : 0.5, y = deckY(b, s) - 0.45, z = e * (W - 0.13);
      const post = new THREE.Mesh(new THREE.BoxGeometry(w, h + 0.45, w), mats.wall); post.position.set(s, y + (h + 0.45) / 2, z);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.13, w + 0.16), mats.marble); cap.position.set(s, y + h + 0.45 + 0.065, z);
      g.add(post, cap);
      if (!end) continue;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.27, 28, 18), mats.marble); ball.position.set(s, y + h + 0.45 + 0.36, z); ball.userData.strip = 12; g.add(ball);
      const x = b.a[0] + b.dx * s - b.dz * z, zz = b.a[1] + b.dz * s + b.dx * z;
      kit.circs.push({ x, z: zz, r: 0.42 });
    }
  }
  // where the parapets stand over land, they are walls from the outside too
  for (const e of [-1, 1]) for (const [s0, s1] of [[0.5, 9], [L - 9, L - 0.5]]) {
    const at = (s: number) => [b.a[0] + b.dx * s - b.dz * e * (W - 0.1), b.a[1] + b.dz * s + b.dx * e * (W - 0.1)], [ax, az] = at(s0), [bx, bz] = at(s1);
    kit.segs.push({ ax, az, bx, bz, r: 0.2 });
  }
  return kit.shadowed(g);
}

/** A bench on each clearing, set to face the best of the view. */
function makeBenches(to: THREE.Object3D, kit: Kit) {
  const face: P2[] = [[-60, -60], [-60, -90], [0, -80], [41, -194]]; // towards the first island, or over the pond
  CLEARINGS.forEach((c, i) => {
    const turn = Math.atan2(face[i][0] - c.x, face[i][1] - c.z), g = new THREE.Group(), bx = c.x - Math.sin(turn) * 2.6, bz = c.z - Math.cos(turn) * 2.6;
    g.position.set(bx, farGround(bx, bz), bz); g.rotation.y = turn; g.userData.area = "bridges";
    g.add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.62), kit.mats.marble).translateY(0.48));
    for (const e of [-0.85, 0.85]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.5), kit.mats.stone).translateY(0.21).translateX(e));
    to.add(kit.shadowed(g));
    const s = Math.cos(turn), n = Math.sin(turn); kit.segs.push({ ax: bx - s * 1.1, az: bz + n * 1.1, bx: bx + s * 1.1, bz: bz - n * 1.1, r: 0.4 });
  });
}

/* ---------- paths ---------- */
/** Flagstones along every walk, real steps on the stairs, and a floor on the bridges. In lengths, so that far ones can be left out. */
function pave(kit: Kit) {
  const out: { m: THREE.Mesh; x: number; z: number; r: number }[] = [], rnd = kit.dice(44);
  const built = (x: number, z: number) => Math.hypot(x - HOUSE.x, z - HOUSE.z) < HOUSE.r + 0.2 || octagon(x - LIBRARY.x, z - LIBRARY.z) < LIBRARY.out + 1 || (Math.abs(x - LIBRARY.x) < 2.4 && z > LIBRARY.z && z < LIBRARY.z + LIBRARY.out + 3);
  const done = (k: ReturnType<Kit["mason"]>, x: number, z: number, r: number) => { for (const m of kit.paving(k.ms, k.cs, k.cut, FAR_GROUND)) { if ((m as THREE.InstancedMesh).count !== 0) out.push({ m, x, z, r }); } };
  const crossed: P2[][] = [];
  for (const p of PATHS) {
    if (p.dirt) continue;
    const k = kit.mason(farGround, rnd, built), n = Math.round((2 * p.half) / k.SW), w = (2 * p.half) / n;
    let row = 0, last = NaN;
    const skip = (x: number, z: number) => built(x, z) || [...CLEARINGS, FORECOURT].some((c) => Math.hypot(x - c.x, z - c.z) < c.r - 0.1) || crossed.some((c) => c.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 1.1));
    for (let d = k.SD / 2; d < (p.pts.length - 2) / 4; d += k.SD) {
      const i = Math.floor(d * 4), t = d * 4 - i, [ox, oz] = p.pts[i], [ax, az] = p.pts[i + 1], x = ox + (ax - ox) * t, z = oz + (az - oz) * t, b = p.pts[Math.max(0, i - 2)], e = p.pts[Math.min(p.pts.length - 1, i + 3)];
      const h = Math.atan2(e[0] - b[0], e[1] - b[1]), bend = Number.isNaN(last) ? 0 : Math.atan2(Math.sin(h - last), Math.cos(h - last)) / k.SD; last = h;
      const cells = row++ % 2 ? [w / 2, ...Array(n - 1).fill(w), w / 2] : Array(n).fill(w);
      let o = -p.half;
      for (const c of cells) { const m = o + c / 2, sx = x + Math.cos(h) * m, sz = z - Math.sin(h) * m; o += c; if (!skip(sx, sz)) { if (p.stairs) tread(k, sx, sz, x, z, h, c, rnd); else k.lay(sx, sz, h, c, k.SD * (1 + bend * -m), 0.006); } } // courses fan out around a bend
    }
    crossed.push(p.pts.filter((_, i) => i % 3 === 0));
    const mid = p.pts[p.pts.length >> 1]; done(k, mid[0], mid[1], Math.max(...p.pts.map((q) => Math.hypot(q[0] - mid[0], q[1] - mid[1]))));
  }
  { const k = kit.mason(farGround, rnd, () => false); for (const c of [...CLEARINGS, FORECOURT]) k.round(c.x, c.z, 0, c.r); done(k, -50, -130, 160); }
  { // on the first island, up to the bridges
    const k = kit.mason(kit.homeGround, rnd, () => false);
    for (const l of LINKS) { const p = curve(l); let row = 0; for (let d = k.SD / 2; d < p.length / 4 - 0.3; d += k.SD) { const i = Math.min(p.length - 2, Math.floor(d * 4)), [x, z] = p[i], h = Math.atan2(p[i + 1][0] - x, p[i + 1][1] - z), w = 0.9; let o = -1.35; for (const c of row++ % 2 ? [w / 2, w, w, w / 2] : [w, w, w]) { const m = o + c / 2; o += c; k.lay(x + Math.cos(h) * m, z - Math.sin(h) * m, h, c, k.SD, 0.012); } } }
    for (const m of kit.paving(k.ms, k.cs, k.cut, HOME_GROUND)) if ((m as THREE.InstancedMesh).count !== 0) out.push({ m, x: -10, z: -40, r: 130 });
  }
  for (const b of BRIDGES) {
    if (b.rope) continue;
    const k = kit.mason((x, z) => deckY(b, onBridge(b, x, z)[0]) - 0.03, rnd, () => false), n = 4, w = (2 * DECK) / n, h = Math.atan2(b.dx, b.dz);
    let row = 0;
    for (let s = 0.3; s < b.len - 0.2; s += k.SD) {
      let o = -DECK;
      for (const c of row++ % 2 ? [w / 2, w, w, w, w / 2] : [w, w, w, w]) { const m = o + c / 2; o += c; k.lay(b.a[0] + b.dx * s - b.dz * m, b.a[1] + b.dz * s + b.dx * m, h, c, k.SD); }
    }
    done(k, (b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2, b.len / 2);
  }
  return out;
}
/** One stone of a stair: level, thick enough to show its riser, at the height of the slope beneath its middle line. */
function tread(k: ReturnType<Kit["mason"]>, x: number, z: number, cx: number, cz: number, turn: number, w: number, rnd: () => number) {
  const l = 0.74 + rnd() * 0.18, y = farGround(cx, cz);
  k.ms.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.28, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn + (rnd() - 0.5) * 0.02), new THREE.Vector3(w - 0.02 - rnd() * 0.02, 12, k.SD + 0.02)));
  k.cs.push(new THREE.Color().setRGB(l, l * (0.79 + rnd() * 0.05), l * (0.5 + rnd() * 0.08)));
}

/* ---------- plants and stones ---------- */
/** From the landing stage across the water to the library: kept open. */
const jettyView = (x: number, z: number) => { const [s, o] = jettyAt(x, z); return s > 0 && s < 26 && Math.abs(o) < 3 + s * 0.22; };
function plant(kit: Kit, spot: () => readonly [number, number], rnd: () => number, solid: (x: number, z: number, pad: number) => boolean) {
  const olive: THREE.Matrix4[] = [], fig: THREE.Matrix4[] = [], pine: THREE.Matrix4[] = [], laurel: THREE.Matrix4[] = [], violet: THREE.Matrix4[] = [], spots: P2[] = [];
  const foot = (x: number, z: number, r: number) => Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => farGround(x + Math.sin(k * 0.785) * r, z + Math.cos(k * 0.785) * r)));
  const put = (list: THREE.Matrix4[], x: number, z: number, s: number, y = foot(x, z, 0.32 * s) - 0.06) => {
    list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28), new THREE.Vector3(s, s * (0.95 + rnd() * 0.15), s)));
  };
  /** Slopes and level places that should stay open, so that the house and the library show from afar. */
  const open = (x: number, z: number) => {
    const d = Math.hypot(x - HOUSE.x, z - HOUSE.z), a = Math.cos(Math.atan2(x - HOUSE.x, z - HOUSE.z) - HOUSE.turn);
    return d < 27 || (a > 0.6 && d < 62) || octagon(x - LIBRARY.x, z - LIBRARY.z) < 15 || (Math.abs(x - LIBRARY.x) < 9 && z > LIBRARY.z && z < LIBRARY.z + 34) || CLEARINGS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 3.5) || bridgeEdge(x, z) > -5;
  };
  /** Trees of one kind of country, `apart` metres from each other. */
  const stand = (where: Country, n: number, apart: number, one: (x: number, z: number, k: number) => void) => {
    let k = 0;
    for (let i = 0; i < 16000 && k < n; i++) {
      const [x, z] = spot();
      if (country(where, x, z) < 0.35 + rnd() * 0.4 || farEdge(x, z) < 4 || offPath(x, z) < 1.7 || shore(x, z) < 2.5 || (where !== "wood" && open(x, z)) || Math.hypot(x - HOUSE.x, z - HOUSE.z) < 28 || Math.hypot(x - GLADE.x, z - GLADE.z) < 5.5 || jettyView(x, z) || solid(x, z, 1.5) || spots.some(([a, b]) => Math.hypot(a - x, b - z) < apart)) continue;
      spots.push([x, z]); one(x, z, k++);
    }
  };
  stand("wood", 44, 5.2, (x, z) => put(pine, x, z, 0.85 + rnd() * 0.6));
  stand("blossom", 21, 7, (x, z) => put(violet, x, z, 0.46 + rnd() * 0.2));
  stand("grove", 25, 6.8, (x, z) => put(olive, x, z, 1.9 + rnd() * 1.0));
  stand("scrub", 5, 14, (x, z) => put(olive, x, z, 1.15 + rnd() * 0.4)); // a few, stunted by the wind
  stand("wet", 4, 8, (x, z) => put(fig, x, z, 2.2 + rnd() * 0.6));
  for (let i = 0, k = 0; i < 20000 && k < 34; i++) {
    const [x, z] = spot();
    if (farEdge(x, z) < 4.5 || offPath(x, z) < 1.9 || open(x, z) || solid(x, z, 2) || shore(x, z) < 4 || jettyView(x, z) || COUNTRIES.some((c) => country(c, x, z) > 0.15) || spots.some(([a, b]) => Math.hypot(a - x, b - z) < 6.5)) continue;
    // elsewhere they gather in groves, with meadow between them
    if (Math.sin(x * 0.055 + 1.3) * Math.cos(z * 0.06 + x * 0.02) < -0.25 + rnd() * 0.3) continue;
    spots.push([x, z]); k++;
    if (k % 6 === 1) put(pine, x, z, 0.95 + rnd() * 0.4); else put(k % 2 ? olive : fig, x, z, 1.6 + rnd() * 1.1);
  }
  // a pair of old pines beside the house, and one by the library, to give them their scale
  const by = (cx: number, cz: number, a: number, d: number, s: number) => { const x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d; if (farEdge(x, z) > 3) { put(pine, x, z, s); spots.push([x, z]); } };
  by(HOUSE.x, HOUSE.z, HOUSE.turn + 2.25, 31, 1.5); by(HOUSE.x, HOUSE.z, HOUSE.turn - 2.4, 31, 1.35); by(LIBRARY.x, LIBRARY.z, 2.2, 17.5, 1.3); by(LIBRARY.x, LIBRARY.z, -1.25, 18, 1.15);
  for (const [x, z] of spots) kit.circs.push({ x, z, r: 0.7 });
  // the row of little round bushes along the house's terrace, as Ari painted it
  for (let i = -9; i <= 9; i++) {
    if (Math.abs(i) < 2) continue;
    const a = HOUSE.turn + i * 0.105, x = HOUSE.x + Math.sin(a) * (HOUSE.r + 1.7), z = HOUSE.z + Math.cos(a) * (HOUSE.r + 1.7);
    if (offPath(x, z) < 0.3 && Math.hypot(x - HOUSE.x, z - HOUSE.z) < HOUSE.r + 0.6) continue;
    put(laurel, x, z, 0.62 + rnd() * 0.12); kit.circs.push({ x, z, r: 0.5 });
  }
  // and a few by the library's door
  for (const e of [-1, 1]) for (const d of [3.4, 5.2]) { const x = LIBRARY.x + e * d, z = LIBRARY.z + LIBRARY.out + 1.6; put(laurel, x, z, 0.75 + rnd() * 0.15); kit.circs.push({ x, z, r: 0.6 }); }
  for (const [k, v] of Object.entries({ olive, fig, pine, laurel, violet })) (kit.planted[k] ??= []).push(...v);
  kit.grow({ olive, fig, pine, laurel }); void kit.blossom(violet);
}
async function stoneField(kit: Kit, spot: () => readonly [number, number], rnd: () => number, solid: (x: number, z: number, pad: number) => boolean) {
  const ms: THREE.Matrix4[] = [], cs: THREE.Color[] = [];
  for (let i = 0; i < 9000 && ms.length < 190; i++) {
    const [x, z] = spot(), dry = country("scrub", x, z), big = rnd() < 0.2, s = big ? 0.9 + rnd() * 1.2 : 0.2 + rnd() * 0.5;
    if (farEdge(x, z) < 2.5 || offPath(x, z) < 0.4 + s || solid(x, z, 1) || bridgeEdge(x, z) > -3 || gold(x, z) > 0.1 || shore(x, z) < 0.6 || jettyView(x, z) || rnd() > 0.32 + 0.68 * dry || Math.hypot(x - GLADE.x, z - GLADE.z) < 4) continue;
    ms.push(new THREE.Matrix4().compose(new THREE.Vector3(x, farGround(x, z) - s * 0.12, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.3, rnd() * 6.28, (rnd() - 0.5) * 0.3)), new THREE.Vector3(s, s, s)));
    cs.push(new THREE.Color(1.35, 1.35, 1.35).lerp(new THREE.Color(2.1, 2.05, 2.0), dry).multiplyScalar(0.9 + rnd() * 0.35));
    if (big) kit.circs.push({ x, z, r: s * 1.1 });
  }
  (kit.planted.rock ??= []).push(...ms);
  await kit.boulders(ms, cs);
}

/** Bends, branches and doorways for finding the way on foot. */
function walks(): P2[] {
  const out: P2[] = [];
  for (const p of PATHS) for (let i = 0; i < p.pts.length; i += 12) out.push(p.pts[i]);
  for (const b of BRIDGES) { const n = Math.ceil(b.len / 6); for (let i = 0; i <= n; i++) { const s = 0.8 + ((b.len - 1.6) * i) / n; out.push([b.a[0] + b.dx * s, b.a[1] + b.dz * s]); } }
  for (const c of CLEARINGS) for (let i = 0; i < 6; i++) out.push([c.x + Math.sin(i * 1.047) * 3.6, c.z + Math.cos(i * 1.047) * 3.6]);
  for (let i = 0; i < 24; i++) out.push([HOUSE.x + Math.sin(i * 0.2618) * (HOUSE.r + 0.9), HOUSE.z + Math.cos(i * 0.2618) * (HOUSE.r + 0.9)], [HOUSE.x + Math.sin(i * 0.2618) * 19, HOUSE.z + Math.cos(i * 0.2618) * 19]);
  for (let i = 0; i < 12; i++) { out.push([LIBRARY.x + Math.sin(i * 0.5236) * 13.4, LIBRARY.z + Math.cos(i * 0.5236) * 13.4]); }
  for (const s of [-1.2, 0.4, 2, 3.6, 5]) out.push([POND.x + Math.sin(JETTY.turn) * (JETTY.back - s), POND.z + Math.cos(JETTY.turn) * (JETTY.back - s)]);
  for (const d of [12.6, 11, 9.2, 7.4, 5, 2.5]) out.push([LIBRARY.x, LIBRARY.z + d]);
  for (const r of [3, 5.4]) for (let i = 0; i < 12; i++) out.push([LIBRARY.x + Math.sin(i * 0.5236) * r, LIBRARY.z + Math.cos(i * 0.5236) * r]);
  return out;
}
