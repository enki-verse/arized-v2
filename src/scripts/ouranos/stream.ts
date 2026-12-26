/*
 * The pond's stream: a few metres of running water under a small bridge, and then over the rim of the land, where it falls until it is
 * cloud. Roots hang from the rock here and there all along the rim.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FAR_GROUND, groundLit } from "./baked";
import { farGround, land, MID, shore } from "./far-map";
import { fallSkin, type Mirror, sheet, waterSkin } from "./flow";
import { onSpan, SPAN, spanTop, STREAM } from "./garden-map";
import type { Kit } from "./kit";

export function makeStream(to: THREE.Object3D, kit: Kit, mirror: Mirror) {
  const { fancy } = kit, V = THREE.Vector3;
  /* the water, as a ribbon wide enough for its banks to come up through it. It leaves the pond little by little, and bends over the rim */
  const { all, way } = course(), end = all[all.length - 1], P: number[] = [], D: number[] = [], R: number[] = [], A: number[] = [], I: number[] = [], NU = 14, over = 9, S = THREE.MathUtils.smoothstep, rows = [...all.map((c) => ({ c, out: 0 }))];
  for (let i = 1; i <= over; i++) { const u = (i / over) * 0.95; rows.push({ c: new V(end.x + way.x * u, end.y - bend(u), end.z + way.z * u), out: u }); }
  let run = 0;
  rows.forEach(({ c, out }, j) => {
    if (j) run += c.distanceTo(rows[j - 1].c); const a = rows[Math.max(0, j - 1)].c, b = rows[Math.min(rows.length - 1, j + 1)].c, l = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.z - a.z) / l, uz = -(b.x - a.x) / l, lip = end.distanceTo(c) * (out ? -1 : 1), W = LIP + (1.3 - LIP) * S(lip, 0.1, 1.7), wet = shore(c.x, c.z);
    for (let i = 0; i <= NU; i++) {
      const u = ((i / NU) * 2 - 1) * W, x = c.x + ux * u, z = c.z + uz * u, thin = 1 - S(lip, 0.1, 0.9); P.push(x, c.y, z); D.push((c.y - farGround(x, z)) * (1 - thin) + (0.11 * (1 - (u / W) ** 4) + 0.012) * thin); R.push(run); A.push(S(wet, -2, -0.3) * (1 - S(out, 0.35, 0.95)), 1 - S(wet, -0.6, 2.6));
      if (i < NU && j + 1 < rows.length) { const k = j * (NU + 1) + i; I.push(k, k + NU + 1, k + 1, k + 1, k + NU + 1, k + NU + 2); }
    }
  });
  const g = new THREE.BufferGeometry(); for (const [name, list, n] of [["position", P, 3], ["depth", D, 1], ["run", R, 1], ["part", A, 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n)); g.setIndex(I);
  const water = new THREE.Mesh(g, waterSkin(kit, mirror, { pace: 1.5 })); water.renderOrder = 1; to.add(water);

  /* over the rim: a thin sheet, then strands, then mist */
  const across = new V(way.z, 0, -way.x), deep = 46, falls: THREE.Mesh[] = [];
  const line = (lift: number, n: number) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 0.08 + 0.87 * Math.min(1, t * 9), y = t * 9 < 1 ? bend(u) : bend(0.95) + (deep - 1) * ((t - 1 / 9) / (8 / 9)) ** 1.35, x = u + 1.5 * Math.max(0, t - 1 / 9); return new V(end.x + way.x * x, end.y + lift - y, end.z + way.z * x); });
  for (const [lift, w0, w1, k] of [[0.012, LIP * 0.96, 2.4, 0], [0.04, LIP * 0.8, 3.4, 1]] as const) { const m = new THREE.Mesh(sheet(line(lift, 54), across, (t) => w0 * (1 - 0.25 * S(t, 0, 0.12)) + (w1 - w0) * t ** 1.3, (t) => (1 - t) ** (k ? 1.1 : 0.8) * (k ? 0.75 : 1), 10, 0.35), fallSkin({ pace: 7.5 + k, fine: 1.6 + k * 0.7, soft: 0.8 + k * 0.5 })); m.renderOrder = 2 + k; to.add(m); falls.push(m); }
  // the mist it becomes: soft round clouds that drift down and spread
  const puff = kit.picture(128, (c, S) => { c.clearRect(0, 0, S, S); const r = kit.dice(8); for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = r() * S * 0.24, s = S * (0.12 + r() * 0.14), x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, q = c.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, "rgba(255,255,255,0.16)"); q.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = q; c.fillRect(0, 0, S, S); } });
  const n = fancy ? 16 : 9, mist = Array.from({ length: n }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: 0xf4f1ee, transparent: true, depthWrite: false, opacity: 0, rotation: i * 1.7 })); s.renderOrder = 4; to.add(s); return s; });

  to.add(kit.shadowed(bridge(kit)));
  to.add(roots(kit, end));
  return {
    /** Where it can be heard: at the lip. */
    lip: { x: end.x - way.x * 1.5, z: end.z - way.z * 1.5 },
    update(t: number, cam: THREE.Vector3) {
      const near = Math.hypot(cam.x - end.x, cam.z - end.z), seen = near < 260; for (const f of falls) f.visible = seen; for (const m of mist) m.visible = seen; if (!seen) return;
      mist.forEach((m, i) => { const u = (t * 0.045 + i / n) % 1, d = 24 + u * 30, a = i * 2.4; m.position.set(end.x + way.x * (2 + u * 5) + Math.sin(a + t * 0.05) * (1 + u * 4), end.y - d, end.z + way.z * (2 + u * 5) + Math.cos(a) * (1 + u * 3)); m.scale.setScalar(6 + u * 17); (m.material as THREE.SpriteMaterial).opacity = 0.6 * Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 1.3; });
    },
  };
}

