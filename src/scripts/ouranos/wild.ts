/*
 * What grows in one kind of country and nowhere else: ferns and mushrooms under the pines, lavender on the dry ridge, reeds,
 * irises and lilies at the pond, poppies among the olives, sea pinks and daisies on the windy headland, foxgloves under the violet trees.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FAR_GROUND, groundLit } from "./baked";
import { bridgeEdge } from "./bridges";
import { country, type Country, farEdge, farGround, GLADE, JETTY, offPath, onJetty, POND, shore, WILLOW } from "./far-map";
import { taken } from "./garden-map";
import type { Kit } from "./kit";
import { detail } from "./pace";
import { loadMeshes, nextFrame } from "./scanned";

type RGB = [number, number, number];
const CELL = 32;

/* ---------- shapes ---------- */
/** Builds a plant out of blades, balls and petals, each with its own colour, into one shape. */
function sketch(seed: () => number) {
  const P: number[] = [], C: number[] = [], r = seed, v = new THREE.Vector3();
  const tri = (a: number[], b: number[], c: number[], ka: RGB, kb: RGB, kc: RGB) => { P.push(...a, ...b, ...c); C.push(...ka, ...kb, ...kc); };
  const add = (g: THREE.BufferGeometry, k: RGB | ((y: number) => RGB)) => { const o = g.index ? g.toNonIndexed() : g, p = o.attributes.position; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); C.push(...(typeof k === "function" ? k(p.getY(i)) : k)); } };
  return {
    r, add,
    /** A leaf bending over from its foot; `lean` is how far its tip goes outwards. */
    blade(x: number, z: number, dir: number, h: number, w: number, lean: number, root: RGB, tip: RGB, n = 3) {
      const ux = Math.sin(dir), uz = Math.cos(dir), at = (t: number, e: number) => { const o = lean * t * t, ww = w * (1 - t ** 2.2) * (0.55 + Math.min(0.45, t * 2)); return [x + ux * o + uz * ww * e, h * t * (1 - 0.25 * (lean / h) * t), z + uz * o - ux * ww * e]; };
      const k = (t: number): RGB => [0, 1, 2].map((i) => root[i] + (tip[i] - root[i]) * t) as RGB;
      for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; tri(at(a, -1), at(a, 1), at(b, 1), k(a), k(a), k(b)); if (i < n - 1) tri(at(a, -1), at(b, 1), at(b, -1), k(a), k(b), k(b)); }
      return at(0.98, 0);
    },
    /** One petal, from the middle of a flower outwards and up. */
    petal(o: number[], dir: number, len: number, w: number, up: number, inner: RGB, outer: RGB) {
      const ux = Math.sin(dir), uz = Math.cos(dir), f = (t: number, e: number, y: number) => [o[0] + ux * len * t + uz * w * e, o[1] + y, o[2] + uz * len * t - ux * w * e], a = f(0, 0, 0), l = f(0.62, -1, up * 0.6), m = f(0.55, 0, up * 0.35), q = f(0.62, 1, up * 0.6), e = f(1, 0, up);
      tri(a, l, m, inner, outer, outer); tri(a, m, q, inner, outer, outer); tri(m, l, e, outer, outer, outer); tri(m, e, q, outer, outer, outer);
    },
    ball(o: number[], rad: number, k: RGB, flat = 1) { add(new THREE.IcosahedronGeometry(rad, 0).scale(1, flat, 1).translate(o[0], o[1], o[2]), k); },
    /** Finished; `up` turns the light on the leaves towards that of the ground beneath them. */
    done(up = 0.75) {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
      const n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < n.count; i++) { v.set(n.getX(i), Math.abs(n.getY(i)), n.getZ(i)).multiplyScalar(1 - up); v.x += p.getX(i) * 0.5; v.z += p.getZ(i) * 0.5; v.y += up; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
      return g;
    },
  };
}
const SHAPES = {
  lavender(q: ReturnType<typeof sketch>) {
    for (let i = 0; i < 46; i++) { const a = q.r() * 6.28, d = Math.sqrt(q.r()) * 0.16, h = 0.34 + q.r() * 0.2, tip = q.blade(Math.sin(a) * d, Math.cos(a) * d, a + (q.r() - 0.5) * 0.5, h, 0.0045, d * 1.5 + q.r() * 0.05, [0.2, 0.24, 0.15], [0.36, 0.42, 0.32], 2); const k = 0.8 + q.r() * 0.5; q.add(new THREE.ConeGeometry(0.013, 0.1, 4, 1).translate(tip[0], tip[1] + 0.02, tip[2]), [0.29 * k, 0.17 * k, 0.55 * k]); }
    for (let i = 0; i < 60; i++) { const a = q.r() * 6.28, d = Math.sqrt(q.r()) * 0.2; q.blade(Math.sin(a) * d, Math.cos(a) * d, a, 0.1 + q.r() * 0.14, 0.008, 0.06 + d * 0.5, [0.18, 0.21, 0.15], [0.42, 0.47, 0.38], 2); }
  },
  /** Everlastings: a silver cushion with small gold heads. */
  gold(q: ReturnType<typeof sketch>) {
    for (let i = 0; i < 24; i++) { const a = q.r() * 6.28, d = Math.sqrt(q.r()) * 0.17, tip = q.blade(Math.sin(a) * d, Math.cos(a) * d, a, 0.2 + q.r() * 0.12, 0.004, d * 0.9, [0.3, 0.32, 0.24], [0.5, 0.52, 0.42], 2); for (let j = 0; j < 3; j++) q.ball([tip[0] + (q.r() - 0.5) * 0.03, tip[1] + q.r() * 0.012, tip[2] + (q.r() - 0.5) * 0.03], 0.013, [0.85, 0.6, 0.1]); }
    for (let i = 0; i < 70; i++) { const a = q.r() * 6.28, d = Math.sqrt(q.r()) * 0.22; q.blade(Math.sin(a) * d, Math.cos(a) * d, a, 0.07 + q.r() * 0.1, 0.008, 0.05 + d * 0.4, [0.26, 0.28, 0.2], [0.56, 0.6, 0.5], 2); }
  },
  reed(q: ReturnType<typeof sketch>) {
    for (let i = 0; i < 26; i++) { const a = q.r() * 6.28, d = Math.sqrt(q.r()) * 0.3; q.blade(Math.sin(a) * d, Math.cos(a) * d, a + q.r() - 0.5, 1.0 + q.r() * 0.95, 0.013, 0.15 + q.r() * 0.45, [0.13, 0.17, 0.06], q.r() < 0.25 ? [0.55, 0.48, 0.24] : [0.3, 0.42, 0.14], 4); }
    for (let i = 0; i < 5; i++) { const a = q.r() * 6.28, d = q.r() * 0.22, h = 1.5 + q.r() * 0.5, x = Math.sin(a) * d, z = Math.cos(a) * d; q.add(new THREE.CylinderGeometry(0.006, 0.009, h, 4, 1, true).translate(x, h / 2, z), [0.33, 0.36, 0.15]); q.add(new THREE.CapsuleGeometry(0.024, 0.15, 2, 7).translate(x, h, z), [0.19, 0.09, 0.035]); q.add(new THREE.ConeGeometry(0.005, 0.13, 3).translate(x, h + 0.15, z), [0.5, 0.42, 0.2]); }
  },
  iris(q: ReturnType<typeof sketch>) {
    for (let i = 0; i < 11; i++) { const a = q.r() * 6.28, d = q.r() * 0.09; q.blade(Math.sin(a) * d, Math.cos(a) * d, a, 0.45 + q.r() * 0.3, 0.016, 0.1 + q.r() * 0.16, [0.1, 0.17, 0.06], [0.27, 0.43, 0.2], 3); }
    for (let i = 0; i < 3; i++) {
      const a = q.r() * 6.28, h = 0.62 + q.r() * 0.2, x = Math.sin(a) * 0.06, z = Math.cos(a) * 0.06, o = [x * 1.6, h, z * 1.6]; q.blade(x, z, a, h, 0.006, 0.04, [0.14, 0.24, 0.09], [0.22, 0.36, 0.14], 2);
      for (let k = 0; k < 3; k++) { q.petal(o, a + k * 2.094, 0.085, 0.03, -0.055, [0.85, 0.6, 0.12], [0.2, 0.13, 0.62]); q.petal(o, a + 1.047 + k * 2.094, 0.05, 0.024, 0.085, [0.3, 0.2, 0.6], [0.4, 0.31, 0.82]); }
    }
  },
  poppy(q: ReturnType<typeof sketch>) {
    for (let i = 0; i < 6; i++) { const a = q.r() * 6.28; q.blade(0, 0, a, 0.09 + q.r() * 0.13, 0.014, 0.1 + q.r() * 0.06, [0.12, 0.18, 0.07], [0.28, 0.4, 0.18], 2); }
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + q.r(), h = 0.32 + q.r() * 0.2, o = q.blade(0, 0, a, h, 0.004, 0.06 + q.r() * 0.08, [0.16, 0.22, 0.09], [0.24, 0.32, 0.14], 2), t = q.r() * 1.5;
      for (let k = 0; k < 4; k++) q.petal(o, t + k * 1.571, 0.052, 0.042, 0.03 + (k % 2) * 0.008, [0.1, 0.01, 0.02], [0.82, 0.075, 0.03]);
      q.ball([o[0], o[1] + 0.012, o[2]], 0.011, [0.05, 0.05, 0.03]);
    }
  },
  daisy(q: ReturnType<typeof sketch>) {
    for (let i = 0; i < 9; i++) { const a = q.r() * 6.28; q.blade(0, 0, a, 0.04 + q.r() * 0.07, 0.012, 0.1, [0.12, 0.19, 0.06], [0.24, 0.38, 0.13], 2); }
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + q.r(), o = q.blade(Math.sin(a) * 0.05, Math.cos(a) * 0.05, a, 0.14 + q.r() * 0.13, 0.003, 0.05, [0.16, 0.24, 0.09], [0.24, 0.34, 0.14], 2); for (let k = 0; k < 7; k++) q.petal(o, k * 0.8976 + a, 0.03, 0.009, 0.005, [0.9, 0.88, 0.8], [0.93, 0.92, 0.9]); q.ball([o[0], o[1] + 0.005, o[2]], 0.011, [0.88, 0.6, 0.06], 0.6); }
  },
  /** Sea pinks: a tight cushion of fine leaves under round heads. */
  thrift(q: ReturnType<typeof sketch>) {
    for (let i = 0; i < 60; i++) { const a = q.r() * 6.28, d = Math.sqrt(q.r()) * 0.1; q.blade(Math.sin(a) * d, Math.cos(a) * d, a, 0.05 + q.r() * 0.05, 0.004, 0.03 + d * 0.6, [0.1, 0.17, 0.07], [0.25, 0.38, 0.18], 2); }
    for (let i = 0; i < 12; i++) { const a = q.r() * 6.28, d = Math.sqrt(q.r()) * 0.08, k = 0.85 + q.r() * 0.3, o = q.blade(Math.sin(a) * d, Math.cos(a) * d, a, 0.12 + q.r() * 0.1, 0.003, 0.05, [0.2, 0.25, 0.1], [0.36, 0.3, 0.2], 2); q.add(new THREE.IcosahedronGeometry(0.02, 1).scale(1, 0.75, 1).translate(o[0], o[1] + 0.008, o[2]), [0.83 * k, 0.33 * k, 0.5 * k]); }
  },
  foxglove(q: ReturnType<typeof sketch>) {
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + q.r() * 0.4; q.blade(0, 0, a, 0.13 + q.r() * 0.08, 0.04, 0.2 + q.r() * 0.08, [0.12, 0.2, 0.07], [0.27, 0.4, 0.17], 3); }
    for (let i = 0; i < 2; i++) {
      const h = 0.95 + q.r() * 0.35, x = i * 0.09 - 0.04, z = i * 0.05; q.add(new THREE.CylinderGeometry(0.004, 0.011, h, 5, 1, true).translate(x, h / 2, z), [0.24, 0.32, 0.14]);
      for (let j = 0; j < 22; j++) { const t = j / 22, a = j * 2.4, y = h * (0.42 + 0.56 * t), s = 1 - t * 0.72, k = 0.9 + q.r() * 0.25; q.add(new THREE.ConeGeometry(0.021 * s, 0.062 * s, 5, 1, true).rotateX(-1.95).rotateY(a).translate(x + Math.sin(a) * 0.028 * s, y - 0.02 * s, z + Math.cos(a) * 0.028 * s), [0.62 * k, 0.24 * k, 0.6 * k]); }
    }
  },
  /** Fly agaric, as in every tale. */
  agaric(q: ReturnType<typeof sketch>) {
    const line = [[0.0, 0.158], [0.035, 0.152], [0.064, 0.134], [0.082, 0.108], [0.078, 0.1], [0.045, 0.106], [0.017, 0.11]].map(([a, b]) => new THREE.Vector2(a, b)).reverse();
    q.add(new THREE.LatheGeometry(line, 14), () => [0.7, 0.055, 0.025]); q.add(new THREE.CylinderGeometry(0.0115, 0.019, 0.112, 8, 1, true).translate(0, 0.055, 0), [0.85, 0.81, 0.7]); q.add(new THREE.CylinderGeometry(0.014, 0.03, 0.012, 9, 1, true).translate(0, 0.082, 0), [0.88, 0.84, 0.74]); q.add(new THREE.CircleGeometry(0.077, 14).rotateX(Math.PI / 2).translate(0, 0.1025, 0), [0.8, 0.76, 0.64]);
    for (let i = 0; i < 17; i++) { const d = 0.012 + 0.062 * Math.sqrt((i + 0.4) / 17), a = i * 2.4; q.ball([Math.sin(a) * d, 0.158 - 6.4 * d * d - 0.0005, Math.cos(a) * d], 0.0068, [0.92, 0.89, 0.8], 0.6); }
  },
  lily(q: ReturnType<typeof sketch>) {
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + q.r() * 0.5, d = i ? 0.24 + q.r() * 0.2 : 0.05, s = 0.11 + q.r() * 0.075, k = 0.85 + q.r() * 0.35, g = new THREE.CircleGeometry(s, 18, 0.16, 5.96).rotateX(-Math.PI / 2).rotateY(q.r() * 6.28).translate(Math.sin(a) * d, 0.006 + i * 0.0012, Math.cos(a) * d); q.add(g, [0.11 * k, 0.24 * k, 0.07 * k]); }
  },
  lotus(q: ReturnType<typeof sketch>) {
    for (const [n, len, up, t, k] of [[9, 0.105, 0.02, 0, 0.93], [8, 0.085, 0.05, 0.3, 0.97], [6, 0.055, 0.062, 0.1, 1]] as const) for (let i = 0; i < n; i++) q.petal([0, 0.018, 0], t + (i * 6.283) / n, len, 0.021, up, [0.95 * k, 0.82 * k, 0.6 * k], [0.95 * k, 0.8 * k, 0.86 * k]);
    q.ball([0, 0.035, 0], 0.017, [0.92, 0.66, 0.1]);
  },
};
type Kind = keyof typeof SHAPES;

