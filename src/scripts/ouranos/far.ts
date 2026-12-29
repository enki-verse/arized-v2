/*
 * The second land: a hill with a house on it, meadows, crags and a library, across the clouds to the north.
 * It is built after the first island is up and running, a piece at a time, so nobody waits for it at the door.
 */
import * as THREE from "three";
import { bakeLater, FAR_GROUND, groundLit, HOME_GROUND, loadLight } from "./baked";
import { makeCascade, pondStones } from "./cascade";
import { makeFauna } from "./fauna";
import { makeMirror, type Mirror } from "./flow";
import { byStream, covered, inMaze, MAZE, MAZE_GAPS, offHedge, OUTSIDE, PAVILION, pondEdge, PONDS, SHELTERS, SPAN, STATUE, taken, TELESCOPE } from "./garden-map";
import { caveDepth, caveEdge, caveHollow, caveMouth, inCave, offCaveWalk, outOfCave, overCaves, rimV, thicketEdge, thicketIn, underGlass, WELL, wellIn, wellOpen } from "./below-map";
import { makeMaze } from "./maze";
import { makeShelters } from "./shelters";
import { makeStream, streamStones } from "./stream";
import { BRIDGES, bridgeEdge, LIBRARY, LINKS, type P2, underBridge } from "./bridges";
import { makeChains } from "./chains";
import { makeFarGround } from "./far-ground";
import { CLEARINGS, COUNTRIES, country, type Country, curve, farEdge, farFloor, farGround, FORECOURT, GLADE, gold, GREAT, HOUSE, inHouse, JETTY, jettyAt, land, MID, octagon, offDirt, offOldPath, offPath, offStone, onJetty, PATHS, POND, shore, sunk, WILLOW } from "./far-map";
import { makeFarHouse } from "./far-house";
import { makeHouse } from "./house";
import { EYE, fromWing, offWing, WING } from "./house-map";
import type { HouseRoom } from "./house-room";
import { CEDARS, CLOISTER, outOf, underfoot, offPlaces } from "./places-map";
import type { Kit } from "./kit";
import { makeLibrary } from "./library";
import { makeJetty, makePond } from "./pond";
import { makeRopeBridges } from "./rope-bridge";
import { LOOKOUTS, tower } from "./land";
import { courseEdge, type Edge, roundEdge } from "./mason";
import { loadMeshes, nextFrame } from "./scanned";
import { makeWild } from "./wild";

const S = THREE.MathUtils.smoothstep;
/** Rock towers: x, z, height, radius. They stand near the rim, and lead the eye from place to place. */
/** Towers of rock along the rim: x, z, height and radius. Two gave their places to the courtyard and the caverns (height 0), and keep their numbers so the others stay as they were. */
const CRAGS = [[-74, -250, 20, 7], [90, -214, 24, 6.5], [112, -205, 22, 7], [-152, -146, 22, 7], [-206, -60, 18, 6], [-122, -164, 0, 5.5], [-30, -243, 15, 5], [-96, -116, 0, 4.5], [118, -160, 14, 5], [-190, -84, 13, 5]];

/** Metres from the house at which its great room is fetched, and at which it is let go again. */
const FETCH = 80, LEAVE = 125;

/** The same net with the triangles over somewhere taken out. */
function without(g: THREE.BufferGeometry, gone: (x: number, z: number) => boolean) {
  const p = g.attributes.position, ix = g.index!.array, keep: number[] = [];
  for (let k = 0; k < ix.length; k += 3) { const x = (p.getX(ix[k]) + p.getX(ix[k + 1]) + p.getX(ix[k + 2])) / 3, z = (p.getZ(ix[k]) + p.getZ(ix[k + 1]) + p.getZ(ix[k + 2])) / 3; if (!gone(x, z)) keep.push(ix[k], ix[k + 1], ix[k + 2]); }
  g.setIndex(keep); return g;
}
/** How closely the turf is drawn: a finer net where banks go down to water. */
const byWater = (fine: number) => (u: number, v: number) => {
  const x = u + MID.x, z = v + MID.z; if (Math.abs(x - POND.x) < 24 && Math.abs(z - POND.z) < 28) { const d = Math.min(byStream(x, z)[0] - 1.9, Math.abs(shore(x, z)) - 0.9); return fine + Math.max(0, d) * 0.6; }
  return Math.abs(x + 68) < 14 && Math.abs(z + 158) < 24 ? fine + 0.6 * Math.max(0, Math.min(...PONDS.map((_, i) => pondEdge(i, x, z))) - 0.8) : 9;
};