/** How far the water has dropped, so far beyond the rim. */
const bend = (u: number) => 0.75 * u * u + 0.45 * u ** 4, LIP = 0.66;
/** The middle of the stream from the pond to the rim, and the way it goes over. */
function course() {
  const V = THREE.Vector3, mid = new THREE.CatmullRomCurve3(STREAM.map(({ p, y }) => new V(p[0], y, p[1])), false, "centripetal"), all: THREE.Vector3[] = [];
  const rim = land.rim.map((p) => [p.x + MID.x, p.z + MID.z]).filter(([x, z]) => Math.hypot(x - 33, z + 172) < 6), beyond = (p: THREE.Vector3) => rim.some(([ax, az], i) => { const n = rim[i + 1]; if (!n) return false; const [bx, bz] = n, u = bx - ax, v = bz - az, t = ((p.x - ax) * u + (p.z - az) * v) / (u * u + v * v); return t >= 0 && t <= 1 && (p.x - ax) * v - (p.z - az) * u > 0; });
  for (const p of mid.getSpacedPoints(90)) { if (all.length > 60 && beyond(p)) break; all.push(p); }
  const e = all[all.length - 1], b = all[all.length - 5]; return { all, way: new V(e.x - b.x, 0, e.z - b.z).normalize() };
}

/** Stones that the water has rolled to its banks, and the larger ones that hold it at the rim. */
export function streamStones(kit: Kit, ms: THREE.Matrix4[], cs: THREE.Color[]) {
  const rnd = kit.dice(191), { all, way } = course(), end = all[all.length - 1], put = (x: number, y: number, z: number, s: number, flat = 0.75) => {
    ms.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.5, rnd() * 6.28, (rnd() - 0.5) * 0.5)), new THREE.Vector3(s, s * flat, s))); cs.push(ms.length % 3 === 0 ? new THREE.Color(1.15, 1.1, 1.05).multiplyScalar(0.7 + rnd() * 0.4) : new THREE.Color(1.5, 1.6, 1.7).multiplyScalar(0.75 + rnd() * 0.45)); // the scans differ in colour: brought closer together
  };
  for (let j = 14; j < all.length - 5; j++) for (const e of [-1, 1]) {
    const c = all[j], a = all[j - 1], l = Math.hypot(c.x - a.x, c.z - a.z), ux = (c.z - a.z) / l, uz = -(c.x - a.x) / l, few = Math.sin(j * 0.55 + e * 1.9) + 0.45 * Math.sin(j * 1.7 + e); if (shore(c.x, c.z) < 0.3 || rnd() > 0.34 + 0.4 * few) continue;
    for (let k = 0; k < 1 + rnd() * 2.2; k++) { const s = 0.05 + rnd() ** 2 * 0.2, o = e * (0.86 + rnd() * 0.42 + s * 0.3), x = c.x + ux * o + (rnd() - 0.5) * 0.3, z = c.z + uz * o + (rnd() - 0.5) * 0.3, [v, u] = onSpan(x, z); if (Math.abs(v) < SPAN.long && Math.abs(u) < SPAN.half + 0.15) continue; put(x, farGround(x, z) + s * 0.12, z, s); }
    if (rnd() < 0.14) { const o = (rnd() - 0.5) * 1.1, s = 0.13 + rnd() * 0.1; put(c.x + ux * o, c.y - s * 0.35, c.z + uz * o, s, 0.7); } // one that parts the water
  }
  const at = (s: number, o: number, y: number, k: number, flat = 0.8) => put(end.x + way.x * s + way.z * o, end.y + y, end.z + way.z * s - way.x * o, k, flat);
  for (const [s, o, y, k, f] of [[-0.1, 1.12, 0.1, 0.5, 0.9], [-0.05, -1.14, 0.06, 0.56, 0.85], [-0.85, 1.32, 0.14, 0.38], [-0.9, -1.3, 0.12, 0.33], [0.2, 1.62, -0.12, 0.42], [0.15, -1.7, -0.1, 0.46], [-1.5, 1.4, 0.1, 0.22], [-1.55, -1.42, 0.1, 0.26], [0.02, 0.34, -0.36, 0.42, 0.62], [0.02, -0.36, -0.37, 0.44, 0.6], [0.14, 0, -0.5, 0.46, 0.7], [0.12, 0.85, -0.6, 0.5], [0.12, -0.85, -0.62, 0.5]] as [number, number, number, number, number?][]) at(s, o, y, k, f);
}

