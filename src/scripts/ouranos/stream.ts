/*
 * The pond's stream: a few metres of running water under the paved walk, and then over the rim of the land, where it falls until it is
 * cloud. Roots hang from the rock on either side of it, and here and there all along the rim.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FAR_GROUND, groundLit } from "./baked";
import { farEdge, farGround, land, MID } from "./far-map";
import { fallSkin, type Mirror, sheet, waterSkin } from "./flow";
import { SLABS, STREAM } from "./garden-map";
import type { Kit } from "./kit";

export function makeStream(to: THREE.Object3D, kit: Kit, mirror: Mirror) {
  const { fancy } = kit, V = THREE.Vector3;
  /* the water, as a ribbon wide enough for its banks to come up through it */
  const mid = new THREE.CatmullRomCurve3(STREAM.map(({ p, y }) => new V(p[0], y, p[1])), false, "centripetal"), all = mid.getSpacedPoints(60).filter((p) => farEdge(p.x, p.z) > -0.55), P: number[] = [], D: number[] = [], R: number[] = [], I: number[] = [], NU = 8, W = 1.25;
  let run = 0;
  all.forEach((c, j) => {
    if (j) run += c.distanceTo(all[j - 1]); const a = all[Math.max(0, j - 1)], b = all[Math.min(all.length - 1, j + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.z - a.z) / l, uz = -(b.x - a.x) / l, lip = farEdge(c.x, c.z);
    for (let i = 0; i <= NU; i++) { const u = ((i / NU) * 2 - 1) * W, x = c.x + ux * u, z = c.z + uz * u, y = c.y - 0.12 * Math.max(0, 0.4 - lip) ** 2; P.push(x, y, z); D.push(lip < 0.6 ? 0.12 * (1 - (u / W) ** 2) + 0.02 : y - farGround(x, z)); R.push(run); if (i < NU && j + 1 < all.length) { const k = j * (NU + 1) + i; I.push(k, k + NU + 1, k + 1, k + 1, k + NU + 1, k + NU + 2); } }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("depth", new THREE.Float32BufferAttribute(D, 1)); g.setAttribute("run", new THREE.Float32BufferAttribute(R, 1)); g.setIndex(I);
  const water = new THREE.Mesh(g, waterSkin(kit, mirror, { pace: 1.7 })); water.renderOrder = 1; to.add(water);

  /* over the rim: a thin sheet, then strands, then mist */
  const end = all[all.length - 1], before = all[all.length - 4], way = new V(end.x - before.x, 0, end.z - before.z).normalize(), across = new V(way.z, 0, -way.x), deep = 46, falls: THREE.Mesh[] = [];
  const line = (out: number, n: number) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, y = deep * t * t * 0.55 + deep * 0.45 * t, x = out * Math.sqrt(Math.min(1, t * 9)) + 1.6 * t; return new V(end.x + way.x * x, end.y - 0.03 - y, end.z + way.z * x); });
  for (const [out, w0, w1, k] of [[0.75, 0.8, 2.6, 0], [0.95, 0.6, 3.6, 1]] as const) { const m = new THREE.Mesh(sheet(line(out, 40), across, (t) => w0 + (w1 - w0) * t ** 1.2, (t) => (1 - t) ** (k ? 1.1 : 0.8) * (k ? 0.75 : 1), 8, 0.35), fallSkin({ pace: 7.5 + k, fine: 1.6 + k * 0.7 })); m.renderOrder = 2 + k; to.add(m); falls.push(m); }
  // the mist it becomes: soft round clouds that drift down and spread
  const puff = kit.picture(128, (c, S) => { c.clearRect(0, 0, S, S); const r = kit.dice(8); for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = r() * S * 0.24, s = S * (0.12 + r() * 0.14), x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, q = c.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, "rgba(255,255,255,0.16)"); q.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = q; c.fillRect(0, 0, S, S); } });
  const n = fancy ? 16 : 9, mist = Array.from({ length: n }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: 0xf4f1ee, transparent: true, depthWrite: false, opacity: 0, rotation: i * 1.7 })); s.renderOrder = 4; to.add(s); return s; });

  /* three long stones for the walk */
  const rnd = kit.dice(91), slabs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) { const w = (2 * SLABS.half) / 3 - 0.035, l = 2 * SLABS.long - rnd() * 0.3, b = new THREE.BoxGeometry(w, 0.24, l, 3, 1, 8), p = b.attributes.position; for (let k = 0; k < p.count; k++) { const e = Math.sin(p.getZ(k) * 3 + i * 2) * 0.02; p.setX(k, p.getX(k) + e); p.setY(k, p.getY(k) + 0.012 * Math.sin(p.getZ(k) * 2.1 + i) * (p.getY(k) > 0 ? 1 : 2)); } b.translate((i - 1) * ((2 * SLABS.half) / 3), -0.12, (rnd() - 0.5) * 0.25); slabs.push(b); }
  const s = new THREE.Mesh(mergeGeometries(slabs)!, kit.mats.stone); s.geometry.computeVertexNormals(); s.position.set(SLABS.x, SLABS.y, SLABS.z); s.rotation.y = SLABS.turn; s.userData.area = "garden"; to.add(kit.shadowed(s));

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