/** For a phone on the first land: the second as bare ground and cliffs across the gap, the outline of the house on its hill, and the bridges over to it, so that a phone never holds both. */
export async function makeFarView(kit: Kit) {
  const { scene, mats } = kit, all = new THREE.Group(), local = new THREE.Group();
  local.position.set(MID.x, 0, MID.z); scene.add(all, local);
  const here = (x: number, z: number) => farGround(x + MID.x, z + MID.z), turf = (x: number, z: number) => here(x, z) - sunk(x + MID.x, z + MID.z);
  local.add(await makeFarGround(land.landTop(turf, 2, () => 3), kit)); await nextFrame();
  const under = land.landUnder(here, 0.45, (x, z) => byStream(x + MID.x, z + MID.z)[0] < 5);
  { const c = new THREE.Mesh(under.cliffs, mats.rock); c.castShadow = c.receiveShadow = true; local.add(c, new THREE.Mesh(under.root, mats.rock)); }
  for (const [i, [cx, cz, h, r]] of CRAGS.entries()) {
    if (!h) continue;
    let x = cx, z = cz;
    for (let k = 0; k < 40 && farEdge(x, z) < r * 0.85; k++) { const [a, b] = land.inland(x - MID.x, z - MID.z); x += a * 0.8; z += b * 0.8; }
    if (offPath(x, z) < r) continue;
    const m = new THREE.Mesh(tower(h, r, 300 + i, 0.4), mats.rock); m.position.set(x, farGround(x, z) - 1.2, z); m.castShadow = true; all.add(m);
  }
  all.add(makeFarHouse(kit)); await nextFrame();
  const hung = await makeRopeBridges({ a: kit.homeGround, b: farGround }, kit); all.add(hung.group); // the chains under the land wait for the land itself
  void loadLight(FAR_GROUND.name + "-s").then((t) => { FAR_GROUND.light.value = t; }).catch(() => {});
  return { update(t: number, cam: THREE.Vector3) { hung.update(t, cam, kit.calm()); } };
}