/** A little bridge of dressed stone: an arch set askew, as the water goes, courses of paving over it and a kerb on either side. */
function bridge(kit: Kit) {
  const { long: L, half: H, y: y0 } = SPAN, g = new THREE.Group(), rnd = kit.dice(91), { stone, whitewash } = kit.mats, add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.Mesh(geo, m); g.add(q); return q; }, top = (v: number) => spanTop(v) - y0;
  g.position.set(SPAN.x, y0, SPAN.z); g.rotation.y = SPAN.turn; g.userData.area = "garden"; // x across the walk, z along it, y from the top at either end
  { const c = Math.cos(SPAN.turn), n = Math.sin(SPAN.turn); for (const e of [-1, 1]) { const o = e * (H + 0.02), at = (v: number) => [SPAN.x + o * c + v * n, SPAN.z - o * n + v * c]; const [a, b] = [at(-L), at(L)]; kit.segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r: 0.06 }); } } // nobody steps off it into the stream, or climbs up from it
  const R = 1.42, foot = -0.62, rise = 0.74, skew = 0.52, mid = -0.05, arc = (a: number, k = 1): [number, number] => [Math.cos(a) * R * k, foot + Math.sin(a) * rise * (k + (k - 1) * 0.6)], N = 11;
  for (const e of [-1, 1]) { // each face: a wall with the arch left out, and the arch stones proud of it
    const s = new THREE.Shape(), c = mid + e * H * skew; s.moveTo(-L, -1.3); for (let i = 0; i <= 14; i++) { const v = -L + (i / 14) * 2 * L; s.lineTo(v, top(v) - 0.03); } s.lineTo(L, -1.3); s.lineTo(c + R, -1.3); for (let i = 0; i <= 20; i++) { const [v, y] = arc((i / 20) * Math.PI); s.lineTo(c + v, y); } s.lineTo(c - R, -1.3); s.closePath();
    add(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(e * (H - 0.1) + 0.1, 0, 0), whitewash);
    for (let i = 0; i < N; i++) { const q = new THREE.Shape(), a0 = (i / N) * Math.PI + 0.012, a1 = ((i + 1) / N) * Math.PI - 0.012, tall = i === (N - 1) / 2 ? 1.23 : 1.17; for (let k = 0; k <= 3; k++) { const [v, y] = arc(a0 + ((a1 - a0) * k) / 3); q[k ? "lineTo" : "moveTo"](c + v, y); } for (let k = 3; k >= 0; k--) { const [v, y] = arc(a0 + ((a1 - a0) * k) / 3, tall); q.lineTo(c + v, Math.min(y, top(c + v) - 0.05)); } q.closePath(); add(new THREE.ExtrudeGeometry(q, { depth: 0.27, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).rotateY(-Math.PI / 2).translate(e * (H - 0.095) + 0.135, 0, 0), stone); }
    for (let v = -L - 0.02; v < L - 0.1; ) { const l = Math.min(0.5 + rnd() * 0.22, L + 0.02 - v), m = v + l / 2, b = add(new THREE.BoxGeometry(0.2 + rnd() * 0.02, 0.2, l - 0.018), stone); b.position.set(e * (H - 0.03), top(m) + 0.055, m); b.rotation.x = Math.atan2(2 * SPAN.rise * m, L * L); v += l; } // the kerb
  }
  { // the vault, seen from the water
    const P: number[] = [], U: number[] = [], I: number[] = [], n = 20; for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { const [v, y] = arc((i / n) * Math.PI), x = e * (H - 0.1); P.push(x, y, mid + (x * skew) + v); U.push(x, i / 5); if (i < n && e < 0) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
    const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); q.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); q.setIndex([...I, ...I.flatMap((_, i) => (i % 3 ? [] : [I[i], I[i + 2], I[i + 1]]))]); q.computeVertexNormals(); add(q.toNonIndexed(), whitewash).geometry.computeVertexNormals();
  }
  const D = 0.55, rows = Math.round((2 * L) / D), d = (2 * L) / rows, wide = 2 * (H - 0.13); // its paving, in the walk's own courses
  for (let j = 0; j < rows; j++) { const v = -L + (j + 0.5) * d; let x = -wide / 2; for (const w of j % 2 ? [wide / 6, wide / 3, wide / 3, wide / 6] : [wide / 3, wide / 3, wide / 3]) { const b = add(new THREE.BoxGeometry(w - 0.022, 0.12, d - 0.02 + 0.01), stone); b.position.set(x + w / 2, top(v) - 0.06 + (rnd() - 0.5) * 0.008, v); b.rotation.x = Math.atan2(2 * SPAN.rise * v, L * L); x += w; } }
  return g;
}