/** Old roots that have come out through the rock and hang in the air. */
function roots(kit: Kit, by: THREE.Vector3) {
  const rnd = kit.dice(92), list: THREE.BufferGeometry[] = [], h = (x: number, z: number) => farGround(x + MID.x, z + MID.z), n = kit.fancy ? 120 : 64;
  for (let i = 0; i < n; i++) {
    let x: number, z: number;
    if (i < n * 0.4) { x = by.x - MID.x + (rnd() - 0.5) * 17; z = by.z - MID.z + (rnd() - 0.5) * 8; } else { const p = land.rim[Math.floor(rnd() * land.rim.length)]; x = p.x; z = p.z; }
    const down = 0.95 + rnd() * rnd() * 5, { at, out } = land.cliff(h, x, z, down); if (Math.hypot(at.x + MID.x - by.x, at.z + MID.z - by.z) < 1) continue;
    const long = 1.8 + rnd() * rnd() * 9, thick = 0.035 + rnd() * 0.075 + long * 0.006, side = new THREE.Vector3(out.z, 0, -out.x).normalize(), sway = (rnd() - 0.5) * 1.6, pts = [at.clone().addScaledVector(out, -0.5)];
    for (let k = 0; k < 7; k++) { const t = k / 6; pts.push(at.clone().addScaledVector(out, 0.12 + 0.55 * Math.min(1, t * 2.5) + (rnd() - 0.5) * 0.25 * t).addScaledVector(side, sway * t + (rnd() - 0.5) * 0.3).setY(at.y - long * t ** 1.15)); }
    const c = new THREE.CatmullRomCurve3(pts), seg = kit.fancy ? 18 : 11, round = 5, g = new THREE.TubeGeometry(c, seg, 1, round), p = g.attributes.position, q = new THREE.Vector3(), col = new Float32Array(p.count * 3), l = 0.7 + rnd() * 0.5;
    for (let a = 0; a <= seg; a++) { c.getPointAt(a / seg, q); const r = thick * (1 - 0.88 * (a / seg) ** 0.8) * (1 + 0.18 * Math.sin(a * 2.3 + i)); for (let b = 0; b <= round; b++) { const k = a * (round + 1) + b; p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); col.set([0.23 * l, 0.165 * l, 0.105 * l], k * 3); } }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.deleteAttribute("uv"); list.push(g);
  }
  const m = new THREE.Mesh(mergeGeometries(list)!, groundLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), FAR_GROUND)); m.position.set(MID.x, 0, MID.z); m.castShadow = m.receiveShadow = true; return m;
}
