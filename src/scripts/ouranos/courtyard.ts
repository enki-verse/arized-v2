/*
 * The quiet courtyard: four old walls of rubble under lime, capped with clay tiles, with one arched gateway, flags underfoot, and in the middle one old tree, half hollow, whose long limb leans
 * out over two wooden posts that hold it up. Along the north wall a vine grows over a frame of timber, with a hearth beneath it where a
 * fire burns in the evening.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COURT as C, FIRE, OLD_TREE as T, outOfCourt, VINE } from "./below-map";
import { makeLeafage } from "./leafage";
import { roofMat } from "./library";
import type { Kit } from "./kit";

const V = THREE.Vector3, box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** A tube that narrows from `r0` to `r1` along a curve, with a little bark-like wobble; the uv runs round it and along it in metres. */
function limb(curve: THREE.Curve<THREE.Vector3>, r0: number, r1: number, seg: number, round: number, seed: number) {
  const g = new THREE.TubeGeometry(curve, seg, 1, round), p = g.attributes.position, uv = g.attributes.uv, q = new V(), long = curve.getLength();
  for (let a = 0; a <= seg; a++) { curve.getPointAt(a / seg, q); const t = a / seg, r = r0 + (r1 - r0) * t ** 0.8; for (let b = 0; b <= round; b++) { const k = a * (round + 1) + b, w = 1 + 0.08 * Math.sin(b * 2.1 + a * 1.3 + seed) + 0.05 * Math.sin(b * 5.3 + seed * 3); p.setXYZ(k, q.x + (p.getX(k) - q.x) * r * w, q.y + (p.getY(k) - q.y) * r * w, q.z + (p.getZ(k) - q.z) * r * w); uv.setXY(k, (b / round) * r * 6.28, t * long); } }
  g.computeVertexNormals(); return g;
}