/** `whole`: have the great room there from the start. `settled` is told whenever something large has been added. */
export async function makeFar(kit: Kit, { baked, whole, settled }: { baked: boolean; whole: boolean; settled: () => void }) {
  let pondReady = false; // whether the pond has its first picture to mirror
  const { scene, fancy, mats, circs } = kit, all = new THREE.Group(), local = new THREE.Group();
  local.position.set(MID.x, 0, MID.z); scene.add(all, local);
  const here = (x: number, z: number) => farGround(x + MID.x, z + MID.z), turf = (x: number, z: number) => here(x, z) - sunk(x + MID.x, z + MID.z);
  await nextFrame();

  /* the land itself */
  const fine = byWater(fancy ? 0.36 : 0.6), byWell = (u: number, v: number) => { const [a, b] = inCave(u + MID.x, v + MID.z); return Math.min(fine(u, v), 0.18 + Math.max(0, -wellIn(a, b) - 0.6) * 0.8); };
  local.add(await makeFarGround(without(land.landTop(turf, fancy ? 1 : 1.35, byWell), (x, z) => wellOpen(x + MID.x, z + MID.z)), kit)); await nextFrame(); // the turf cut away over the caverns' open stair
  const under = land.landUnder(here, fancy ? 0.9 : 0.6, (x, z) => byStream(x + MID.x, z + MID.z)[0] < 5 || caveDepth(x + MID.x, z + MID.z) > -9, (x, y, z, back) => caveHollow(x + MID.x, y, z + MID.z, back), (x, y, z) => caveMouth(x + MID.x, y, z + MID.z));
  { const c = new THREE.Mesh(under.cliffs, mats.rock); c.castShadow = c.receiveShadow = true; local.add(c, new THREE.Mesh(under.root, mats.rock)); }
  await nextFrame();
  for (const [i, [cx, cz, h, r]] of CRAGS.entries()) {
    if (!h) continue;
    let x = cx, z = cz; // set back from the rim as far as its foot needs
    for (let k = 0; k < 40 && farEdge(x, z) < r * 0.85; k++) { const [a, b] = land.inland(x - MID.x, z - MID.z); x += a * 0.8; z += b * 0.8; }
    if (offPath(x, z) < r) { console.warn("Ouranos: no room for a crag at", cx, cz); continue; }
    const m = new THREE.Mesh(tower(h, r, 300 + i, fancy ? 0.8 : 0.55), mats.rock);
    m.position.set(x, farGround(x, z) - 1.2, z); m.castShadow = m.receiveShadow = true;
    all.add(m); circs.push({ x, z, r: r * 1.1 }); // its foot flares out wider than its body
    await nextFrame();
  }

  await kit.rest(150);

  /* what people built */
  const hung = await makeRopeBridges({ a: kit.homeGround, b: farGround }, kit); all.add(hung.group);
  all.add(makeChains(kit)); await nextFrame();
  makeBenches(all, kit);
  const house = makeHouse(all, kit); await nextFrame();
  const library = await makeLibrary(all, kit);
  await kit.rest(150);
  const stones = pave(kit); all.add(...stones.map((s) => s.m)); await nextFrame();

  /* what grows */
  const solid = (x: number, z: number, pad: number) => circs.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + pad);
  const rnd = kit.dice(41), spot = () => [MID.x + (rnd() * 2 - 1) * land.reach, MID.z + (rnd() * 2 - 1) * land.reach] as const;
  const grown = plant(kit, spot, rnd, solid);
  await stoneField(kit, spot, rnd, solid); await kit.rest(150);
  const pond = makePond(kit), stage = makeJetty(kit); all.add(pond.mesh, stage.group); await nextFrame();
  /* the garden: water down the hill and over the rim, the maze, the shelters, and what lives there */
  const shapes = await loadMeshes("scan-figures"), hillWater = makeMirror(), mazeWater = makeMirror();
  const stream = makeStream(all, kit, pond.mirrored), cascade = makeCascade(all, kit, hillWater); await kit.rest();
  const maze = makeMaze(all, kit, mazeWater, shapes); await kit.rest();
  const shelters = makeShelters(all, kit, mazeWater, shapes), fauna = makeFauna(all, kit, shapes, maze.perches); await kit.rest();
  const wild = await makeWild(all, kit, solid); await kit.rest(150);
  // trees and boulders on the cliff top over the caverns stand on the turf, not in the passages beneath: they do not bar the way down there
  for (let i = kit.circs.length - 1; i >= 0; i--) { const c = kit.circs[i]; if (overCaves(c.x, c.z) > -1 && caveDepth(c.x, c.z) > -c.r - 1.3) kit.circs.splice(i, 1); }
  for (let i = kit.segs.length - 1; i >= 0; i--) { const q = kit.segs[i], x = (q.ax + q.bx) / 2, z = (q.az + q.bz) / 2; if (overCaves(x, z) > -1 && caveDepth(x, z) > -Math.hypot(q.bx - q.ax, q.bz - q.az) / 2 - q.r - 1.3) kit.segs.splice(i, 1); }
  kit.flowers(fancy ? 2600 : 500, {
    on: FAR_GROUND, rnd: kit.dice(43), spot, height: farGround,
    drift: (x, z) => farEdge(x, z) > 3 && taken(x, z) > 0.3 && offPath(x, z) > 0.8 && !solid(x, z, 0) && gold(x, z) < 0.2 && shore(x, z) > 3 && COUNTRIES.every((k) => k === "blossom" || country(k, x, z) < 0.3), // the rest has flowers of its own
    one: (x, z) => farEdge(x, z) > 0.6 && taken(x, z) > 0.1 && offPath(x, z) > 0.1 && bridgeEdge(x, z) < -0.5 && shore(x, z) > 0.8 && !solid(x, z, 0),
  });
  await nextFrame();
  const hue = new THREE.Color();
  const grass = await kit.grass({
    on: FAR_GROUND, rnd: kit.dice(42), reach: land.reach, edge: farEdge, height: farGround, gone: fancy ? 130 : 45,
    bare: (x, z) => offStone(x, z) < 0.05 || covered(x, z) || offWing(x, z) < 0.3 || offDirt(x, z) < 0.12 + 0.55 * (chance(x, z) - 0.62) || shore(x, z) < 0.25 || onJetty(x, z, 0.1) || underBridge(x, z) || chance(z + 3.1, x) > turfAt(x, z).thick || circs.some((c) => c.r > 2 && Math.hypot(c.x - x, c.z - z) < c.r * 0.9),
    tall: (x, z) => (1 + 0.75 * gold(x, z)) * turfAt(x, z).tall * (0.45 + 0.55 * S(offDirt(x, z), -0.2, 0.9)) * (Math.hypot(x - MAZE.x, z - MAZE.z) < MAZE.r ? 0.62 : 1), // trodden short beside the paths
    tint: (x, z, c) => { const g = gold(x, z), k = turfAt(x, z); c.lerp(hue.setRGB(...k.hue), k.dye); if (g > 0) c.lerp(hue.setRGB(2.5, 1.45, 0.75), g * 0.9); },
  });

  const light = async () => {
    if (!baked) return;
    const on = (area: string, parent: THREE.Object3D = all, room?: string, eye?: string) => bakeLater(scene, parent, area, !fancy, room, eye);
    await Promise.all([
      loadLight(FAR_GROUND.name + (kit.fancy ? "" : "-s")).then((t) => { FAR_GROUND.light.value = t; }), on("benches"), on("house", all, "vRoom.y > 24.0", house.eye), on("wings", all, "vRoom.y > 24.0", house.eye), on("library"), on("garden"), on("study", library.room, "true", library.eye),
    ]).catch((e) => console.warn("Ouranos: baked light missing", e));
  };
  await kit.rest(150); await light(); await kit.rest(150);

  /* the great room of the house: fetched as somebody comes near, and let go once they are far away */
  house.planted(); kit.grow({ laurel: house.trees });
  for (const [x, z] of FELLED.splice(0)) { const i = circs.findIndex((c) => Math.hypot(c.x - x, c.z - z) < 0.01); if (i >= 0) circs.splice(i, 1); }
  let great: HouseRoom | null = null, coming: Promise<void> | null = null, held = 0, swung = false;
  const fetchRoom = () => (coming ??= kit.alone(async () => {
    const { makeHouseRoom } = await import("./house-room"), r = await makeHouseRoom(kit); r.room.visible = false; all.add(r.room); r.room.updateMatrixWorld(true);
    if (baked) await bakeLater(scene, r.room, "great", !fancy, "true", EYE).catch((e) => console.warn("Ouranos: the great room has no baked light", e));
    great = r; settled();
  }).catch((e) => { console.error("Ouranos: the great room is missing", e); setTimeout(() => { coming = null; }, 15000); }));
  const leaveRoom = () => {
    if (!great) return;
    great.room.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); (m as THREE.InstancedMesh).isInstancedMesh && (m as THREE.InstancedMesh).dispose(); const k = m.material as THREE.MeshStandardMaterial; if (k.lightMap) { k.lightMap.dispose(); k.dispose(); } });
    great.wipe(); great.room.removeFromParent(); house.plug.visible = true; great = coming = null; kit.reshade();
  };
  if (whole) await fetchRoom();
  await grown; library.frost(); pond.mirror();
  const pools = [[hillWater, cascade.eye], [mazeWater, maze.eye]] as const, kept = new Map<Mirror, { day?: THREE.CubeTexture; dusk?: THREE.CubeTexture }>();
  const pictureAll = (eve: number) => { for (const [m, eye] of pools) { const k = kept.get(m) ?? {}; kept.set(m, k); m.seen.value = eve ? (k.dusk ??= kit.around(eye, fancy ? 128 : 64)) : (k.day ??= kit.around(eye, fancy ? 128 : 64)); m.has.value = 1; if (m.eve) m.eve.value = eve ? 1 : 0; } }; // by day, and at dusk once it has come; each picture kept
  pictureAll(0); pondReady = true;

  return {
    edge: (x: number, z: number) => thicketEdge(x, z) ?? Math.max(farEdge(x, z), bridgeEdge(x, z), caveEdge(x, z)), // over the caverns only their own stair is open
    floor: farFloor,
    /** Paved, for the sound of steps. */
    paved: (x: number, z: number) => (offStone(x, z) < 0 && !hung.over(x, z)) || underfoot(x, z) === "stone",
    /** On planks. */
    planks: (x: number, z: number) => hung.over(x, z) || onJetty(x, z) || underfoot(x, z) === "wood",
    /** How far a swinging bridge carries whoever stands on it, and how it leans. */
    sway: hung.sway,
    homes: wild.homes, glade: GLADE, blossoming: (x: number, z: number) => country("blossom", x, z),
    indoors: (x: number, z: number) => library.indoors(x, z) || Math.hypot(x - HOUSE.x, z - HOUSE.z) < 14.6 || offWing(x, z) < 0 || caveDepth(x, z) > -1.2 || underGlass(x, z),
    walks: walks(),
    get readables() { return [...library.readables, ...cascade.readables, ...(great?.readables ?? [])]; },
    /** Have the great room ready although nobody is near yet, because somebody is on their way. */
    expect() { held = performance.now() + 60000; void fetchRoom(); },
    /** Light a point of the star in the library for an idea that has been found. */
    shine: library.shine,
    /** The pond mirrors the dusk once the evening has come, and the day again after it. */
    remirror(eve: number) { if (pondReady) { pond.mirror(eve); pictureAll(eve); } },
    /** How far the ending has come, once the whole star is lit and someone stands inside. */
    get ending() { return library.ending; },
    set ending(v: number) { library.ending = v; },
    /** Whether the great room is there, for the paintings in it. */
    get great() { return !!great?.room.visible; },
    /** Where paintings out in the open hang. */
    open: all,
    /** The telescope: how it is aimed, and where the eye goes. */
    scope: shelters,
    /** For checks. */
    maze,
    birds: fauna.birds, dims: library.dims, lamp: library.lamp, clock: library.clock,
    /** Water that can be heard: over the rim, from pond to pond (each with its note), and from the statue's hands. */
    falls: { rim: stream.lip, notes: cascade.notes, drips: shelters.drips },
    /** Where paintings in the library hang; hidden while nobody is near. */
    room: library.room,
    update(t: number, dt: number, cam: THREE.Vector3, ahead: THREE.Vector3) {
      grass(cam);
      for (const s of stones) s.m.visible = Math.hypot(cam.x - s.x, cam.z - s.z) < s.r + 120;
      const d = Math.hypot(cam.x - HOUSE.x, cam.z - HOUSE.z); house.wings.loose.visible = d < 70;
      if (d < FETCH) void fetchRoom(); else if (d > LEAVE && great && !fancy && !whole && performance.now() > held) leaveRoom(); // a computer has room for it, and only stops drawing it
      const shown = d < LEAVE; if (great && great.room.visible !== shown) { great.room.visible = shown; house.plug.visible = !shown; kit.reshade(); }
      great?.update(t);
      const [lx, lz] = inHouse(cam.x, cam.z), turning = house.swing(!!great && (d < 16 || Math.hypot(lx, lz - 17.5) < 13), dt);
      if (turning ? fancy : swung) kit.reshade(); swung = turning; // a phone draws the shadows anew once the doors stand still
      library.update(t, dt, cam); wild.update(cam); stream.update(t, cam); cascade.update(cam); maze.update(t, dt, cam, ahead); fauna.update(t, dt, cam); stage.update(t); hung.update(t, cam, kit.calm());
    },
  };
}
export type Far = Awaited<ReturnType<typeof makeFar>>;