/** Everything of one kind in squares of land, each drawn only from close enough to make it out. */
type Patch = { o: THREE.Object3D; x: number; z: number; far: number };

export async function makeWild(to: THREE.Object3D, kit: Kit, solid: (x: number, z: number, pad: number) => boolean) {
  const { fancy } = kit, rnd = kit.dice(71), patches: Patch[] = [], homes: [number, number][] = [];
  const small = groundLit(kit.sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }), 0.03, 0.6), FAR_GROUND), tall = groundLit(kit.sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), 0.07, 1.6), FAR_GROUND), still = groundLit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.42 }), FAR_GROUND);
  const scatter = (name: string, geos: THREE.BufferGeometry[], mat: THREE.Material, ms: THREE.Matrix4[], far: number, shade = false) => {
    const by = new Map<string, THREE.Matrix4[]>();
    ms.forEach((m, i) => { const k = `${i % geos.length},${Math.floor(m.elements[12] / CELL)},${Math.floor(m.elements[14] / CELL)}`; by.set(k, [...(by.get(k) ?? []), m]); });
    for (const [k, list] of by) {
      const [g, i, j] = k.split(",").map(Number), im = new THREE.InstancedMesh(geos[g], mat, list.length), c = new THREE.Color();
      list.forEach((m, n) => { im.setMatrixAt(n, m); im.setColorAt(n, c.setScalar(0.82 + rnd() * 0.34)); });
      im.receiveShadow = true; im.castShadow = shade; im.computeBoundingSphere(); im.name = name; to.add(im); patches.push({ o: im, x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, far });
    }
  };
  const stand = (x: number, z: number, s: number, y = farGround(x, z) - 0.015, tip = 0.12) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * tip, rnd() * 6.28, (rnd() - 0.5) * tip)), new THREE.Vector3(s, s * (0.88 + rnd() * 0.24), s));
  const free = (x: number, z: number, off: number) => farEdge(x, z) > 0.7 && offPath(x, z) > off && bridgeEdge(x, z) < -0.5 && shore(x, z) > 0.4 && taken(x, z) > 0.1 && !solid(x, z, 0.1);
  /** Drifts of one plant through its country: `n` in all, in groups of about `group`, `spread` metres wide. */
  const drifts = (where: Country, n: number, group: number, spread: number, off: number, size: number, more = (_x: number, _z: number) => true) => {
    const ms: THREE.Matrix4[] = [];
    for (let i = 0; i < 9000 && ms.length < n; i++) {
      const cx = -215 + rnd() * 350, cz = -265 + rnd() * 270; if (rnd() > country(where, cx, cz) * 1.3 || farEdge(cx, cz) < 1.5 || !more(cx, cz)) continue;
      const g = group * (0.5 + rnd()), w = spread * (0.6 + rnd() * 0.8); if (homes.length < 90) homes.push([cx, cz]);
      for (let j = 0; j < g && ms.length < n; j++) { const a = rnd() * 6.28, d = w * Math.pow(rnd(), 0.7), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d; if (free(x, z, off) && country(where, x, z) > 0.12) ms.push(stand(x, z, size * (0.75 + rnd() * 0.55))); }
    }
    return ms;
  };
  const shape = (k: Kind, n = 2, up?: number) => Array.from({ length: n }, (_, i) => { const q = sketch(kit.dice(80 + i * 7 + k.length)); SHAPES[k](q); return q.done(up); });
  const k = fancy ? 1 : 0.5, see = fancy ? 1 : 0.62;

  scatter("lavender", shape("lavender"), small, drifts("scrub", 900 * k, 20, 2.8, 0.5, 1.25), 74 * see); await nextFrame();
  scatter("gold", shape("gold"), small, drifts("scrub", 480 * k, 14, 3, 0.3, 1.2), 60 * see); await nextFrame();
  scatter("poppy", shape("poppy"), small, drifts("grove", 620 * k, 26, 3.4, 0.2, 1.2), 66 * see); await nextFrame();
  scatter("thrift", shape("thrift"), small, drifts("heath", 520 * k, 16, 1.7, 0.15, 1.3), 56 * see); await nextFrame();
  scatter("daisy", shape("daisy"), small, drifts("heath", 620 * k, 30, 2.6, 0.1, 1.15), 48 * see); await nextFrame();
  scatter("foxglove", shape("foxglove"), tall, drifts("blossom", 210 * k, 7, 1.8, 0.6, 1.05), 72 * see); await nextFrame();

  /* the pond */
  const bank = (n: number, from: number, to: number, size: number, clump: (a: number) => number) => {
    const ms: THREE.Matrix4[] = [];
    for (let i = 0; i < 6000 && ms.length < n; i++) {
      const u = rnd() * 6.28, r = 0.7 + rnd() * 0.7, x = POND.x + Math.sin(u) * r * POND.rx, z = POND.z + Math.cos(u) * r * POND.rz, w = shore(x, z), a = Math.atan2(x - POND.x, z - POND.z);
      if (w < from || w > to || rnd() > clump(a) || onJetty(x, z, 0.5) || Math.abs(Math.atan2(Math.sin(a - JETTY.turn), Math.cos(a - JETTY.turn))) < 0.26 || Math.hypot(x - WILLOW.x, z - WILLOW.z) < 1.8) continue; // the way to the jetty stays open
      ms.push(stand(x, z, size * (0.75 + rnd() * 0.5), farGround(x, z) - 0.04));
    }
    return ms;
  };
  scatter("reed", shape("reed"), tall, bank(150 * k + 30, -1.7, 0.7, 1, (a) => Math.max(0.03, Math.sin(2 * a + 1.2) * 1.2)), 110 * see); await nextFrame();
  scatter("iris", shape("iris"), tall, bank(150 * k + 30, -0.7, 1.5, 1.05, (a) => Math.max(0.05, Math.sin(3 * a - 0.4))), 74 * see); await nextFrame();
  {
    const pads: THREE.Matrix4[] = [], heads: THREE.Matrix4[] = [];
    for (let i = 0; i < 5000 && pads.length < (fancy ? 110 : 70); i++) { const x = POND.x + (rnd() - 0.5) * 2.2 * POND.rx, z = POND.z + (rnd() - 0.5) * 2.2 * POND.rz, w = shore(x, z); if (w > -1 || Math.sin(x * 0.8) * Math.cos(z * 0.7 + 1) < 0.1 || onJetty(x, z, 0.4)) continue; const s = 0.8 + rnd() * 0.7; pads.push(stand(x, z, s, POND.y + 0.004, 0)); if (rnd() < 0.5) heads.push(stand(x + (rnd() - 0.5) * 0.4, z + (rnd() - 0.5) * 0.4, 0.9 + rnd() * 0.5, POND.y + 0.01, 0.2)); }
    scatter("lily", shape("lily", 3, 1), still, pads, 80 * see); scatter("lotus", shape("lotus", 1), still, heads, 60 * see);
  }
  await nextFrame();

  /* the wood: ferns, what has fallen, and a ring of mushrooms */
  {
    const ferns = await loadMeshes("scan-fern", true), leaf = groundLit(new THREE.MeshStandardMaterial({ map: kit.scan("scan-fern_col", true), side: THREE.DoubleSide, roughness: 0.6, color: new THREE.Color(1.5, 1.6, 1.2) }), FAR_GROUND);
    const clear = (x: number, z: number) => Math.hypot(x - GLADE.x, z - GLADE.z) > GLADE.r + 0.8;
    const some = drifts("wood", 250 * k, 6, 3.2, 0.35, 1.05, clear).filter((m) => clear(m.elements[12], m.elements[14])); for (let i = 0; i < 44 * k; i++) { const a = rnd() * 6.28, x = POND.x + Math.sin(a) * (POND.rx + 3.6), z = POND.z + Math.cos(a) * (POND.rz + 3.6); if (free(x, z, 0.4) && country("wet", x, z) > 0.4) some.push(stand(x, z, 0.8 + rnd() * 0.4)); }
    scatter("fern", [ferns.get("r1")!, ferns.get("r0")!, ferns.get("r3")!, ferns.get("r2")!, ferns.get("r0")!, ferns.get("r3")!], leaf, some, 58 * see, true); await nextFrame();
    const dead = await loadMeshes("scan-deadwood", true), bark = (n: string) => groundLit(new THREE.MeshStandardMaterial({ map: kit.scan(n + "_col", true), normalMap: kit.scan(n + "_nrm"), roughness: 0.95 }), FAR_GROUND);
    for (const [name, mesh, at] of [["scan-log", "r0", FALLEN], ["scan-stump", "r1", STUMPS]] as const) { const g = dead.get(mesh)!, b = new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute), long = b.max.x - b.min.x > b.max.z - b.min.z;
      const ms = at.map(([x, z, turn, s]) => { const lx = Math.cos(turn), lz = -Math.sin(turn), half = name === "scan-log" ? ((long ? b.max.x - b.min.x : b.max.z - b.min.z) / 2) * s * 0.7 : 0, y = half ? (farGround(x + lx * half, z + lz * half) + farGround(x - lx * half, z - lz * half)) / 2 : farGround(x, z), tilt = half ? Math.atan2(farGround(x + lx * half, z + lz * half) - farGround(x - lx * half, z - lz * half), 2 * half) : 0;
        if (half) kit.segs.push({ ax: x + lx * half, az: z + lz * half, bx: x - lx * half, bz: z - lz * half, r: 0.35 * s }); else kit.circs.push({ x, z, r: 0.42 * s });
        return new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.06, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, tilt, "YZX")), new THREE.Vector3(s, s, s)); });
      if (!long && name === "scan-log") g.rotateY(Math.PI / 2);
      scatter(name, [g], bark(name), ms, 150 * see, true); }
    const ring: THREE.Matrix4[] = []; for (let i = 0; i < 17; i++) { const a = (i / 17) * 6.283 + (rnd() - 0.5) * 0.16, r = GLADE.r + (rnd() - 0.5) * 0.18; ring.push(stand(GLADE.x + Math.sin(a) * r, GLADE.z + Math.cos(a) * r, 0.9 + rnd() * 0.9, undefined, 0.25)); }
    const loose = drifts("wood", 34 * k + 8, 3, 0.35, 0.4, 0.8, clear); scatter("agaric", shape("agaric", 1, 0.45), still, [...ring, ...loose], 52 * see, true);
  }
  return {
    /** Where flowers grow thickest, for the butterflies. */
    homes,
    update(cam: THREE.Vector3) { for (const p of patches) p.o.visible = Math.hypot(p.x - cam.x, p.z - cam.z) < p.far * detail.plants + CELL * 0.7; },
  };
}
/** In the wood behind the house: x, z, turn, size. */
const FALLEN: [number, number, number, number][] = [[-93.5, -213.5, 0.7, 1.15], [-86, -228, 2.2, 0.95]], STUMPS: [number, number, number, number][] = [[-91, -221.5, 0.4, 1.1], [-91, -205, 2, 0.9], [-83, -231.5, 4, 1]];
