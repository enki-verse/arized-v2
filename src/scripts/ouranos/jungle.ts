/*
 * The glasshouse's jungle: fetched when somebody comes to its door and let go when they leave, so that it can be thick. Tree ferns over
 * the round bed, great split leaves and trumpet flowers that turn to whoever is near, rosettes of striped straps, ferns along every bed,
 * moss, vines that hang from the ribs and climb the uprights, and here and there a cluster of soft lights, as on Life World.
 * Built in the glasshouse's own measure: `u` across, `v` from the door inwards, the floor at `floor`.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GLASSHOUSE as G, GLASS_AISLE, GLASS_BEDS, GLASS_ROUND, GLASS_STANDS } from "./below-map";
import type { Kit } from "./kit";

const V = THREE.Vector3, TAU = Math.PI * 2;
type Pose = { p: THREE.Vector3; yaw: number; tilt: number; s: number; now: number; lift: number };

/** A leaf as a card `w` by `h`, from its stalk (y = 0) to its tip, arched over by `arch`, folded along its midrib by `fold`, twisted by `twist`. */
function card(w: number, h: number, sx: number, sy: number, arch: number, fold: number, twist = 0) {
  const g = new THREE.PlaneGeometry(w, h, sx, sy).translate(0, h / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), t = y / h, a = t * arch, r = h / Math.max(0.001, arch);
    const bx = arch > 0.01 ? Math.sin(a) * r : y, bz = arch > 0.01 ? (1 - Math.cos(a)) * r : 0, fz = fold * Math.abs(x) / (w / 2), tw = twist * t;
    p.setXYZ(i, x * Math.cos(tw), bx, -bz + fz + x * Math.sin(tw) * 0.3);
  }
  g.computeVertexNormals(); return g;
}