/** Where a pine would have stood too close to the house. */
const FELLED: P2[] = [];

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

/* ---------- benches ---------- */
/** A bench on each clearing, set to face the best of the view. */
function makeBenches(to: THREE.Object3D, kit: Kit) {
  const face: P2[] = [[-60, -60], [-60, -90], [0, -80], [41, -194]]; // towards the first island, or over the pond
  CLEARINGS.forEach((c, i) => {
    const turn = Math.atan2(face[i][0] - c.x, face[i][1] - c.z), g = new THREE.Group(), bx = c.x - Math.sin(turn) * 2.6, bz = c.z - Math.cos(turn) * 2.6;
    g.position.set(bx, farGround(bx, bz), bz); g.rotation.y = turn; g.userData.area = "benches";
    g.add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.62), kit.mats.marble).translateY(0.48));
    for (const e of [-0.85, 0.85]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.5), kit.mats.stone).translateY(0.21).translateX(e));
    to.add(kit.shadowed(g));
    const s = Math.cos(turn), n = Math.sin(turn); kit.segs.push({ ax: bx - s * 1.1, az: bz + n * 1.1, bx: bx + s * 1.1, bz: bz - n * 1.1, r: 0.4 });
  });
}

/* ---------- paths ---------- */
/** Flagstones along every walk, and real steps on the stairs. In lengths, so that far ones can be left out. */
function pave(kit: Kit) {
  const out: { m: THREE.Mesh; x: number; z: number; r: number }[] = [], rnd = kit.dice(44);
  /** What the stones stop at besides rounds and one another: the library's steps, and the bridge over the stream. */
  const block = (x: number, z: number, turn: number, wide: number, deep: number): Edge => { const c = Math.cos(turn), n = Math.sin(turn); return (a, b) => { const u = Math.abs((a - x) * c - (b - z) * n) - wide, v = Math.abs((a - x) * n + (b - z) * c) - deep; return u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v); }; };
  const front = LIBRARY.out + 2.84, porch = block(LIBRARY.x, LIBRARY.z + front - 6, 0, 2.74, 6), span = block(SPAN.x, SPAN.z, SPAN.turn, SPAN.half + 0.3, SPAN.long + 0.02);
  const done = (k: ReturnType<Kit["mason"]>, x: number, z: number, r: number) => { for (const m of kit.paving(k.ms, k.cs, k.cut, FAR_GROUND)) { if ((m as THREE.InstancedMesh).count !== 0) out.push({ m, x, z, r }); } };
  const rounds = [...CLEARINGS, FORECOURT, TELESCOPE], fixed: Edge[] = [...rounds.map((c) => roundEdge(c)), roundEdge({ ...HOUSE, r: HOUSE.r + 0.2 }), porch, span], walks: Edge[] = [];
  /** Where another walk already lies. */
  const beside = (p: P2[], half: number): Edge => { const some = p.filter((_, i) => i % 2 === 0); return (x, z) => { let d = 99; for (let i = 0; i + 1 < some.length; i++) { const [ax, az] = some[i], [bx, bz] = some[i + 1]; if (Math.abs(ax - x) + Math.abs(az - z) > d + 2) continue; const u = bx - ax, v = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * u + (z - az) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(x - ax - u * t, z - az - v * t)); } return d - half - 0.02; }; };
  /** A walk that leads to a round goes on under it, so that its last stones can be cut to it. */
  const onward = (pts: P2[]) => { const on = (a: P2, b: P2) => rounds.some((c) => Math.hypot(a[0] - c.x, a[1] - c.z) < c.r + 0.8) ? Array.from({ length: 6 }, (_, i): P2 => [a[0] + (a[0] - b[0]) * (6 - i), a[1] + (a[1] - b[1]) * (6 - i)]) : []; const n = pts.length - 1; return [...on(pts[0], pts[1]), ...pts, ...on(pts[n], pts[n - 1]).reverse()]; };
  for (const walk of PATHS) {
    if (walk.dirt) continue;
    const p = { ...walk, pts: walk.stairs ? walk.pts : onward(walk.pts) };
    const edges = [...fixed, ...walks], k = kit.mason(farGround, rnd, () => false, edges), n = Math.round((2 * p.half) / k.SW), w = (2 * p.half) / n;
    let row = 0, last = NaN; const before: Edge[] = [];
    for (let d = k.SD / 2; d < (p.pts.length - 2) / 4; d += k.SD) {
      const i = Math.floor(d * 4), t = d * 4 - i, [ox, oz] = p.pts[i], [ax, az] = p.pts[i + 1], x = ox + (ax - ox) * t, z = oz + (az - oz) * t, b = p.pts[Math.max(0, i - 2)], e = p.pts[Math.min(p.pts.length - 1, i + 3)];
      const h = Math.atan2(e[0] - b[0], e[1] - b[1]), bend = Number.isNaN(last) ? 0 : Math.atan2(Math.sin(h - last), Math.cos(h - last)) / k.SD; last = h;
      const cells = row++ % 2 ? [w / 2, ...Array(n - 1).fill(w), w / 2] : Array(n).fill(w);
      let o = -p.half;
      const behind = before.slice();
      for (const c of cells) { const m = o + c / 2, sx = x + Math.cos(h) * m, sz = z - Math.sin(h) * m, over = edges.some((g) => g(sx, sz) < -0.1); o += c; if (!p.stairs) k.lay(sx, sz, h, c, k.SD * (1 + bend * -m), 0.006, over, behind); else if (!over) tread(k, sx, sz, x, z, h, c, rnd); } // courses fan out around a bend
      before.unshift(courseEdge(x, z, h, k.SD, bend)); before.length = Math.min(before.length, 3); // where a sharp bend would lay the next course over the last ones, it is cut back to them
    }
    walks.push(beside(p.pts, p.half));
    const mid = p.pts[p.pts.length >> 1]; done(k, mid[0], mid[1], Math.max(...p.pts.map((q) => Math.hypot(q[0] - mid[0], q[1] - mid[1]))));
  }
  { // before the library's steps, on either side of the round
    const k = kit.mason(farGround, rnd, () => false, [...fixed, ...walks]); for (let j = 0; j < 4; j++) { let o = -2.75; for (const w of j % 2 ? [0.46, 0.916, 0.916, 0.916, 0.916, 0.916, 0.46] : Array(6).fill(5.5 / 6)) { k.lay(FORECOURT.x + o + w / 2, LIBRARY.z + front + 0.31 + j * 0.58, 0, w, 0.58, 0.006, true); o += w; } }
    done(k, FORECOURT.x, FORECOURT.z, 5);
  }
  { const k = kit.mason(farGround, rnd, () => false); for (const c of rounds) k.round(c.x, c.z, 0, c.r); done(k, -50, -130, 160); }
  { // on the first island, up to the bridges
    const home = [{ x: 0, z: -57, r: 7 }, ...LOOKOUTS], k = kit.mason(kit.homeGround, rnd, () => false, home.map((c) => roundEdge(c))), over = (x: number, z: number) => home.some((c) => Math.hypot(x - c.x, z - c.z) < c.r - 0.1);
    for (const l of LINKS) { const p = curve(l), behind: Edge[] = []; let row = 0; for (let d = k.SD / 2; d < p.length / 4 - 0.3; d += k.SD) { const i = Math.min(p.length - 2, Math.floor(d * 4)), t = d * 4 - i, x = p[i][0] + (p[i + 1][0] - p[i][0]) * t, z = p[i][1] + (p[i + 1][1] - p[i][1]) * t, h = Math.atan2(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), w = 0.9; let o = -1.35; for (const c of row++ % 2 ? [w / 2, w, w, w / 2] : [w, w, w]) { const m = o + c / 2; o += c; const sx = x + Math.cos(h) * m, sz = z - Math.sin(h) * m; k.lay(sx, sz, h, c, k.SD, 0.012, over(sx, sz), behind); } behind.unshift(courseEdge(x, z, h, k.SD, 0)); behind.length = Math.min(behind.length, 3); } }
    for (const m of kit.paving(k.ms, k.cs, k.cut, HOME_GROUND)) if ((m as THREE.InstancedMesh).count !== 0) out.push({ m, x: -10, z: -40, r: 130 });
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
const jettyView = (x: number, z: number) => { const [s, o] = jettyAt(x, z); return s > 0 && s < 40 && Math.abs(o) < 3 + s * 0.17; };
const byWillow = (x: number, z: number, r: number) => Math.hypot(x - WILLOW.x, z - WILLOW.z) < r;
function plant(kit: Kit, spot: () => readonly [number, number], rnd: () => number, solid: (x: number, z: number, pad: number) => boolean) {
  const offPath = offOldPath(); // chosen before the garden came, so that every tree stands where it stood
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
      if (country(where, x, z) < 0.35 + rnd() * 0.4 || farEdge(x, z) < 4 || offPath(x, z) < 1.7 || shore(x, z) < 2.5 || (where !== "wood" && open(x, z)) || Math.hypot(x - HOUSE.x, z - HOUSE.z) < 28 || Math.hypot(x - GLADE.x, z - GLADE.z) < 5.5 || jettyView(x, z) || byWillow(x, z, 9) || solid(x, z, 1.5) || spots.some(([a, b]) => Math.hypot(a - x, b - z) < apart)) continue;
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
    if (farEdge(x, z) < 4.5 || offPath(x, z) < 1.9 || open(x, z) || solid(x, z, 2) || shore(x, z) < 4 || jettyView(x, z) || byWillow(x, z, 10) || COUNTRIES.some((c) => country(c, x, z) > 0.15) || spots.some(([a, b]) => Math.hypot(a - x, b - z) < 6.5)) continue;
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
  // the cliff top over the caverns, left to scrub: bay and stunted olives, close enough that nobody pushes through
  for (let u = -3.2; u < 27.2; u += 1.55) for (let v = WELL.face + 0.9; v < rimV(u) - 0.2; v += 1.5) {
    const a = u + (rnd() - 0.5) * 1.1, b = v + (rnd() - 0.5) * 0.9; if (thicketIn(a, b) < 0.35 || rnd() < 0.12) continue; const [x, z] = outOfCave(a, b);
    if (rnd() < 0.09) put(olive, x, z, 1.0 + rnd() * 0.45); else put(laurel, x, z, (0.62 + rnd() * 0.5) * (b < WELL.face + 2 ? 0.85 : 1));
  }
  // room for the house and its wings: no tree reaches into them. Its place stays taken until all is planted, so that nothing else moves
  { const reach = { pine: 4.4, olive: 3.3, fig: 3.1, violet: 3.7, laurel: 1.7 } as const; // and no other tree's crown reaches through a wall of the house or its wings either
    for (const [k, list] of [["pine", pine], ["olive", olive], ["fig", fig], ["violet", violet], ["laurel", laurel]] as const) for (let i = list.length - 1; i >= 0; i--) { const [x, z] = [list[i].elements[12], list[i].elements[14]], sc = new THREE.Vector3().setFromMatrixScale(list[i]).x; if (Math.min(offWing(x, z), Math.hypot(x - HOUSE.x, z - HOUSE.z) - HOUSE.r) < reach[k] * Math.max(1, sc)) { list.splice(i, 1); FELLED.push([x, z]); } } }
  const cedar = CEDARS.map(([u, v, s, turn]) => { const [x, z] = outOf(CLOISTER, u, v); kit.circs.push({ x, z, r: 0.75 * s }); return new THREE.Matrix4().compose(new THREE.Vector3(x, foot(x, z, 0.6) - 0.02, z), new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, turn), new THREE.Vector3(s, s, s)); }); kit.planted.cedar = cedar;
  makeRoom({ olive, fig, pine, violet }, { olive: 1.9, fig: 1.6, pine: 2.6, violet: 2.6 }, 1.0, 2);
  for (const [k, v] of Object.entries({ olive, fig, pine, laurel, violet })) (kit.planted[k] ??= []).push(...v);
  const willow = [new THREE.Matrix4().compose(new THREE.Vector3(WILLOW.x, foot(WILLOW.x, WILLOW.z, 0.8) + 0.05, WILLOW.z), new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, WILLOW.turn), new THREE.Vector3(WILLOW.s, WILLOW.s, WILLOW.s))];
  kit.circs.push({ x: WILLOW.x, z: WILLOW.z, r: 0.75 }); kit.planted.willow = willow;
  kit.grow({ olive, fig, pine, laurel }); return kit.blossom(violet).then(() => kit.willow(willow)).then(() => kit.cedar(cedar)).catch((e) => console.warn("Ouranos: trees missing on the second land", e));
}
/** Take out what stands closer to the garden, or to one of its paths, than it may. */
function makeRoom<K extends string>(all: Record<K, THREE.Matrix4[]>, need: Record<K, number>, path: number, crown = 0) {
  for (const k in all) for (let i = all[k].length - 1; i >= 0; i--) { const [x, z] = [all[k][i].elements[12], all[k][i].elements[14]]; if (taken(x, z) < need[k] || offPath(x, z) < path || offPlaces(x, z) < need[k] + crown) { all[k].splice(i, 1); FELLED.push([x, z]); } }
}
async function stoneField(kit: Kit, spot: () => readonly [number, number], rnd: () => number, solid: (x: number, z: number, pad: number) => boolean) {
  const ms: THREE.Matrix4[] = [], cs: THREE.Color[] = [], offPath = offOldPath();
  for (let i = 0; i < 9000 && ms.length < 190; i++) {
    const [x, z] = spot(), dry = country("scrub", x, z), big = rnd() < 0.2, s = big ? 0.9 + rnd() * 1.2 : 0.2 + rnd() * 0.5;
    if (farEdge(x, z) < 2.5 || offPath(x, z) < 0.4 + s || solid(x, z, 1) || bridgeEdge(x, z) > -3 || gold(x, z) > 0.1 || shore(x, z) < 0.6 || jettyView(x, z) || byWillow(x, z, 1.6) || rnd() > 0.32 + 0.68 * dry || Math.hypot(x - GLADE.x, z - GLADE.z) < 4) continue;
    ms.push(new THREE.Matrix4().compose(new THREE.Vector3(x, farGround(x, z) - s * 0.12, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.3, rnd() * 6.28, (rnd() - 0.5) * 0.3)), new THREE.Vector3(s, s, s)));
    cs.push(new THREE.Color(1.35, 1.35, 1.35).lerp(new THREE.Color(2.1, 2.05, 2.0), dry).multiplyScalar(0.9 + rnd() * 0.35));
  }
  { const kept = { rock: [...ms] }; makeRoom(kept, { rock: 0.7 }, 0.45); for (let i = ms.length - 1; i >= 0; i--) { const m = ms[i], x = m.elements[12], z = m.elements[14], sc = new THREE.Vector3().setFromMatrixScale(m).x, [u, v] = inCave(x, z);
      if (!kept.rock.includes(m) || Math.min(offStone(x, z), offDirt(x, z), offCaveWalk(x, z)) < 0.45 + sc * 0.9 || wellIn(u, v) > -2.5) { ms.splice(i, 1); cs.splice(i, 1); } } } // none lies on a path, nor about the head of the caverns' stair
  for (const m of ms) { const sc = new THREE.Vector3().setFromMatrixScale(m).x; if (sc > 0.85) kit.circs.push({ x: m.elements[12], z: m.elements[14], r: sc * 1.1 }); } // and only the boulders still there stand in the way
  pondStones(kit, ms, cs); streamStones(kit, ms, cs);
  (kit.planted.rock ??= []).push(...ms);
  await kit.boulders(ms, cs);
}