/** Old roots that have come out through the rock and hang in the air. */
function roots(kit: Kit, by: THREE.Vector3) {
  const rnd = kit.dice(92), list: THREE.BufferGeometry[] = [], h = (x: number, z: number) => farGround(x + MID.x, z + MID.z), n = kit.fancy ? 100 : 52;
  for (let i = 0; i < n; i++) {
    const { x, z } = land.rim[Math.floor(rnd() * land.rim.length)];
    const down = 0.95 + rnd() * rnd() * 5, { at, out } = land.cliff(h, x, z, down); if (Math.hypot(at.x + MID.x - by.x, at.z + MID.z - by.z) < 4) continue;
    const long = 1.8 + rnd() * rnd() * 9, thick = 0.028 + rnd() * rnd() * 0.07 + long * 0.005, side = new THREE.Vector3(out.z, 0, -out.x).normalize(), sway = (rnd() - 0.5) * 1.6, pts = [at.clone().addScaledVector(out, -1.7).setY(at.y + 0.5), at.clone().addScaledVector(out, -0.7).setY(at.y + 0.25)];
    for (let k = 0; k < 7; k++) { const t = k / 6; pts.push(at.clone().addScaledVector(out, 0.12 + 0.55 * Math.min(1, t * 2.5) + (rnd() - 0.5) * 0.25 * t).addScaledVector(side, sway * t + (rnd() - 0.5) * 0.3).setY(at.y - long * t ** 1.15)); }
    const c = new THREE.CatmullRomCurve3(pts), seg = kit.fancy ? 18 : 11, round = 5, g = new THREE.TubeGeometry(c, seg, 1, round), p = g.attributes.position, q = new THREE.Vector3(), col = new Float32Array(p.count * 3), l = 0.7 + rnd() * 0.5;
    for (let a = 0; a <= seg; a++) { c.getPointAt(a / seg, q); const r = thick * Math.min(1, 0.3 + (a / seg) * 4) * (1 - 0.88 * (a / seg) ** 0.8) * (1 + 0.18 * Math.sin(a * 2.3 + i)); for (let b = 0; b <= round; b++) { const k = a * (round + 1) + b; p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); col.set([0.23 * l, 0.165 * l, 0.105 * l], k * 3); } }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.deleteAttribute("uv"); list.push(g);
  }
  const m = new THREE.Mesh(mergeGeometries(list)!, groundLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), FAR_GROUND)); m.position.set(MID.x, 0, MID.z); m.castShadow = m.receiveShadow = true; return m;
}
