/*
 * Round four: the caverns, the glasshouse and the courtyard. A computer builds all three once the other places are up. A phone builds the
 * two that stand in the open before anybody walks, and keeps them, since a wall that comes late is seen to be missing; the caverns, which
 * nobody sees from the meadow, only as somebody comes near, and lets them go again once they are far away.
 */
import * as THREE from "three";
import { bakeLater } from "./baked";
import { CAVE, CAVE_FACE, COURT, GLASSHOUSE, outOfCave, WELL } from "./below-map";
import { slim } from "./lean";
import type { Kit } from "./kit";

/** Metres from the caverns at which a phone builds them, and at which it lets them go. */
const FETCH = 45, LEAVE = 75;
type Made = { group: THREE.Object3D; loose: THREE.Object3D; wipe: () => void; update?: (t: number, dt: number, cam: THREE.Vector3) => void; fire?: number };
type Place = { name: string; x: number; z: number; /** Where one comes to it, when that is not in the middle. */ door?: readonly [number, number]; /** Stands in the open, so it is always there. */ open?: boolean; make: (home: THREE.Group) => Promise<Made>; made: Made | null; coming: Promise<void> | null; home?: THREE.Group; walls?: Set<object> };

export function makeBelow(to: THREE.Object3D, kit: Kit, o: { baked: boolean; whole: boolean; settled: () => void; /** Where the visitor begins. */ from: { x: number; z: number } }) {
  const bake = (home: THREE.Group, area: string, room?: string, eye?: string) => (o.baked ? bakeLater(kit.scene, home, area, !kit.fancy, room, eye).catch((e) => console.warn("Ouranos: no baked light for", area, e)) : Promise.resolve());
  const [hx, hz] = outOfCave(19, 5);
  let evening = 0;
  const places: Place[] = [
    { name: "caverns", x: hx, z: hz, door: outOfCave(0, WELL.head), made: null, coming: null, async make(home) {
      const { makeCaverns } = await import("./caverns"); const c = makeCaverns(home, kit, o.baked); await c.ready; await kit.rest(150);
      await bake(home, "caverns", "true", "1.9 / sqrt(1.0 + 0.9 * dot(irradiance, vec3(0.333)))"); return c;
    } },
    { name: "glasshouse", x: GLASSHOUSE.x, z: GLASSHOUSE.z, open: true, made: null, coming: null, async make(home) {
      const { makeGlasshouse } = await import("./glasshouse"); const g = makeGlasshouse(home, kit, o.whole); await g.ready; await kit.rest(150); await bake(home, "glasshouse"); return g;
    } },
    { name: "courtyard", x: COURT.x, z: COURT.z, open: true, made: null, coming: null, async make(home) {
      const { makeCourtyard } = await import("./courtyard"); const c = makeCourtyard(home, kit); await kit.rest(150); await bake(home, "courtyard"); return c;
    } },
  ];
  /** Walls and posts a place has put in the walker's way, so that they go when it goes. */
  const blocks = () => [...kit.segs, ...kit.circs] as object[];
  let turn: Promise<void> = Promise.resolve();
  /** One place after another, so that each knows its own walls and a phone never carries the making of two at once. */
  const fetch = (p: Place) => (p.coming ??= (turn = turn.then(() => kit.alone(async () => {
    const home = new THREE.Group(), before = new Set(blocks());
    home.userData.fine = true; // on a phone too, the places underground keep their full materials: their rock and stone are their whole look
    home.visible = kit.fancy; to.add(home); // a phone shows it once it is whole and slim, so that nothing reaches the graphics chip in full
    const m = await p.make(home); await kit.pictures();
    if (!kit.fancy) { slim(home); home.visible = true; }
    p.home = home; p.walls = new Set(blocks().filter((x) => !before.has(x))); p.made = m;
    if (m.fire !== undefined) m.fire = evening; kit.reshade(); o.settled();
  })).catch((e) => { console.error("Ouranos: missing", p.name, e); setTimeout(() => { p.coming = null; }, 15000); })));
  const leave = (p: Place) => {
    if (!p.made || !p.home) return;
    p.home.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh && !(q as THREE.Points).isPoints) return; m.geometry.dispose(); const k = m.material as THREE.MeshStandardMaterial; if (k.lightMap) { k.lightMap.dispose(); k.dispose(); } });
    p.home.removeFromParent();
    for (const list of [kit.segs, kit.circs] as object[][]) for (let i = list.length - 1; i >= 0; i--) if (p.walls?.has(list[i])) list.splice(i, 1);
    p.made = null; p.coming = null; p.home = undefined; kit.reshade();
  };
  const away = (p: Place, x: number, z: number) => Math.min(Math.hypot(x - p.x, z - p.z), p.door ? Math.hypot(x - p.door[0], z - p.door[1]) : Infinity);
  const first = o.whole || kit.fancy ? places : places.filter((p) => p.open || away(p, o.from.x, o.from.z) < FETCH).sort((a, b) => away(a, o.from.x, o.from.z) - away(b, o.from.x, o.from.z));
  const all = Promise.all(first.map(fetch));
  // until the caverns are built, their opening in the cliff shows only darkness
  const shade = (() => { const sh = new THREE.Shape(); sh.moveTo(-2.4, -0.3); sh.lineTo(2.4, -0.3); sh.lineTo(2.4, 2.0); sh.absellipse(0, 2.0, 2.4, 1.4, 0, Math.PI, false); sh.lineTo(-2.4, -0.3);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 12), new THREE.MeshBasicMaterial({ color: 0x150f0a })), [x, z] = outOfCave(19.5, CAVE_FACE - 0.6); m.position.set(x, CAVE.low, z); m.rotation.y = Math.atan2(CAVE.n[0], CAVE.n[1]); to.add(m); return m; })();
  return {
    ready: all,
    /** How far into the evening, from 0 to 1. */
    set evening(e: number) { evening = e; for (const p of places) if (p.made && p.made.fire !== undefined) p.made.fire = e; },
    /** Whether a place is built now, for checks. */
    built: (name: string) => !!places.find((p) => p.name === name)?.made,
    update(t: number, dt: number, cam: THREE.Vector3) {
      for (const p of places) {
        const d = away(p, cam.x, cam.z);
        if (!kit.fancy && !o.whole) { if (p.open || d < FETCH) void fetch(p); else if (d > LEAVE && p.made) leave(p); }
        if (p.made && d < 60) p.made.update?.(t, dt, cam);
        if (p.name === "caverns") shade.visible = !p.made;
      }
    },
    /** For the map: where each lies, and a point to stand at. */
    places: [
      { name: "Caverns", x: outOfCave(0, -5.2)[0], z: outOfCave(0, -5.2)[1], look: outOfCave(0, 0), at: [hx, hz] as [number, number], find: 6 },
      { name: "Glasshouse", x: GLASSHOUSE.x - 9.5, z: GLASSHOUSE.z, look: [GLASSHOUSE.x, GLASSHOUSE.z] as [number, number], at: [GLASSHOUSE.x, GLASSHOUSE.z] as [number, number], find: 8 },
      { name: "Courtyard of the old tree", x: COURT.x + 8.4, z: COURT.z, look: [COURT.x, COURT.z] as [number, number], at: [COURT.x, COURT.z] as [number, number], find: 7 },
    ],
    cave: CAVE,
  };
}
export type Below = ReturnType<typeof makeBelow>;