export function makeCourtyard(to: THREE.Object3D, kit: Kit) {
  const { mats, nm, fancy } = kit, all = new THREE.Group(), loose = new THREE.Group(), rnd = kit.dice(191), s = C.s, w = C.wall;
  for (const g of [all, loose]) { g.position.set(C.x, C.y, C.z); g.rotation.y = C.turn; to.add(g); g.updateMatrixWorld(true); } all.userData.area = "courtyard";
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, turn = 0, g: THREE.Object3D = all) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.y = turn; g.add(q); return q; };
  const seg = (ax: number, az: number, bx: number, bz: number, r = 0.22) => { const [a, b] = [outOfCourt(ax, az), outOfCourt(bx, bz)]; kit.segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r }); };
  const circ = (u: number, v: number, r: number) => { const [x, z] = outOfCourt(u, v); kit.circs.push({ x, z, r }); };
  const lime = kit.surface(nm("whitewash", new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.95 })), "plaster"), roof = roofMat(kit);
  const bark = nm("bark", new THREE.MeshStandardMaterial({ map: kit.scan("scan-olive-bark_col", true), normalMap: kit.scan("scan-olive-bark_nrm"), normalScale: new THREE.Vector2(1.4, 1.4), color: new THREE.Color(1.7, 1.6, 1.5), roughness: 0.95, vertexColors: true }));
  const white = (g: THREE.BufferGeometry) => { g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
  const hollow = nm("hollow", new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 })), earth = nm("earth", new THREE.MeshStandardMaterial({ color: 0x6e5a40, roughness: 1 }));
  const timber = nm("timber", new THREE.MeshStandardMaterial({ map: kit.scan("old_planks_02_col", true), color: new THREE.Color(1.9, 1.75, 1.6), roughness: 0.9 }));

  /* the walls: rubble stone under a coat of lime, as old garden walls are built round the Mediterranean, a little out of true, stained at the
     foot where the damp rises and streaked under the coping where the rain runs off; capped with a ridge of clay tiles; dressed quoins at the
     corners; and in the east wall a taller gateway with an arch of dressed stone and two old doors of planks standing open */
  const out = s + w / 2, low = C.tall - 0.35, G2 = C.gate, PW = G2 + 0.62, PH = 3.3, m4 = new THREE.Matrix4(), TAU = Math.PI * 2, ashlar: THREE.BufferGeometry[] = [], roofs: THREE.BufferGeometry[] = [];
  const n3 = (x: number, y: number, z = 0) => Math.sin(x * 1.7 + y * 0.9 + z) * 0.5 + Math.sin(x * 3.9 - y * 2.3 + z * 2.1) * 0.3 + Math.sin(x * 9.1 + y * 7.7 - z) * 0.2;
  const tone = new THREE.Color(), damp = new THREE.Color(0.5, 0.52, 0.42), grime = new THREE.Color(0.44, 0.38, 0.3), streak = new THREE.Color(0.66, 0.65, 0.6), lime0 = new THREE.Color(0.98, 0.94, 0.86), mortar = new THREE.Color(0.56, 0.49, 0.39);
  /** One run of wall, `len` long and `hgt` high, `thick` through, in its own measure (x along, z through), its foot at y = 0 (and 0.15 below). */
  const plaster = (len: number, hgt: number, thick: number, seed: number, bare: [number, number, number, number, number][] = []) => {
    const g = new THREE.BoxGeometry(len, hgt + 0.15, thick, Math.max(2, Math.round(len / 0.22)), Math.max(2, Math.round(hgt / 0.22)), 1).translate(0, (hgt - 0.15) / 2, 0), p = g.attributes.position, nr = g.attributes.normal, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const nx = nr.getX(i), ny = nr.getY(i), nz = nr.getZ(i), wx = x + seed * 7.3;
      const bump = 0.011 * n3(wx * 0.8, y * 0.8, seed) + 0.004 * n3(wx * 4, y * 4, seed + 2), batter = Math.abs(nz) > 0.5 ? 0.05 * (1 - Math.min(1, Math.max(0, y) / hgt)) : 0; // thicker at the foot
      let gone = 99; for (const [side, a0, y0, rx, ry] of bare) if (nz * side > 0.5) gone = Math.min(gone, Math.hypot((x - a0) / rx, (y - y0) / ry) - 0.08 * Math.sin(x * 9 + y * 7)); // where the lime has fallen: a hollow, and a stained edge round it
      if (gone < 1) z -= Math.sign(nz) * 0.022 * Math.min(1, (1 - gone) * 4);
      x += nx * bump; z += nz * (bump + batter); y += ny * bump * 0.5; if (y > hgt - 0.01 && Math.abs(nz) > 0.5) z *= 0.985; p.setXYZ(i, x, y, z);
      const rise = 0.32 + 0.16 * n3(wx * 0.6, 0, seed + 5), d = 1 - THREE.MathUtils.smoothstep(y, rise - 0.12, rise + 0.08), dirt = 1 - THREE.MathUtils.smoothstep(y, -0.05, 0.16);
      const rain = Math.pow(Math.max(0, n3(wx * 6.3, 0, seed + 9)), 3) * THREE.MathUtils.smoothstep(y, hgt - 1.7 - 0.5 * n3(wx * 2, 1, seed), hgt);
      tone.copy(lime0).multiplyScalar(0.95 + 0.06 * n3(wx * 1.3, y * 1.1, seed + 3)).lerp(streak, Math.min(0.7, rain * 1.4)).lerp(damp, d * 0.72).lerp(grime, dirt * 0.7); if (gone < 1.35) tone.lerp(gone < 1 ? mortar : grime, gone < 1 ? 0.85 : 0.45 * (1.35 - gone) / 0.35); tone.toArray(col, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.deleteAttribute("uv"); g.computeVertexNormals(); return g;
  };
  const limeV = kit.surface(nm("limewash", new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 })), "plaster");
  /** A tiled ridge along a run of wall: two slopes of clay tile, cover tiles down each, and round ridge tiles along the top. */
  const cover = (() => { const c = new THREE.CylinderGeometry(0.075, 0.085, 1, fancy ? 8 : 6, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2); return c.toNonIndexed(); })();
  const coping = (ax: number, az: number, bx: number, bz: number, y: number, thick: number) => {
    const len = Math.hypot(bx - ax, bz - az), turn = Math.atan2(bz - az, bx - ax), half = thick / 2 + 0.08, rise = 0.15, slope = Math.hypot(half, rise), al = Math.atan2(rise, half), P: number[] = [], UV: number[] = [];
    for (const e of [-1, 1]) for (const [x, sz] of (e < 0 ? [[-len / 2, 0], [len / 2, 0], [len / 2, 1], [-len / 2, 0], [len / 2, 1], [-len / 2, 1]] : [[-len / 2, 0], [len / 2, 1], [len / 2, 0], [-len / 2, 0], [-len / 2, 1], [len / 2, 1]]) as [number, number][]) { P.push(x, y + rise - rise * sz, e * half * sz); UV.push(x / 1.1, (sz * slope) / 1.1); }
    for (const e of [-1, 1]) for (const [x, k] of [[-len / 2, 0], [len / 2, 0], [len / 2, 1], [-len / 2, 0], [len / 2, 1], [-len / 2, 1]] as const) { P.push(x, y - 0.04 * k, e * half); UV.push(x / 1.1, k * 0.04); } // the eaves' edge
    { const n = P.length / 3; for (let t = 0; t < n; t += 3) for (const v of [t, t + 2, t + 1]) { P.push(P[v * 3], P[v * 3 + 1] - 0.03, P[v * 3 + 2]); UV.push(UV[v * 2], UV[v * 2 + 1]); } } // an underside a little below each face, so the slopes stay solid seen from below (a face merely turned round is lost when the bake welds them)
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); g.computeVertexNormals();
    const parts = [g], k = Math.round(len / 0.21);
    parts.push(new THREE.BoxGeometry(len, 0.06, 2 * half).translate(0, y - 0.03, 0).toNonIndexed()); // the bed the tiles are laid in, so from below it is closed and sits down on the wall
    { const E: number[] = [], EU: number[] = []; for (const x of [-len / 2, len / 2]) { const d = x < 0 ? -1 : 1; for (const [zz, yy] of (d < 0 ? [[-half, y], [half, y], [0, y + rise + 0.03]] : [[half, y], [-half, y], [0, y + rise + 0.03]]) as [number, number][]) { E.push(x, yy, zz); EU.push(zz / 1.1, (yy - y) / 1.1); } }
      { const n = E.length / 3; for (let t = 0; t < n; t += 3) for (const v of [t, t + 2, t + 1]) { E.push(E[v * 3] - Math.sign(E[v * 3]) * 0.02, E[v * 3 + 1], E[v * 3 + 2]); EU.push(EU[v * 2], EU[v * 2 + 1]); } }
      const eg = new THREE.BufferGeometry(); eg.setAttribute("position", new THREE.Float32BufferAttribute(E, 3)); eg.setAttribute("uv", new THREE.Float32BufferAttribute(EU, 2)); eg.computeVertexNormals(); parts.push(eg); } // and its two ends closed
    for (let i = 0; i < k; i++) { const x = ((i + 0.5) / k - 0.5) * len;
      for (const e of [-1, 1]) parts.push(cover.clone().scale(1, 0.8, slope).rotateX(e * al).translate(x, y + rise / 2 - 0.012, (e * half) / 2));
      parts.push(cover.clone().scale(1.1, 1.1, 0.23).rotateY(Math.PI / 2).translate(x, y + rise + 0.035, 0)); }
    const all2 = mergeGeometries(parts)!; all2.rotateY(-turn).translate((ax + bx) / 2, 0, (az + bz) / 2); roofs.push(all2);
  };
  /** Dressed stones at a corner, long and short in turn on each face, standing a little proud of the lime. */
  const quoins = (x: number, z: number, fx: number, fz: number, hgt: number) => { for (let y = -0.1, k = 0; y < hgt - 0.08; k++) { const hh = Math.min(0.3 + ((k * 7) % 3) * 0.03, hgt - y), l1 = k % 2 ? 0.48 : 0.26, l2 = k % 2 ? 0.26 : 0.48;
    ashlar.push(box(l1, hh - 0.012, 0.06).translate(x - fx * l1 / 2, y + hh / 2, z + fz * 0.035 * 0), box(0.06, hh - 0.012, l2).translate(x, y + hh / 2, z - fz * l2 / 2)); y += hh; } };
  // the four runs: east and west the whole length, north and south between them; the gate wall in two pieces either side of the gateway
  const runs: [number, number, number, number, number][] = [[out, 0, Math.PI / 2, 2 * s + 2 * w, 1], [-out, 0, Math.PI / 2, 2 * s + 2 * w, 2], [0, -out, 0, 2 * s, 3], [-(s + PW) / 2, out, 0, s - PW, 4], [(s + PW) / 2, out, 0, s - PW, 5]];
  const bare: [number, number, number, number, number][] = [[0, -2.6, 0.55, 0.55, 0.32], [0, 3.1, 1.55, 0.4, 0.3], [1, 1.4, 0.7, 0.7, 0.4], [1, -3.6, 1.9, 0.35, 0.22], [2, 1.9, 0.5, 0.6, 0.3], [2, -2.8, 1.3, 0.3, 0.38]];
  runs.forEach(([x, z, turn, len, seed], k) => { const side = k < 2 ? Math.sign(x) : -1, m = put(plaster(len, low, w, seed, k < 3 ? bare.filter((b) => b[0] === k).map(([, a, y, rx, ry]) => [side, a, y, rx, ry]) : []), limeV, x, 0, z, turn); m.castShadow = m.receiveShadow = true; });
  // where the lime has fallen away and the rubble shows through, and two small barred windows
  { const iron = nm("iron", new THREE.MeshStandardMaterial({ color: 0x1d1a17, roughness: 0.55, metalness: 0.5 })), dark = nm("dark", new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: 1 })), bars: THREE.BufferGeometry[] = [], shade: THREE.BufferGeometry[] = [];
    const onFace = (k: number, a: number, y: number, off: number) => { const [x, z, turn] = runs[k], side = k < 2 ? Math.sign(x) : -1, c = Math.cos(turn), n = Math.sin(turn), lz = side * (w / 2 + off); return { p: new V(x + a * c + lz * n, y, z - a * n + lz * c), turn, side }; };
    for (const [k, a0, y0, rx, ry] of bare)
      for (let a = -rx; a <= rx; a += 0.13) for (let y = -ry; y <= ry; y += 0.1) { if ((a / rx) ** 2 + (y / ry) ** 2 > 0.85 + 0.25 * Math.sin(a * 9 + y * 7)) continue; const { p, turn } = onFace(k, a0 + a + (rnd() - 0.5) * 0.05, y0 + y + (rnd() - 0.5) * 0.04, -0.012);
        const st = new THREE.DodecahedronGeometry(0.075 + rnd() * 0.03, 0).scale(1, 0.62, 0.32).rotateY(turn).translate(p.x, p.y, p.z); ashlar.push(st.index ? st.toNonIndexed() : st); }
    for (const [k, a0] of [[0, -0.6], [1, 2.6]] as [number, number][]) { const { p, turn } = onFace(k, a0, 1.62, 0.004), mk = (g: THREE.BufferGeometry, dx: number, dy: number, dz: number) => { const o = onFace(k, a0 + dx, 1.62 + dy, dz).p; return g.rotateY(turn).translate(o.x, o.y, o.z); };
      shade.push(mk(box(0.46, 0.6, 0.01), 0, 0, 0.004)); ashlar.push(mk(box(0.66, 0.1, 0.1), 0, 0.35, 0.03), mk(box(0.72, 0.12, 0.14), 0, -0.36, 0.05), mk(box(0.1, 0.62, 0.08), -0.28, 0, 0.025), mk(box(0.1, 0.62, 0.08), 0.28, 0, 0.025));
      for (const dx of [-0.13, 0, 0.13]) bars.push(mk(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 6), dx, 0, 0.06)); bars.push(mk(box(0.5, 0.025, 0.02), 0, 0.12, 0.06), mk(box(0.5, 0.025, 0.02), 0, -0.14, 0.06)); void p; }
    put(mergeGeometries(shade)!, dark); put(mergeGeometries(bars.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { g.deleteAttribute("uv"); return g; }))!, iron); }
  coping(out, -out - w / 2, out, out + w / 2, low, w); coping(-out, -out - w / 2, -out, out + w / 2, low, w); coping(-s, -out, s, -out, low, w); coping(-s, out, -PW, out, low, w); coping(PW, out, s, out, low, w);
  for (const [x, z] of [[out + w / 2, out + w / 2], [-out - w / 2, out + w / 2], [out + w / 2, -out - w / 2], [-out - w / 2, -out - w / 2]] as const) quoins(x, z, Math.sign(x), Math.sign(z), low);
  // the gateway: a taller piece of wall with an arched opening, framed in dressed stone, its own ridge of tiles, and a lantern
  { const g = kit.arched(2 * PW, PH + 0.15, w + 0.14, 2 * G2, 2.8).translate(0, -0.15, -(w + 0.14) / 2); put(white(g), limeV, 0, 0, out, Math.PI);
    const spring = 2.8 - G2, ring = 0.3, dep = w + 0.2;
    for (const e of [-1, 1]) for (let y = 0, k = 0; y < spring - 0.02; k++) { const hh = Math.min(0.34 + (k % 2) * 0.08, spring - y), wide = k % 2 ? ring + 0.12 : ring; ashlar.push(box(wide, hh - 0.012, dep).translate(e * (G2 + wide / 2), y + hh / 2, out)); y += hh; }
    const K = 13; for (let k = 0; k < K; k++) { const a0 = Math.PI - (k / K) * Math.PI, a1 = Math.PI - ((k + 1) / K) * Math.PI, r0 = G2, r1 = G2 + ring + (k === (K - 1) / 2 ? 0.1 : 0), sh = new THREE.Shape();
      sh.moveTo(Math.cos(a0 - 0.005) * r0, Math.sin(a0 - 0.005) * r0); sh.lineTo(Math.cos(a0 - 0.005) * r1, Math.sin(a0 - 0.005) * r1); sh.lineTo(Math.cos(a1 + 0.005) * r1, Math.sin(a1 + 0.005) * r1); sh.lineTo(Math.cos(a1 + 0.005) * r0, Math.sin(a1 + 0.005) * r0);
      const vg = new THREE.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: false }); vg.translate(0, spring, out - dep / 2); ashlar.push(vg.index ? vg.toNonIndexed() : vg); }
    ashlar.push(box(2 * G2 + 0.5, 0.16, dep + 0.3).translate(0, 0.02, out)); // the worn step under it
    coping(-PW - 0.12, out, PW + 0.12, out, PH, w + 0.14);
    for (const e of [-1, 1]) quoins(e * PW, out + w / 2 + 0.07, e, 1, PH);
    // a lantern on an iron bracket beside the arch, outside
    const iron = nm("iron", new THREE.MeshStandardMaterial({ color: 0x1d1a17, roughness: 0.55, metalness: 0.5 })), glass = nm("lanternglass", new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(1, 0.62, 0.26), emissiveIntensity: 0.25 }));
    const lx = G2 + ring + 0.32, lz = out + w / 2 + 0.07; put(box(0.04, 0.04, 0.32), iron, lx, 2.45, lz + 0.16); put(box(0.18, 0.26, 0.18), glass, lx, 2.25, lz + 0.3); put(new THREE.ConeGeometry(0.15, 0.14, 4).rotateY(Math.PI / 4), iron, lx, 2.45, lz + 0.3); put(box(0.2, 0.03, 0.2), iron, lx, 2.11, lz + 0.3);
  }
  // the doors: two leaves of old planks on strap hinges, standing open into the courtyard
  { const planks: THREE.BufferGeometry[] = [], straps: THREE.BufferGeometry[] = [], H2 = 2.55, LW = G2 - 0.02;
    for (const e of [-1, 1]) { const leaf = new THREE.Group(); leaf.position.set(e * (G2 - 0.04), 0.1, out - w / 2 - 0.02); leaf.rotation.y = e * -1.75; all.add(leaf); const pl: THREE.BufferGeometry[] = [], st: THREE.BufferGeometry[] = [];
      for (let k = 0, x = 0; x < LW - 0.01; k++) { const pw = Math.min(0.17 + ((k * 5) % 3) * 0.02, LW - x); pl.push(box(pw - 0.008, H2 - (k % 2) * 0.01, 0.055).translate(-e * (x + pw / 2), H2 / 2, 0)); x += pw; }
      for (const y of [0.35, 1.3, 2.25]) { pl.push(box(LW - 0.06, 0.13, 0.045).translate(-e * LW / 2, y, -0.05)); st.push(box(LW * 0.7, 0.05, 0.012).translate(-e * LW * 0.35, y, 0.034)); for (let k = 0; k < 6; k++) st.push(box(0.025, 0.025, 0.02).translate(-e * (0.08 + k * LW * 0.13), y, 0.04)); }
      const br = box(0.11, Math.hypot(LW - 0.15, 0.95), 0.04); br.rotateZ(e * Math.atan2(LW - 0.15, 0.95)); pl.push(br.translate(-e * LW / 2, 0.82, -0.05)); // the brace between the ledges
      put(mergeGeometries(pl)!, timber, 0, 0, 0, 0, leaf); put(mergeGeometries(st)!, nm("iron", new THREE.MeshStandardMaterial({ color: 0x1d1a17, roughness: 0.55, metalness: 0.5 })), 0, 0, 0, 0, leaf);
      const [hx, hz] = [e * (G2 - 0.04), out - w / 2 - 0.02], a = e * -1.75, tipU = hx - e * Math.cos(a) * LW, tipV = hz + Math.sin(a) * LW * e; seg(hx, hz, tipU, tipV, 0.06); }
    void planks; void straps; }
  put(mergeGeometries(ashlar.map((q) => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute("uv"); const c = new Float32Array(q.attributes.position.count * 3), l = 0.9 + rnd() * 0.14; for (let i = 0; i < c.length; i += 3) c.set([0.95 * l, 0.88 * l, 0.74 * l], i); q.setAttribute("color", new THREE.BufferAttribute(c, 3)); return q; }))!, kit.surface(nm("dressed", new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })), "rock"));
  { const r = put(mergeGeometries(roofs)!, roof); r.castShadow = true; }
  seg(out, -out, out, out); seg(-out, -out, -out, out); seg(-out, -out, out, -out); seg(-out, out, -G2 - 0.05, out); seg(G2 + 0.05, out, out, out); // the gate is in the east wall, v = out
  // ivy up the north-west corner and the west wall, bougainvillea spilling over the gate wall, and pots either side of the gate
  { const ivy: { p: THREE.Vector3; n: THREE.Vector3; s: number; k: number }[] = [];
    for (const [x, z, nx, nz, from, to] of [[-out, 0, -1, 0, -out, 0.5], [0, -out, 0, -1, -out, -1.5]] as const)
      for (let i = 0; i < (fancy ? 150 : 80); i++) { const t = from + rnd() * (to - from), y = Math.pow(rnd(), 1.3) * (low - 0.1) * (0.4 + 0.6 * Math.max(0, Math.cos((t - from) * 0.5))), along = nx ? new V(0, 0, 1) : new V(1, 0, 0);
        ivy.push({ p: new V(x + nx * (w / 2 + 0.07), y, z + nz * (w / 2 + 0.07)).addScaledVector(along, t), n: new V(nx, 0.3, nz).normalize(), s: 0.3 + rnd() * 0.2, k: 0.7 + rnd() * 0.3 }); }
    loose.add(makeLeafage(kit).lay(ivy, 199, 0.45));
    const bou: { p: THREE.Vector3; n: THREE.Vector3; s: number; k: number }[] = [], bracts: THREE.Matrix4[] = [];
    for (let i = 0; i < (fancy ? 260 : 140); i++) { const x = -s + 0.4 + rnd() * (s - PW - 0.6), fall = (0.3 + 1.1 * Math.max(0, Math.sin((x + s) * 1.3))) * Math.pow(rnd(), 0.6), y = low + 0.25 - fall, zz = out + w / 2 + 0.08 + rnd() * 0.25 * (1 - fall);
      const p = new V(x, y, zz); if (rnd() < 0.55) bou.push({ p, n: new V(0, 0.4, 1).normalize(), s: 0.26 + rnd() * 0.12, k: 0.8 + rnd() * 0.2 }); else bracts.push(m4.clone().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), new V(1, 0.55, 1).multiplyScalar(0.8 + rnd() * 0.6))); }
    for (let i = 0; i < (fancy ? 120 : 60); i++) { const x = -s + 0.4 + rnd() * (s - PW - 0.6), p = new V(x, low + 0.1 + rnd() * 0.5, out + (rnd() - 0.6) * w * 1.2); if (rnd() < 0.5) bou.push({ p, n: new V(0, 1, 0), s: 0.28, k: 0.85 }); else bracts.push(m4.clone().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), new V(1, 0.55, 1))); }
    loose.add(makeLeafage(kit).lay(bou, 211, 0.4));
    { const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), nm("bougainvillea", new THREE.MeshStandardMaterial({ color: 0xc2196e, roughness: 0.7, emissive: new THREE.Color(0.12, 0.0, 0.05) })), bracts.length); bracts.forEach((q, i) => im.setMatrixAt(i, q)); loose.add(im); }
    const potGeo = new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.19, 0.05], [0.27, 0.48], [0.31, 0.5], [0.31, 0.56], [0.27, 0.57], [0.25, 0.52]].map(([a, b]) => new THREE.Vector2(a, b)), fancy ? 20 : 12);
    const potM = nm("pot", new THREE.MeshStandardMaterial({ map: kit.scan("scan-pot_col", true), normalMap: kit.scan("scan-pot_nrm"), roughness: 0.9, color: new THREE.Color(1.15, 1.0, 0.9) })), shrub: { p: THREE.Vector3; n: THREE.Vector3; s: number; k: number }[] = [];
    for (const e of [-1, 1]) { const x = e * (PW + 0.45), z = out + w / 2 + 0.55; put(potGeo, potM, x, 0, z); circ(x, z, 0.34); put(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 14), earth, x, 0.52, z);
      for (let k = 0; k < (fancy ? 70 : 40); k++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.42, y = 0.75 + rnd() * 0.75 - r * 0.6; shrub.push({ p: new V(x + Math.sin(a) * r, y, z + Math.cos(a) * r), n: new V(Math.sin(a), 0.6, Math.cos(a)).normalize(), s: 0.24 + rnd() * 0.08, k: 0.75 + rnd() * 0.25 }); }
      put(limb(new THREE.LineCurve3(new V(x, 0.5, z), new V(x + 0.03, 0.95, z)), 0.03, 0.02, 2, 5, e), bark); }
    loose.add(makeLeafage(kit).lay(shrub, 223, 0.45));
    // a stone bench outside the wall, beside the gate
    { const bx = PW + 2.2, bz = out + w / 2 + 0.38; put(box(1.5, 0.1, 0.42), mats.stone, bx, 0.44, bz); for (const e of [-1, 1]) put(box(0.3, 0.4, 0.36), mats.stone, bx + e * 0.55, 0.2, bz); seg(bx - 0.75, bz, bx + 0.75, bz, 0.2); }
  }

  /* the floor: flags round a ring of bare earth about the tree */
  { const flags: THREE.BufferGeometry[] = []; for (let u = -s; u < s - 0.01; u += 0.62) for (let v = -s; v < s - 0.01; v += 0.62) { const cu = u + 0.31, cv = v + 0.31; if (Math.hypot(cu - T.u, cv - T.v) < 2.45) continue; flags.push(box(0.6 + (rnd() - 0.5) * 0.02, 0.1, 0.6 + (rnd() - 0.5) * 0.02).translate(cu, 0.0 + (rnd() - 0.5) * 0.012, cv)); } put(mergeGeometries(flags)!, mats.stone); }
  put(new THREE.CylinderGeometry(2.42, 2.42, 0.08, fancy ? 48 : 28), earth, T.u, -0.02, T.v);
  put(new THREE.TorusGeometry(2.42, 0.07, 5, fancy ? 48 : 28).rotateX(Math.PI / 2), mats.marble, T.u, 0.02, T.v);

  /* the old tree: a gnarled trunk with a deep hollow on the side towards the gate, rising into three great limbs; the longest is held up by two posts */
  {
    const H = 2.7, na = fancy ? 56 : 32, ny = fancy ? 34 : 20, gap = { at: 0.55, half: 0.75 }, P: number[] = [], UV: number[] = [], CO: number[] = [], I: number[] = [];
    const lean = (y: number) => new V(0.12 * Math.sin(y * 0.9) - 0.05 * y, y, 0.08 * Math.sin(y * 0.7 + 1) + 0.03 * y);
    /** The hollow: how deep it is cut at an angle and height, 0 to 1. */
    const cavity = (a: number, y: number) => { const d = Math.abs(Math.atan2(Math.sin(a - gap.at), Math.cos(a - gap.at))) / gap.half, k = 1 - THREE.MathUtils.smoothstep(d, 0.55, 1.15); return k * THREE.MathUtils.smoothstep(y, -0.05, 0.25) * (1 - THREE.MathUtils.smoothstep(y, 1.45, 1.95)); };
    const R = (a: number, y: number) => {
      const t = Math.min(1, Math.max(0, y / H)), body = 0.92 - 0.32 * t - 0.25 * Math.max(0, (y - H) / 0.8);
      const roots = 1 + 1.1 * Math.exp(-Math.max(0, y) * 3.4) * (0.25 + 0.75 * Math.max(0, Math.cos(5 * a + 0.7 + 0.4 * Math.sin(3 * a))) ** 2);
      const gnarl = 1 + 0.07 * Math.sin(3 * a + 1 + y * 1.7) + 0.05 * Math.sin(7 * a - y * 2.3 + 2) + 0.035 * Math.sin(11 * a + y * 4.1) + 0.06 * Math.sin(9 * a + y * 0.5) * (0.6 + 0.4 * Math.sin(y * 1.3));
      return Math.max(0.12, body * roots * gnarl);
    };
    const rows: number[] = []; for (let j = 0; j <= ny; j++) rows.push(-0.15 + (j / ny) * (H + 0.75)); // past H the trunk rounds off inside the limbs
    let along = 0, prev: THREE.Vector3 | null = null;
    for (const y of rows) {
      const c = lean(y); if (prev) along += c.distanceTo(prev); prev = c;
      const ring: THREE.Vector3[] = []; for (let i = 0; i <= na; i++) { const a = (i / na) * Math.PI * 2, r = R(a, y) * (1 - 0.72 * cavity(a, y)); ring.push(new V(c.x + Math.sin(a) * r, y, c.z + Math.cos(a) * r)); }
      let round = 0; ring.forEach((q, i) => { if (i) round += q.distanceTo(ring[i - 1]); const a = (i / na) * Math.PI * 2, k = cavity(a, y), dark = 1 - 0.78 * k; P.push(q.x, q.y, q.z); UV.push(round / 1.1, along / 1.1); CO.push(dark * 0.95, dark * 0.86, dark * 0.78); });
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < na; i++) { const k = j * (na + 1) + i; I.push(k, k + 1, k + na + 2, k, k + na + 2, k + na + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(CO, 3)); g.setIndex(I); g.computeVertexNormals();
    put(g, bark, T.u, 0, T.v);
    // limbs: from the top of the trunk; the third leans far out towards the gate and the south
    const base = new V(T.u, 0, T.v).add(lean(H - 0.45)), limbs: { c: THREE.CatmullRomCurve3; r: number }[] = [];
    const grow = (pts: THREE.Vector3[], r0: number, r1: number) => { const c = new THREE.CatmullRomCurve3(pts); limbs.push({ c, r: r1 }); put(white(limb(c, r0, r1, fancy ? 22 : 14, fancy ? 14 : 9, limbs.length)), bark); return c; };
    grow([base.clone().add(new V(-0.2, 0, 0.1)), base.clone().add(new V(-0.9, 1.4, -0.4)), base.clone().add(new V(-1.6, 3.2, -1.1)), base.clone().add(new V(-1.7, 4.6, -2.0))], 0.5, 0.12);
    grow([base.clone().add(new V(0.15, 0, -0.2)), base.clone().add(new V(1.0, 1.6, -0.9)), base.clone().add(new V(1.9, 3.1, -1.4)), base.clone().add(new V(2.2, 4.2, -2.4))], 0.48, 0.11);
    const long = grow([base.clone().add(new V(0.1, -0.1, 0.25)), base.clone().add(new V(-0.4, 0.4, 1.6)), base.clone().add(new V(-1.4, 0.55, 3.2)), base.clone().add(new V(-2.4, 0.55, 4.4)), base.clone().add(new V(-3.0, 0.95, 5.15))], 0.46, 0.13);
    // smaller boughs off each limb, and the leaves at their ends
    const leaves: { p: THREE.Vector3; n: THREE.Vector3; s: number; k: number }[] = [], q = new V(), tq = new V();
    for (const { c } of limbs) for (let k = 0; k < (fancy ? 7 : 5); k++) {
      const t = 0.35 + rnd() * 0.6; c.getPointAt(t, q); c.getTangentAt(t, tq); const side = new V(rnd() - 0.5, 0.6 + rnd() * 0.6, rnd() - 0.5).normalize().add(tq.clone().multiplyScalar(0.4)).normalize(), l = 1.2 + rnd() * 1.6;
      const end = q.clone().addScaledVector(side, l), mid = q.clone().addScaledVector(side, l * 0.5).add(new V(0, 0.2, 0)); put(white(limb(new THREE.CatmullRomCurve3([q.clone(), mid, end]), 0.09, 0.025, 6, 5, k)), bark);
      for (let j = 0; j < (fancy ? 16 : 9); j++) leaves.push({ p: end.clone().add(new V((rnd() - 0.5) * 1.8, (rnd() - 0.3) * 1.2, (rnd() - 0.5) * 1.8)), n: side.clone(), s: 0.7 + rnd() * 0.5, k: 0.85 + rnd() * 0.3 });
    }
    for (const { c } of limbs) for (let j = 0; j < (fancy ? 22 : 12); j++) { c.getPointAt(0.7 + rnd() * 0.3, q); leaves.push({ p: q.clone().add(new V((rnd() - 0.5) * 2.2, (rnd() - 0.2) * 1.4, (rnd() - 0.5) * 2.2)), n: new V(rnd() - 0.5, 1, rnd() - 0.5).normalize(), s: 0.7 + rnd() * 0.6, k: 0.8 + rnd() * 0.3 }); }
    const leafage = makeLeafage(kit); loose.add(leafage.lay(leaves, 193));
    // the two posts, each with a fork at its head and a pad of sacking where the limb rests
    for (const t of [0.52, 0.86]) {
      long.getPointAt(t, q); const foot = new V(q.x + 0.05, 0, q.z + 0.05), head = q.clone().setY(q.y - 0.2);
      put(limb(new THREE.LineCurve3(foot, head), 0.1, 0.085, 4, 7, t * 10), timber);
      for (const e of [-1, 1]) put(limb(new THREE.LineCurve3(head.clone(), head.clone().add(new V(e * 0.2, 0.28, 0))), 0.06, 0.05, 2, 6, e), timber);
      put(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10).rotateZ(Math.PI / 2), earth, head.x, head.y + 0.12, head.z);
      circ(foot.x, foot.z, 0.22);
    }
    circ(T.u, T.v, T.r + 0.15);
  }

  /* the vine on its frame of timber along the north wall, and the hearth beneath it */
  {
    const posts = [VINE.v0 + 0.1, -1.95, 0.35, VINE.v1 - 0.1], u0 = VINE.u0, u1 = s;
    for (const v of posts) { put(box(0.14, VINE.tall, 0.14), timber, u0, VINE.tall / 2, v); circ(u0, v, 0.16); put(box(u1 - u0 + 0.1, 0.12, 0.1), timber, (u0 + u1) / 2, VINE.tall + 0.06, v); }
    for (const u of [u0, (u0 + u1) / 2, u1 - 0.15]) put(box(0.1, 0.1, VINE.v1 - VINE.v0 + 0.3), timber, u, VINE.tall + 0.17, (VINE.v0 + VINE.v1) / 2);
    // the old stem twists up two of the posts and runs along the top
    for (const v of [posts[0], posts[2]]) { const pts: THREE.Vector3[] = []; for (let k = 0; k <= 10; k++) { const t = k / 10, a = t * 9; pts.push(new V(u0 + Math.sin(a) * 0.13, t * (VINE.tall + 0.15), v + Math.cos(a) * 0.13)); } put(white(limb(new THREE.CatmullRomCurve3(pts), 0.06, 0.035, 30, 5, v)), bark); }
    const vineLeaves: { p: THREE.Vector3; n: THREE.Vector3; s: number; k: number }[] = [];
    for (let i = 0; i < (fancy ? 200 : 110); i++) { const u = u0 - 0.2 + rnd() * (u1 - u0 + 0.2), v = VINE.v0 - 0.2 + rnd() * (VINE.v1 - VINE.v0 + 0.4); vineLeaves.push({ p: new V(u, VINE.tall + 0.25 + rnd() * 0.25 - (u < u0 + 0.3 ? rnd() * 0.6 : 0), v), n: new V((rnd() - 0.5) * 0.6, 1, (rnd() - 0.5) * 0.6).normalize(), s: 0.6 + rnd() * 0.35, k: 0.9 + rnd() * 0.35 }); }
    loose.add(makeLeafage(kit).lay(vineLeaves, 197, 0.5));
    const grape = new THREE.SphereGeometry(0.035, 7, 5), bunch: THREE.Matrix4[] = [], m4 = new THREE.Matrix4();
    for (let b = 0; b < (fancy ? 22 : 12); b++) { const u = u0 + 0.2 + rnd() * (u1 - u0 - 0.4), v = VINE.v0 + rnd() * (VINE.v1 - VINE.v0); for (let k = 0; k < 26; k++) { const t = k / 26, r = 0.09 * (1 - t) + 0.02; bunch.push(m4.clone().makeTranslation(u + (rnd() - 0.5) * r * 2, VINE.tall + 0.08 - t * 0.28, v + (rnd() - 0.5) * r * 2)); } }
    { const im = new THREE.InstancedMesh(grape, new THREE.MeshStandardMaterial({ color: 0x4a2552, roughness: 0.35 }), bunch.length); bunch.forEach((q, i) => im.setMatrixAt(i, q)); loose.add(im); }
    // the hearth: a ring of stones, ash, and logs laid ready
    const stones: THREE.BufferGeometry[] = []; for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; stones.push(new THREE.DodecahedronGeometry(0.13 + rnd() * 0.04, 0).scale(1.3, 0.75, 1).rotateY(a).translate(FIRE.u + Math.sin(a) * FIRE.r, 0.08, FIRE.v + Math.cos(a) * FIRE.r)); }
    put(mergeGeometries(stones.map((g) => g.index ? g.toNonIndexed() : g))!, mats.stone);
    put(new THREE.CircleGeometry(FIRE.r - 0.08, 20).rotateX(-Math.PI / 2), nm("ash", new THREE.MeshStandardMaterial({ color: 0x4a4440, roughness: 1 })), FIRE.u, 0.06, FIRE.v);
    for (let k = 0; k < 4; k++) put(new THREE.CylinderGeometry(0.06, 0.07, 0.75, 7).rotateZ(Math.PI / 2 - 0.35).rotateY((k / 4) * Math.PI * 2 + 0.3).translate(0, 0.16, 0), nm("charred", new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 1 })), FIRE.u, 0, FIRE.v, 0);
    circ(FIRE.u, FIRE.v, FIRE.r + 0.1);
    // a bench against the wall facing the hearth, and one by the tree
    for (const [u, v, turn, l] of [[s - 0.35, FIRE.v, Math.PI / 2, 1.9], [-3.4, -2.2, 0.6, 1.6]] as const) { const g = new THREE.Group(); g.position.set(u, 0, v); g.rotation.y = turn; all.add(g); put(box(l, 0.08, 0.42), timber, 0, 0.45, 0, 0, g); for (const e of [-1, 1]) put(box(0.1, 0.42, 0.38), mats.stone, e * (l / 2 - 0.15), 0.21, 0, 0, g); for (const e of [-1, 0, 1]) circ(u + e * Math.cos(turn) * l / 3, v - e * Math.sin(turn) * l / 3, 0.3); }
  }
  kit.shadowed(all);

  /* the fire itself, lit in the evening: tongues of flame that stand up from the logs, and a glow on the stones */
  const lit = { value: 0 }, time = { value: 0 };
  const flame = new THREE.ShaderMaterial({ uniforms: { lit, time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float lit, time; varying vec2 q;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 p = vec2(q.x - 0.5, q.y); float t = n(vec2(p.x * 5.0, p.y * 3.0 - time * 2.6)) * 0.6 + n(vec2(p.x * 11.0, p.y * 6.0 - time * 4.1)) * 0.4;
        float shape = smoothstep(0.5 - 0.42 * (1.0 - p.y), 0.0, abs(p.x)) * (1.0 - smoothstep(0.25, 1.0, p.y + t * 0.45));
        vec3 c = mix(vec3(1.0, 0.32, 0.05), vec3(1.0, 0.85, 0.4), smoothstep(0.2, 0.8, shape)); gl_FragColor = vec4(c * shape * lit * 1.6, 1.0); }` });
  const flames = new THREE.Group(); flames.position.set(FIRE.u, 0.12, FIRE.v); loose.add(flames);
  for (let k = 0; k < 3; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.95).translate(0, 0.47, 0), flame); p.rotation.y = (k / 3) * Math.PI; flames.add(p); }
  const glow = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { lit, time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float lit, time; varying vec2 q; void main() { float d = length(q) / 2.4, f = 0.85 + 0.15 * sin(time * 7.0) * sin(time * 3.1); gl_FragColor = vec4(vec3(1.0, 0.45, 0.12) * (1.0 - smoothstep(0.0, 1.0, d)) * lit * 0.35 * f, 1.0); }" }));
  glow.position.set(FIRE.u, 0.09, FIRE.v); glow.renderOrder = 2; loose.add(glow); flames.visible = glow.visible = false;

  return {
    group: all, loose,
    /** How lit the fire is, from 0 to 1. */
    get fire() { return lit.value; },
    set fire(f: number) { lit.value = f; flames.visible = glow.visible = f > 0.01; },
    update(t: number) { time.value = t; },
    wipe() { for (const g of [all, loose]) { g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); g.removeFromParent(); } },
  };
}