/** Bends, branches and doorways for finding the way on foot. */
function walks(): P2[] {
  const out: P2[] = [];
  for (const p of PATHS) for (let i = 0; i < p.pts.length; i += 12) out.push(p.pts[i]);
  for (const v of [-3, -1.5, 0, 1.5, 3]) out.push([SPAN.x + Math.sin(SPAN.turn) * v, SPAN.z + Math.cos(SPAN.turn) * v]); // over the arched bridge
  for (const l of LINKS) { const p = curve(l); for (let i = 0; i < p.length; i += 8) out.push(p[i]); } // on the first island, up to the bridges
  for (const b of BRIDGES) { const n = Math.ceil(b.len / 6); for (let i = 0; i <= n; i++) { const s = 0.8 + ((b.len - 1.6) * i) / n; out.push([b.a[0] + b.dx * s, b.a[1] + b.dz * s]); } }
  for (const c of CLEARINGS) for (let i = 0; i < 6; i++) out.push([c.x + Math.sin(i * 1.047) * 3.6, c.z + Math.cos(i * 1.047) * 3.6]);
  for (let i = 0; i < 24; i++) out.push([HOUSE.x + Math.sin(i * 0.2618) * (HOUSE.r + 0.9), HOUSE.z + Math.cos(i * 0.2618) * (HOUSE.r + 0.9)], [HOUSE.x + Math.sin(i * 0.2618) * 19, HOUSE.z + Math.cos(i * 0.2618) * 19]);
  for (const r of [...MAZE.rings.slice(1).map((R, i) => (R + MAZE.rings[i]) / 2), MAZE.r + 1.5]) { const n = Math.ceil((6.2832 * r) / 1.1); for (let i = 0; i < n; i++) out.push(inMaze((i / n) * 6.2832, r)); }
  for (const g of MAZE_GAPS) for (const d of [-1.3, 0, 1.3]) { const q = inMaze(g.a, MAZE.rings[g.ring] + d); if (g.ring || d >= 0) out.push(q); } for (let i = 0; i < 10; i++) out.push(inMaze(i * 0.6283 - 2.5, 1.84));
  for (let i = 0; i < 8; i++) { const a = PAVILION.turn + (i * Math.PI) / 4; out.push([PAVILION.x + Math.sin(a) * 1.5, PAVILION.z + Math.cos(a) * 1.5]); if (!PAVILION.walls.includes(i)) out.push([PAVILION.x + Math.sin(a) * 2.9, PAVILION.z + Math.cos(a) * 2.9], [PAVILION.x + Math.sin(a) * 4.6, PAVILION.z + Math.cos(a) * 4.6]); }
  SHELTERS.forEach((s, i) => { const o = OUTSIDE[i]; for (const d of [1.1, 2.1, 3.4, 4.6]) out.push([o.x + Math.sin(s.turn) * d, o.z + Math.cos(s.turn) * d]); });
  for (const c of [{ x: TELESCOPE.x, z: TELESCOPE.z, r: 0.95 }, { x: STATUE.x, z: STATUE.z, r: 1.3 }]) for (let i = 0; i < 6; i++) out.push([c.x + Math.sin(i * 1.047) * c.r, c.z + Math.cos(i * 1.047) * c.r]);
  const inside = (a: number, r: number) => out.push([HOUSE.x + Math.sin(a + HOUSE.turn) * r, HOUSE.z + Math.cos(a + HOUSE.turn) * r]);
  for (const r of [20.5, 18.6, 17, 15.4, 13.8, 12.2, 10.6]) inside(0, r);
  for (const [r, n] of [[2.6, 8], [4.6, 12], [8.4, 20], [9.9, 24]]) for (let i = 0; i < n; i++) inside((i / n) * Math.PI * 2, r);
  for (const e of [-1, 1]) for (const [u, v] of [[WING.door.u, 5.1], [WING.door.u, 3.75], [WING.door.u, 2.6], [-3.6, 1.2], [-3.6, -0.6], [-4.6, -1.9], [-2.6, -1.7], [-0.8, -1.7], [1, -1.7], [3, -1.7], [4.9, -1.7], [4.9, 0.6], [4.6, 2.3], [2.6, 2.3], [0.6, 2.3], [-1.2, 2.3]]) { const [lx, lz] = fromWing(e, u, v), c = Math.cos(HOUSE.turn), s = Math.sin(HOUSE.turn); out.push([HOUSE.x + lx * c + lz * s, HOUSE.z - lx * s + lz * c]); } // the rooms in the wings
  const door = (Math.PI * 2) / GREAT.sides; for (const r of [10.9, 11.7, 12.5, 13.3]) inside(door, r);
  for (let a = door + 0.09; a < GREAT.end - 0.06; a += 0.09) inside(a, 13.3); // up the stair, and round the balcony
  for (let i = 0; i < 12; i++) { out.push([LIBRARY.x + Math.sin(i * 0.5236) * 13.4, LIBRARY.z + Math.cos(i * 0.5236) * 13.4]); }
  for (const s of [-1.2, 0.4, 2, 3.6, JETTY.long - 0.4]) out.push([POND.x + Math.sin(JETTY.turn) * (JETTY.back - s), POND.z + Math.cos(JETTY.turn) * (JETTY.back - s)]);
  for (const d of [12.6, 11, 9.2, 7.4, 5, 2.5]) out.push([LIBRARY.x, LIBRARY.z + d]);
  for (const r of [3, 5.4]) for (let i = 0; i < 12; i++) out.push([LIBRARY.x + Math.sin(i * 0.5236) * r, LIBRARY.z + Math.cos(i * 0.5236) * r]);
  return out;
}