export function makeJungle(kit: Kit, floor: number) {
  const { fancy } = kit, rnd = kit.dice(211), group = new THREE.Group(), many = fancy ? 1 : 0.55;
  const S = fancy ? 512 : 256;

  /* the pictures of the leaves, drawn once */
  const frondPic = kit.picture(S, (c, s) => {
    c.clearRect(0, 0, s, s); const mid = s / 2, g = c.createLinearGradient(0, s, 0, 0); g.addColorStop(0, "#2f5a2a"); g.addColorStop(1, "#7fae4c"); c.fillStyle = g; c.strokeStyle = "#5c7d33";
    for (let k = 0; k < 34; k++) { const t = k / 34, y = s * (1 - t * 0.97), len = s * 0.46 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) * (1 - t * 0.35); for (const e of [-1, 1]) { c.beginPath(); c.moveTo(mid, y); c.quadraticCurveTo(mid + e * len * 0.5, y - s * 0.025, mid + e * len, y - s * 0.05); c.quadraticCurveTo(mid + e * len * 0.5, y + s * 0.006, mid, y + s * 0.012); c.fill(); } }
    c.lineWidth = s * 0.012; c.beginPath(); c.moveTo(mid, s); c.lineTo(mid, s * 0.02); c.stroke();
  });
  const bigPic = kit.picture(S, (c, s) => {
    c.clearRect(0, 0, s, s); const m = s / 2, g = c.createRadialGradient(m, s * 0.75, s * 0.05, m, s * 0.5, s * 0.6); g.addColorStop(0, "#3f7a46"); g.addColorStop(0.7, "#24563a"); g.addColorStop(1, "#1b3f35");
    c.fillStyle = g; c.beginPath(); c.moveTo(m, s * 0.98); c.bezierCurveTo(s * 0.02, s * 0.85, s * 0.02, s * 0.2, m, s * 0.02); c.bezierCurveTo(s * 0.98, s * 0.2, s * 0.98, s * 0.85, m, s * 0.98); c.fill();
    c.globalCompositeOperation = "destination-out"; // the splits and holes of an old leaf
    for (let k = 0; k < 9; k++) { const y = s * (0.18 + k * 0.08); for (const e of [-1, 1]) { c.beginPath(); c.moveTo(m + e * s * 0.5, y + s * 0.06); c.lineTo(m + e * s * (0.14 + 0.02 * (k % 3)), y); c.lineTo(m + e * s * 0.5, y + s * 0.025); c.fill(); if (k % 2) { c.beginPath(); c.ellipse(m + e * s * 0.1, y + s * 0.03, s * 0.022, s * 0.012, 0.4 * e, 0, TAU); c.fill(); } } }
    c.globalCompositeOperation = "source-atop"; c.strokeStyle = "rgba(170,220,160,0.55)"; c.lineWidth = s * 0.008; c.beginPath(); c.moveTo(m, s); c.lineTo(m, s * 0.04); c.stroke();
    c.strokeStyle = "rgba(150,200,150,0.3)"; c.lineWidth = s * 0.004; for (let k = 0; k < 12; k++) { const y = s * (0.15 + k * 0.065); for (const e of [-1, 1]) { c.beginPath(); c.moveTo(m, y + s * 0.04); c.quadraticCurveTo(m + e * s * 0.2, y, m + e * s * 0.45, y - s * 0.04); c.stroke(); } }
    c.globalCompositeOperation = "source-over";
  });
  const strapPic = kit.picture(S / 2, (c, s) => {
    c.clearRect(0, 0, s, s); const m = s / 2;
    c.beginPath(); c.moveTo(m - s * 0.32, s); c.quadraticCurveTo(m - s * 0.36, s * 0.4, m, 0); c.quadraticCurveTo(m + s * 0.36, s * 0.4, m + s * 0.32, s); c.closePath(); c.save(); c.clip();
    for (let y = 0; y < s; y += s / 22) { c.fillStyle = (y / (s / 22)) % 2 < 1 ? "#5d2f6a" : "#7e5a3a"; c.fillRect(0, y, s, s / 22 + 1); }
    const g = c.createLinearGradient(0, 0, s, 0); g.addColorStop(0, "rgba(40,90,50,0.85)"); g.addColorStop(0.5, "rgba(120,170,80,0.35)"); g.addColorStop(1, "rgba(40,90,50,0.85)"); c.fillStyle = g; c.fillRect(0, 0, s, s); c.restore();
  });
  const smallPic = kit.picture(S / 4, (c, s) => {
    c.clearRect(0, 0, s, s); c.fillStyle = "#5aa04a"; c.beginPath(); c.moveTo(s / 2, s * 0.95); c.bezierCurveTo(0, s * 0.6, s * 0.1, s * 0.05, s / 2, s * 0.25); c.bezierCurveTo(s * 0.9, s * 0.05, s, s * 0.6, s / 2, s * 0.95); c.fill();
    c.strokeStyle = "rgba(160,210,120,0.6)"; c.lineWidth = s * 0.03; c.beginPath(); c.moveTo(s / 2, s * 0.95); c.lineTo(s / 2, s * 0.3); c.stroke();
  });
  const leafMat = (map: THREE.Texture, tint: number, glow = 0.06) => new THREE.MeshStandardMaterial({ map, color: tint, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.55, emissive: new THREE.Color(tint).multiplyScalar(glow), emissiveMap: map });
  const fernM = leafMat(frondPic, 0xffffff), bigM = leafMat(bigPic, 0xffffff, 0.05), strapM = leafMat(strapPic, 0xffffff), smallM = leafMat(smallPic, 0xffffff);
  const stemM = new THREE.MeshStandardMaterial({ color: 0x5b6e34, roughness: 0.7 }), trunkM = new THREE.MeshStandardMaterial({ map: kit.scan("scan-log_col", true), color: new THREE.Color(0.9, 0.75, 0.6), roughness: 0.95 });
  const mossM = new THREE.MeshStandardMaterial({ color: 0x4f6e2c, roughness: 1 }), glowM = new THREE.MeshStandardMaterial({ color: 0xfbd2c4, emissive: new THREE.Color(1.0, 0.55, 0.45), emissiveIntensity: 0.9, roughness: 0.3, transparent: true, opacity: 0.92 });
  const trumpM = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.45, emissive: new THREE.Color(0.18, 0.05, 0.1) });

  /* where things can grow */
  const clear = (u: number, v: number, r: number) => !GLASS_STANDS.some(([a, b]) => Math.hypot(a - u, b - v) < 0.55 + r) && (v < GLASS_BEDS.v0 || Math.abs(u) > GLASS_AISLE + 0.12);
  const inBed = (): [number, number] => { const s = rnd() < 0.5 ? -1 : 1; return [s * (GLASS_AISLE + 0.2 + rnd() * (GLASS_BEDS.out - GLASS_AISLE - 0.3)), GLASS_BEDS.v0 + 0.2 + rnd() * (GLASS_BEDS.v1 - GLASS_BEDS.v0 - 0.4)]; };
  const inRound = (k = 0.9): [number, number] => { const a = rnd() * TAU, r = Math.sqrt(rnd()) * GLASS_ROUND.r * k; return [Math.sin(a) * r, GLASS_ROUND.v + Math.cos(a) * r]; };
  const soil = floor + 0.25, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new V(1, 1, 1);
  const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], shadow = false) => { if (!list.length) return null; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = shadow; im.receiveShadow = true; group.add(im); return im; };
  const place = (x: number, y: number, z: number, yaw: number, pitch: number, roll: number, s: number, sy = s) => m4.clone().compose(new V(x, y, z), q.clone().setFromEuler(e.set(pitch, yaw, roll, "YXZ")), new V(s, sy, s));
  const stems: THREE.BufferGeometry[] = [], tube = (pts: THREE.Vector3[], r0: number, r1: number, seg = 8, round = 5) => {
    const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, seg, 1, round), p = g.attributes.position, at = new V();
    for (let a = 0; a <= seg; a++) { c.getPointAt(a / seg, at); const r = r0 + (r1 - r0) * (a / seg); for (let b = 0; b <= round; b++) { const k = a * (round + 1) + b; p.setXYZ(k, at.x + (p.getX(k) - at.x) * r, at.y + (p.getY(k) - at.y) * r, at.z + (p.getZ(k) - at.z) * r); } }
    g.deleteAttribute("uv"); g.computeVertexNormals(); return g;
  };

  /* tree ferns: a crooked trunk, and a crown of long fronds arching out and down */
  const frondGeo = [0.9, 1.25, 1.6].map((arch, i) => card(0.62, 2.1, 3, fancy ? 16 : 10, arch, 0.06, (i - 1) * 0.3)), fronds: THREE.Matrix4[][] = frondGeo.map(() => []), trunks: THREE.BufferGeometry[] = [];
  const ferns: [number, number, number][] = [[0, GLASS_ROUND.v, 3.7], [-0.75, GLASS_ROUND.v + 0.55, 2.5], [0.8, GLASS_ROUND.v - 0.5, 3.0], [-3.05, 5.3, 2.7], [3.05, 1.6, 3.1], [-3.1, -0.2, 2.3], [3.1, 4.6, 2.2], [-3.2, 2.6, 3.3], [3.2, -0.6, 2.6], [2.9, 5.6, 1.8], [-2.7, -5.9, 2.4], [2.7, -6.0, 2.9]];
  for (const [u, v, h] of ferns) {
    const lean = new V((rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5), top = new V(u, soil + h, v).add(lean);
    trunks.push(tube([new V(u, soil - 0.1, v), new V(u + lean.x * 0.3, soil + h * 0.4, v + lean.z * 0.3), new V(u + lean.x * 0.75, soil + h * 0.8, v + lean.z * 0.75), top], 0.16, 0.11, 10, 9));
    const n = Math.round((14 + rnd() * 6) * (fancy ? 1 : 0.7));
    for (let k = 0; k < n; k++) { const yaw = (k / n) * TAU + rnd() * 0.3, pitch = -0.35 - rnd() * 0.55, s = 0.75 + rnd() * 0.45; fronds[k % 3].push(place(top.x, top.y, top.z, yaw, pitch, 0, s)); }
    for (let k = 0; k < 5; k++) fronds[1].push(place(top.x, top.y + 0.05, top.z, rnd() * TAU, 0.1 + rnd() * 0.25, 0, 0.35 + rnd() * 0.2)); // young fronds standing up
  }
  frondGeo.forEach((g, i) => instanced(g, fernM, fronds[i], fancy));
  const trunk = new THREE.Mesh(mergeGeometries(trunks)!, trunkM); trunk.castShadow = trunk.receiveShadow = true; group.add(trunk);

  /* ferns along every bed, low and thick */
  const lowFern = card(0.38, 0.9, 2, fancy ? 8 : 5, 1.3, 0.04), lows: THREE.Matrix4[] = [];
  for (let i = 0; i < 130 * many; i++) { const [u, v] = rnd() < 0.8 ? inBed() : inRound(); if (!clear(u, v, 0.1)) continue; const n = 7 + Math.floor(rnd() * 5); for (let k = 0; k < n; k++) lows.push(place(u, soil, v, (k / n) * TAU + rnd() * 0.4, -0.2 - rnd() * 0.5, 0, 0.6 + rnd() * 0.6)); }
  instanced(lowFern, fernM, lows);

  /* rosettes of striped straps */
  const strapGeo = [card(0.13, 0.75, 1, fancy ? 7 : 4, 1.1, 0.03, 0.2), card(0.16, 1.05, 1, fancy ? 9 : 5, 1.6, 0.04, -0.25)], straps: THREE.Matrix4[][] = [[], []];
  for (let i = 0; i < 50 * many; i++) { const [u, v] = inBed(); if (!clear(u, v, 0.2)) continue; const n = 14 + Math.floor(rnd() * 10), s = 0.7 + rnd() * 0.6; for (let k = 0; k < n; k++) { const ring = k / n; straps[k % 2].push(place(u, soil, v, ring * TAU * 2.6 + rnd() * 0.2, -0.05 - ring * 0.9, 0, s * (1 - ring * 0.35))); } }
  strapGeo.forEach((g, i) => instanced(g, strapM, straps[i]));

  /* moss over the soil, and on the stones of the round bed */
  const mounds: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 140 * many; i++) { const [u, v] = rnd() < 0.75 ? inBed() : inRound(1); mounds.push(new THREE.SphereGeometry(0.12 + rnd() * 0.22, 7, 4, 0, TAU, 0, Math.PI / 2).scale(1.4, 0.35 + rnd() * 0.3, 1.1).rotateY(rnd() * 3).translate(u, soil - 0.03, v)); }
  { const m = new THREE.Mesh(mergeGeometries(mounds.map((g) => { g.deleteAttribute("uv"); return g; }))!, mossM); m.receiveShadow = true; group.add(m); }

  /* great split leaves on long stalks, and trumpet flowers: both turn to whoever is near */
  const bigGeo = card(0.75, 0.95, fancy ? 6 : 4, fancy ? 9 : 6, 0.55, 0.12), bigs: Pose[] = [];
  for (let i = 0; i < 30 * many; i++) {
    const [u, v] = i % 4 === 3 ? inRound(0.8) : inBed(); if (!clear(u, v, 0.35)) continue;
    const n = 5 + Math.floor(rnd() * 4), face = rnd() * TAU;
    for (let k = 0; k < n; k++) {
      const a = face + (k / n) * TAU * 0.8, reach = 0.35 + rnd() * 0.5, h = 0.6 + rnd() * 1.9, tip = new V(u + Math.sin(a) * reach, soil + h, v + Math.cos(a) * reach);
      stems.push(tube([new V(u, soil, v), new V(u + Math.sin(a) * reach * 0.3, soil + h * 0.6, v + Math.cos(a) * reach * 0.3), tip], 0.022, 0.014, 8, 5));
      bigs.push({ p: tip, yaw: a, tilt: -0.9 - rnd() * 0.4, s: 0.8 + rnd() * 1.0, now: a, lift: 0 });
    }
  }
  const bigIm = instanced(bigGeo, bigM, bigs.map((b) => place(b.p.x, b.p.y, b.p.z, b.yaw, b.tilt, 0, b.s)), fancy)!;
  bigIm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); // these move, so a phone keeps its own copy of where they are
  // a trumpet: six petals curling back from a long throat, white at the heart and violet at the lip
  const trumpGeo = (() => {
    const parts: THREE.BufferGeometry[] = [], cream = new THREE.Color(0.98, 0.93, 0.86), lip = new THREE.Color(0.62, 0.3, 0.72), deep = new THREE.Color(0.55, 0.74, 0.42);
    const throat = new THREE.LatheGeometry([[0.012, 0], [0.03, 0.05], [0.05, 0.14], [0.09, 0.22]].map(([a, b]) => new THREE.Vector2(a, b)), 12); throat.rotateX(Math.PI / 2); parts.push(throat);
    for (let k = 0; k < 6; k++) { const p = card(0.1, 0.16, 2, 5, -1.6, 0.02).rotateX(Math.PI / 2).translate(0, 0, 0.2); p.rotateZ((k / 6) * TAU); const a = p.attributes.position; const r = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { r.set(a.getX(i), a.getY(i), a.getZ(i)); const out = Math.hypot(r.x, r.y); r.x *= 1 + out * 2.2; r.y *= 1 + out * 2.2; a.setXYZ(i, r.x, r.y, r.z); } p.computeVertexNormals(); parts.push(p); }
    const g = mergeGeometries(parts.map((x) => { x = x.index ? x.toNonIndexed() : x; x.deleteAttribute("uv"); return x; }))!, a = g.attributes.position, col = new Float32Array(a.count * 3), c = new THREE.Color();
    for (let i = 0; i < a.count; i++) { const t = Math.min(1, Math.max(0, a.getZ(i) / 0.36)); c.copy(deep).lerp(cream, Math.min(1, t * 2.4)).lerp(lip, Math.max(0, t - 0.55) * 2.2); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g;
  })(), trumps: Pose[] = [];
  for (let i = 0; i < 20 * many; i++) {
    const [u, v] = inBed(); if (!clear(u, v, 0.2)) continue;
    for (let k = 0; k < 2 + Math.floor(rnd() * 4); k++) { const a = rnd() * TAU, h = 0.9 + rnd() * 1.1, tip = new V(u + Math.sin(a) * 0.25, soil + h, v + Math.cos(a) * 0.25); stems.push(tube([new V(u, soil, v), new V(u + Math.sin(a) * 0.1, soil + h * 0.55, v + Math.cos(a) * 0.1), tip], 0.016, 0.01, 8, 4)); trumps.push({ p: tip, yaw: a, tilt: 0.2 + rnd() * 0.4, s: 0.9 + rnd() * 0.6, now: a, lift: 0 }); }
  }
  const trumpIm = instanced(trumpGeo, trumpM, trumps.map((b) => place(b.p.x, b.p.y, b.p.z, b.yaw, -b.tilt, 0, b.s)))!;
  trumpIm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  /* vines: hanging from the ribs of the roof, and climbing the uprights */
  const small = card(0.11, 0.12, 1, 1, 0, 0.01), hang: THREE.Matrix4[] = [], W = G.w / 2, D = G.d / 2, roofAt = (u: number) => G.eave + (G.ridge - G.eave) * Math.sqrt(Math.max(0, 1 - (u / W) ** 2));
  for (let i = 0; i < 44 * many; i++) {
    const u = (rnd() - 0.5) * (G.w - 1.4), v = -D + 0.6 + rnd() * (G.d - 1.2), top = roofAt(u) - 0.05, long = 0.8 + rnd() * rnd() * (top - floor - 2.3), pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push(new V(u + Math.sin(t * 5 + i) * 0.08, top - long * t, v + Math.cos(t * 4 + i) * 0.08)); }
    stems.push(tube(pts, 0.012, 0.006, 10, 4)); const c = new THREE.CatmullRomCurve3(pts), at = new V();
    for (let k = 0; k < 26 * long; k++) { c.getPointAt(rnd(), at); hang.push(place(at.x + (rnd() - 0.5) * 0.1, at.y, at.z + (rnd() - 0.5) * 0.1, rnd() * TAU, -0.6 + rnd() * 1.2, rnd() - 0.5, 1.1 + rnd() * 1.0)); }
  }
  for (let i = 0; i <= 13; i++) for (const s of [-1, 1]) { // up the iron, with leaves crowding as it goes
    if (rnd() < 0.25) continue; const v = -D + (i / 13) * G.d, x = s * (W - 0.06), h = G.sill + 0.4 + rnd() * (G.eave - G.sill), pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(new V(x - s * 0.05, soil + t * h, v + Math.sin(t * 9) * 0.06)); } stems.push(tube(pts, 0.012, 0.007, 12, 4));
    for (let k = 0; k < 40 * h * many; k++) { const t = rnd() ** 0.7; hang.push(place(x - s * 0.1, soil + t * h, v + (rnd() - 0.5) * 0.3, -s * Math.PI / 2 + (rnd() - 0.5) * 1.2, (rnd() - 0.5) * 0.8, 0, 0.8 + rnd() * 0.6)); }
  }
  instanced(small, smallM, hang);
  { const m = new THREE.Mesh(mergeGeometries(stems)!, stemM); m.receiveShadow = true; group.add(m); }

  /* clusters of soft lights among the leaves */
  const bulbs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14 * many; i++) { const [u, v] = rnd() < 0.7 ? inBed() : inRound(); if (!clear(u, v, 0.1)) continue; const h = 0.5 + rnd() * 1.5; for (let k = 0; k < 5 + Math.floor(rnd() * 5); k++) { const a = rnd() * TAU, r = rnd() * 0.18, y = soil + h + (rnd() - 0.5) * 0.3; bulbs.push(new THREE.SphereGeometry(0.03 + rnd() * 0.035, 8, 6).scale(1, 1.3, 1).translate(u + Math.sin(a) * r, y, v + Math.cos(a) * r)); } stems.push(tube([new V(u, soil, v), new V(u, soil + h, v)], 0.01, 0.008, 2, 4)); }
  group.add(new THREE.Mesh(mergeGeometries(bulbs.map((g) => { g.deleteAttribute("uv"); return g; }))!, glowM));

  /* turning: each leaf and flower eases round towards whoever stands near, and back again when they go */
  const eye = new V();
  const turn = (list: Pose[], im: THREE.InstancedMesh, near: number, k: number, face: (b: Pose, d: number) => [number, number]) => {
    let moved = false;
    list.forEach((b, i) => {
      const dx = eye.x - b.p.x, dz = eye.z - b.p.z, d = Math.hypot(dx, dz), w = 1 - THREE.MathUtils.smoothstep(d, 2, near), want = w > 0 ? Math.atan2(dx, dz) : b.yaw, diff = Math.atan2(Math.sin(want - b.now), Math.cos(want - b.now)) * (w > 0 ? Math.min(1, w * 1.4) : 1);
      const lift = b.lift + ((w > 0 ? w : 0) - b.lift) * k; if (Math.abs(diff) < 0.002 && Math.abs(lift - b.lift) < 0.002) return;
      b.now += diff * k; b.lift = lift; const [yaw, pitch] = face(b, d); im.setMatrixAt(i, place(b.p.x, b.p.y, b.p.z, yaw, pitch, 0, b.s)); moved = true;
    });
    if (moved) im.instanceMatrix.needsUpdate = true;
  };
  return {
    group,
    update(dt: number, camLocal: THREE.Vector3) {
      eye.copy(camLocal); const k = 1 - Math.exp(-dt * (kit.calm() ? 0.7 : 1.8));
      turn(bigs, bigIm, 6.5, k, (b) => [b.now, b.tilt * (1 - b.lift * 0.75)]); // the blade lifts from its droop to face them
      turn(trumps, trumpIm, 6, k, (b) => [b.now, -b.tilt * (1 - b.lift) - b.lift * Math.atan2(eye.y - b.p.y, Math.hypot(eye.x - b.p.x, eye.z - b.p.z)) * 0.8]); // and the flowers look up at them
    },
    wipe() { group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); for (const t of [frondPic, bigPic, strapPic, smallPic]) t.dispose(); group.removeFromParent(); },
  };
}
