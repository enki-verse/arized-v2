/*
 * The glasshouse among the violet trees: a long house of white iron and misted glass on a low brick wall, warm and damp inside. In its beds
 * grow plants from Life World, bulbs and fans and towers of soft caps, and some of them turn to look at whoever walks down the aisle.
 * The Life World paintings stand among them.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GLASS_AISLE, GLASS_BEDS, GLASS_ROUND, GLASS_STANDS, GLASSHOUSE as G, outOfGlass } from "./below-map";
import type { Kit } from "./kit";

const V = THREE.Vector3, box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** The roof's outline across the house: a half ellipse from the eaves to the ridge. */
const vault = (a: number) => [Math.cos(a) * (G.w / 2), G.eave + Math.sin(a) * (G.ridge - G.eave)] as const;

export function makeGlasshouse(to: THREE.Object3D, kit: Kit) {
  const { mats, nm, fancy } = kit, all = new THREE.Group(), loose = new THREE.Group(), rnd = kit.dice(181), W = G.w / 2, D = G.d / 2, F = G.up;
  for (const g of [all, loose]) { g.position.set(G.x, G.y, G.z); g.rotation.y = G.turn; to.add(g); g.updateMatrixWorld(true); } all.userData.area = "glasshouse";
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, turn = 0, g: THREE.Object3D = all) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.y = turn; g.add(q); return q; };
  const brick = kit.surface(nm("brick", new THREE.MeshStandardMaterial({ color: 0xa85a3f, roughness: 0.92 })), "plaster"), soil = nm("soil", new THREE.MeshStandardMaterial({ color: 0x3b2c1f, roughness: 1 }));
  const white = nm("ironwhite", new THREE.MeshStandardMaterial({ color: 0xeeece4, roughness: 0.45, metalness: 0.15 })), timber = nm("timber", new THREE.MeshStandardMaterial({ map: kit.scan("old_planks_02_col", true), color: new THREE.Color(1.9, 1.75, 1.6), roughness: 0.9 }));
  const wall = (ax: number, az: number, bx: number, bz: number, r = 0.2) => { const [a, b] = [outOfGlass(ax, az), outOfGlass(bx, bz)]; kit.segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r }); };

  /* the brick wall it stands on, its floor, the aisle and the beds */
  const door = 0.95;
  put(box(G.w + 0.3, G.sill + 0.25, 0.3), brick, 0, (G.sill - 0.25) / 2, -D);
  for (const s of [-1, 1]) { put(box(0.3, G.sill + 0.25, G.d), brick, s * W, (G.sill - 0.25) / 2, 0); put(box(W - door + 0.15, G.sill + 0.25, 0.3), brick, s * (door + (W - door) / 2 + 0.075), (G.sill - 0.25) / 2, D); }
  put(box(G.w + 0.42, 0.06, 0.42), mats.stone, 0, G.sill + 0.03, -D); for (const s of [-1, 1]) { put(box(0.42, 0.06, G.d + 0.42), mats.stone, s * W, G.sill + 0.03, 0); put(box(W - door + 0.2, 0.06, 0.42), mats.stone, s * (door + (W - door) / 2 + 0.09), G.sill + 0.03, D); }
  put(box(G.w - 0.3, 0.3, G.d - 0.3), mats.stone, 0, F - 0.15, 0);
  { const flags: THREE.BufferGeometry[] = []; for (let v = -D + 0.15; v < D + 0.3; v += 0.55) for (const u of [-0.53, 0.53]) flags.push(box(1.02, 0.04, 0.53).translate(u + (rnd() - 0.5) * 0.03, F + 0.02, v + 0.27)); for (let v = -D + 0.2; v < GLASS_BEDS.v0 - 0.2; v += 0.55) for (let u = -W + 0.2; u < W - 0.2; u += 0.55) if (Math.hypot(u + 0.27, v + 0.27 - GLASS_ROUND.v) > GLASS_ROUND.r + 0.35 && Math.abs(u + 0.27) > 1.08) flags.push(box(0.53, 0.04, 0.53).translate(u + 0.27, F + 0.02, v + 0.27)); put(mergeGeometries(flags)!, mats.marble); }
  for (const s of [-1, 1]) {
    const bw = GLASS_BEDS.out - GLASS_AISLE, bl = GLASS_BEDS.v1 - GLASS_BEDS.v0, mid = s * (GLASS_AISLE + bw / 2), mv = (GLASS_BEDS.v0 + GLASS_BEDS.v1) / 2;
    put(box(0.16, 0.34, bl), mats.stone, s * (GLASS_AISLE + 0.08), F + 0.17, mv); put(box(bw, 0.26, 0.16), mats.stone, mid, F + 0.13, GLASS_BEDS.v0 + 0.08); put(box(bw, 0.26, 0.16), mats.stone, mid, F + 0.13, GLASS_BEDS.v1 - 0.08);
    put(box(bw - 0.2, 0.05, bl - 0.25), soil, mid, F + 0.25, mv);
    wall(s * GLASS_AISLE, GLASS_BEDS.v0, s * GLASS_AISLE, GLASS_BEDS.v1, 0.05); wall(s * GLASS_AISLE, GLASS_BEDS.v0, s * GLASS_BEDS.out, GLASS_BEDS.v0, 0.05); wall(s * GLASS_AISLE, GLASS_BEDS.v1, s * W, GLASS_BEDS.v1, 0.05);
  }
  put(new THREE.CylinderGeometry(GLASS_ROUND.r + 0.1, GLASS_ROUND.r + 0.12, 0.36, fancy ? 48 : 28, 1, true), mats.stone, 0, F + 0.18, GLASS_ROUND.v); put(new THREE.CircleGeometry(GLASS_ROUND.r, fancy ? 48 : 28).rotateX(-Math.PI / 2), soil, 0, F + 0.3, GLASS_ROUND.v);
  { const [x, z] = outOfGlass(0, GLASS_ROUND.v); kit.circs.push({ x, z, r: GLASS_ROUND.r + 0.05 }); }
  wall(-W, -D, W, -D); wall(-W, -D, -W, D); wall(W, -D, W, D); wall(-W, D, -door - 0.05, D); wall(door + 0.05, D, W, D);

  /* white iron: uprights and rails on the sides, ribs over the roof, and the two ends */
  const bars: THREE.BufferGeometry[] = [], n = 13, ribs = fancy ? 18 : 12;
  for (let i = 0; i <= n; i++) {
    const v = -D + (i / n) * G.d;
    for (const s of [-1, 1]) bars.push(box(0.07, G.eave - G.sill, 0.07).translate(s * W, (G.eave + G.sill) / 2, v));
    const pts = Array.from({ length: ribs + 1 }, (_, k) => { const [a, b] = vault((k / ribs) * Math.PI); return new V(a, b, v); });
    bars.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), ribs * 2, i % (n) === 0 ? 0.06 : 0.035, 5));
  }
  for (const s of [-1, 1]) for (const y of [G.sill + 0.06, 1.95, G.eave]) bars.push(box(0.06, y === G.eave ? 0.12 : 0.05, G.d).translate(s * W, y, 0));
  for (const a of [0.45, 0.95, 1.35, Math.PI / 2, Math.PI - 1.35, Math.PI - 0.95, Math.PI - 0.45]) { const [x, y] = vault(a); bars.push(box(0.05, 0.05, G.d).translate(x, y, 0)); }
  for (const e of [-1, 1]) for (const u of [-3, -1.9, -door, door, 1.9, 3]) { const top = vault(Math.acos(Math.max(-1, Math.min(1, u / W))))[1]; if (Math.abs(u) === door && e > 0) { bars.push(box(0.09, top - F, 0.09).translate(u, (top + F) / 2, e * D)); continue; } bars.push(box(0.06, top - G.sill, 0.06).translate(u, (top + G.sill) / 2, e * D)); }
  bars.push(box(2 * door + 0.1, 0.1, 0.1).translate(0, 2.7, D)); for (const y of [1.95, G.eave]) for (const s of [-1, 1]) bars.push(box(W - door, 0.05, 0.05).translate(s * (door + (W - door) / 2), y, D)); bars.push(box(G.w, 0.05, 0.05).translate(0, 1.95, -D), box(G.w, 0.08, 0.08).translate(0, G.eave, -D));
  { const c = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, k) => new V(Math.cos((k / 12) * Math.PI) * door, 2.7 + Math.sin((k / 12) * Math.PI) * 0.62, D))); bars.push(new THREE.TubeGeometry(c, 16, 0.04, 5)); } // a fanlight over the door
  put(mergeGeometries(bars.map((b) => b.index ? b.toNonIndexed() : b).map((b) => { b.deleteAttribute("uv"); return b; }))!, white);
  /* a finial at each end of the ridge, and the open doors */
  for (const e of [-1, 1]) put(new THREE.SphereGeometry(0.11, 10, 8), white, 0, G.ridge + 0.12, e * D);
  for (const s of [-1, 1]) { const leaf = new THREE.Group(); leaf.position.set(s * door, F, D); leaf.rotation.y = s * 1.9; all.add(leaf); put(box(door - 0.04, 2.55, 0.05), white, -s * (door / 2), 1.28, 0, 0, leaf); }
  kit.shadowed(all);

  /* the glass, misted: more towards the bottom and in drifts where the warm air rises */
  const mist = kit.picture(fancy ? 512 : 256, (c, s) => {
    c.fillStyle = "#000"; c.fillRect(0, 0, s, s); const g = c.createLinearGradient(0, 0, 0, s); g.addColorStop(0, "rgba(255,255,255,0.18)"); g.addColorStop(0.6, "rgba(255,255,255,0.34)"); g.addColorStop(1, "rgba(255,255,255,0.58)"); c.fillStyle = g; c.fillRect(0, 0, s, s);
    const r = kit.dice(182); for (let i = 0; i < 260; i++) { const x = r() * s, y = r() * s, l = s * (0.02 + r() * 0.12); c.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.1})`; c.lineWidth = 1 + r() * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 3, y + l); c.stroke(); } // drops running down
    for (let i = 0; i < 90; i++) { const x = r() * s, y = r() * s, q = s * (0.03 + r() * 0.08), h = c.createRadialGradient(x, y, 0, x, y, q); h.addColorStop(0, "rgba(255,255,255,0.22)"); h.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = h; c.fillRect(x - q, y - q, 2 * q, 2 * q); }
  });
  mist.wrapS = mist.wrapT = THREE.RepeatWrapping;
  const glass = nm("mistedglass", new THREE.MeshStandardMaterial({ color: 0xe6f2ea, alphaMap: mist, transparent: true, opacity: 1, roughness: 0.18, metalness: 0, envMapIntensity: 1.2, depthWrite: false, side: THREE.DoubleSide }));
  const panes: THREE.BufferGeometry[] = [], H = G.ridge - G.eave;
  const mapped = (g: THREE.BufferGeometry, uv: (x: number, y: number, z: number) => [number, number]) => { const p = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < p.count; i++) t.setXY(i, ...uv(p.getX(i), p.getY(i), p.getZ(i))); return g; };
  for (const s of [-1, 1]) panes.push(mapped(new THREE.PlaneGeometry(G.d, G.eave - G.sill).rotateY((s * Math.PI) / 2).translate(s * W, (G.eave + G.sill) / 2, 0), (x, y, z) => [z / 3, (y - G.sill) / 3]));
  { const g = new THREE.CylinderGeometry(1, 1, G.d, ribs * 2, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * W, G.eave + Math.max(0, p.getY(i)) * H, p.getZ(i)); g.computeVertexNormals(); panes.push(mapped(g, (x, y, z) => [z / 3, (1 + Math.atan2(x / W, (y - G.eave) / H) * 1.6) / 3])); }
  for (const e of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(-W, G.sill); sh.lineTo(-W, G.eave); for (let k = 1; k < ribs; k++) { const [a, b] = vault(Math.PI - (k / ribs) * Math.PI); sh.lineTo(a, b); } sh.lineTo(W, G.eave); sh.lineTo(W, G.sill); if (e > 0) { sh.lineTo(door, G.sill); sh.lineTo(door, 3.32); sh.lineTo(-door, 3.32); sh.lineTo(-door, G.sill); } sh.closePath(); panes.push(mapped(new THREE.ShapeGeometry(sh).translate(0, 0, e * D), (x, y) => [x / 3, (y - G.sill) / 3])); }
  { const m = put(mergeGeometries(panes.map((g) => g.index ? g.toNonIndexed() : g))!, glass, 0, 0, 0, 0, loose); m.renderOrder = 2; }

  /* stands for the paintings, of old planks on two legs */
  for (const [u, v, face] of GLASS_STANDS) {
    const g = new THREE.Group(); g.position.set(u, F, v); g.rotation.y = face; all.add(g);
    put(box(0.98, 1.12, 0.05), timber, 0, 1.55, -0.035, 0, g); put(box(1.04, 0.06, 0.08), timber, 0, 2.13, -0.04, 0, g);
    for (const s of [-1, 1]) put(box(0.06, 2.16, 0.06), timber, s * 0.42, 1.08, -0.09, 0, g);
    const [x, z] = outOfGlass(u - Math.sin(face) * 0.1, v - Math.cos(face) * 0.1); kit.circs.push({ x, z, r: 0.3 });
  }

  /* the plants: unbaked, they live in the light of the glass */
  const plant = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
  const stemM = plant(0x5d7a3a), fanM = plant(0x2f5a3c, { side: THREE.DoubleSide, roughness: 0.55 }), violetFan = plant(0x5a3a6a, { side: THREE.DoubleSide }), capM = plant(0xd9b98c, { roughness: 0.8 }), capUnder = plant(0x9b6a8c, { roughness: 0.85 });
  const bulbM = plant(0xffb9a6, { emissive: new THREE.Color(0.55, 0.18, 0.16), emissiveIntensity: 0.6, roughness: 0.35 }), podM = plant(0xc9d9a0, { roughness: 0.5 }), eyeM = plant(0x1a1626, { roughness: 0.2, metalness: 0.1 }), ringM = plant(0xe6a63a, { roughness: 0.3, emissive: new THREE.Color(0.25, 0.13, 0.02) });
  const spots: [number, number][] = [];
  const free = (u: number, v: number) => !GLASS_STANDS.some(([a, b]) => Math.hypot(a - u, b - v) < 0.75);
  for (let i = 0; i < (fancy ? 90 : 50); i++) {
    const inRound = rnd() < 0.22, a = rnd() * 6.283, r = Math.sqrt(rnd()) * (GLASS_ROUND.r - 0.2), s = rnd() < 0.5 ? -1 : 1;
    const u = inRound ? Math.sin(a) * r : s * (GLASS_AISLE + 0.25 + rnd() * (GLASS_BEDS.out - GLASS_AISLE - 0.4)), v = inRound ? GLASS_ROUND.v + Math.cos(a) * r : GLASS_BEDS.v0 + 0.25 + rnd() * (GLASS_BEDS.v1 - GLASS_BEDS.v0 - 0.5);
    if (free(u, v) && spots.every(([p, q]) => Math.hypot(p - u, q - v) > 0.42)) spots.push([u, v]);
  }
  const stems: THREE.BufferGeometry[] = [], fans: THREE.BufferGeometry[] = [], violets: THREE.BufferGeometry[] = [], caps: THREE.BufferGeometry[] = [], unders: THREE.BufferGeometry[] = [], bulbs: THREE.BufferGeometry[] = [];
  const lookers: { head: THREE.Group; x: number; y: number; z: number; turn: number }[] = [];
  const stalk = (u: number, v: number, h: number, lean: THREE.Vector3, r0: number, r1: number) => { const top = new V(u, F + 0.28 + h, v).add(lean), c = new THREE.QuadraticBezierCurve3(new V(u, F + 0.25, v), new V(u, F + 0.28 + h * 0.6, v).addScaledVector(lean, 0.3), top), seg = 8, g = new THREE.TubeGeometry(c, seg, 1, 6), p = g.attributes.position, q = new V(); for (let a = 0; a <= seg; a++) { c.getPointAt(a / seg, q); const r = r0 + (r1 - r0) * (a / seg); for (let b = 0; b <= 6; b++) { const k = a * 7 + b; p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); } } g.deleteAttribute("uv"); stems.push(g); return top; };
  const leafShape = (() => { const g = new THREE.PlaneGeometry(1, 1, 4, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + 0.5, w = Math.sin(Math.PI * Math.min(1, y * 1.05)) * 0.5; p.setXYZ(i, x * w * 2, y, -0.35 * (x * 2) ** 2 * w - 0.25 * y * y); } g.computeVertexNormals(); g.deleteAttribute("uv"); return g; })();
  spots.forEach(([u, v], i) => {
    const kind = i % 6, lean = new V((rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.4);
    if (kind === 0 || kind === 3) { // a fan of broad leaves
      const k = 5 + Math.floor(rnd() * 4), big = 0.7 + rnd() * 0.9, list = rnd() < 0.3 ? violets : fans;
      for (let j = 0; j < k; j++) { const a = (j / k) * 6.283 + rnd(), m = new THREE.Matrix4().compose(new V(u, F + 0.27, v), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5 - rnd() * 0.5, a, 0, "YXZ")), new V(big * 0.6, big * (1 + rnd() * 0.5), big)); list.push(leafShape.clone().applyMatrix4(m)); }
    } else if (kind === 1) { // a tower of soft caps, one above another
      const h = 0.6 + rnd() * 1.6; stalk(u, v, h, lean, 0.07, 0.04);
      for (let j = 0; j < 3 + Math.floor(rnd() * 3); j++) { const t = 0.35 + (j / 5) * 0.65, r = 0.32 * (1.15 - t) + 0.08, y = F + 0.28 + h * t; caps.push(new THREE.SphereGeometry(r, 14, 6, 0, 6.283, 0, 1.25).translate(u + lean.x * t, y, v + lean.z * t)); unders.push(new THREE.CircleGeometry(r * 0.95, 14).rotateX(Math.PI / 2).translate(u + lean.x * t, y + r * 0.3, v + lean.z * t)); }
    } else if (kind === 2) { // tall stems with glowing bulbs
      for (let j = 0; j < 3; j++) { const l = new V((rnd() - 0.5) * 0.7, 0, (rnd() - 0.5) * 0.7), top = stalk(u, v, 1.0 + rnd() * 1.4, l, 0.025, 0.015); bulbs.push(new THREE.SphereGeometry(0.07 + rnd() * 0.06, 10, 8).scale(1, 1.3, 1).translate(top.x, top.y, top.z)); }
    } else { // a pod on a stalk, that watches
      const h = 0.9 + rnd() * 0.9, top = stalk(u, v, h, lean, 0.05, 0.035), head = new THREE.Group(); head.position.copy(top); loose.add(head);
      put(new THREE.SphereGeometry(0.17, 16, 12), podM, 0, 0, 0, 0, head); put(new THREE.CircleGeometry(0.09, 16), ringM, 0, 0, 0.168, 0, head); put(new THREE.CircleGeometry(0.05, 14), eyeM, 0, 0, 0.171, 0, head);
      for (const s of [-1, 1]) put(new THREE.SphereGeometry(0.17, 12, 6, 0, 6.283, 0, 0.55).rotateX(s * 1.2 - Math.PI / 2 + 1.57), fanM, 0, 0, 0, 0, head); // two lids
      lookers.push({ head, x: top.x, y: top.y, z: top.z, turn: rnd() * 6.283 });
    }
  });
  for (const [list, m] of [[stems, stemM], [fans, fanM], [violets, violetFan], [caps, capM], [unders, capUnder], [bulbs, bulbM]] as const) if (list.length) { const q = put(mergeGeometries(list.map((g) => g.index ? g.toNonIndexed() : g).map((g) => { g.deleteAttribute("uv"); return g; }))!, m, 0, 0, 0, 0, loose); q.castShadow = true; q.receiveShadow = true; }

  /* steam, rising slowly and thinning towards the roof */
  const N = fancy ? 220 : 110, pos = new Float32Array(N * 3), own = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos.set([(rnd() - 0.5) * (G.w - 0.8), F + rnd() * 4.5, (rnd() - 0.5) * (G.d - 0.8)], i * 3); own[i] = rnd(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); sg.setAttribute("own", new THREE.BufferAttribute(own, 1));
  const tick = { value: 0 }, near = { value: 0 };
  const steam = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: { tick, near }, transparent: true, depthWrite: false,
    vertexShader: `attribute float own; uniform float tick; varying float a; void main() { vec3 p = position; float t = fract(own + tick * (0.02 + 0.02 * own)); p.y = ${F.toFixed(2)} + t * 5.2; p.x += sin(tick * 0.3 + own * 30.0) * 0.4; p.z += cos(tick * 0.25 + own * 20.0) * 0.4; vec4 v = modelViewMatrix * vec4(p, 1.0); a = sin(t * 3.1416) * smoothstep(0.3, 1.5, -v.z); gl_PointSize = (90.0 + 120.0 * own) / max(0.5, -v.z); gl_Position = projectionMatrix * v; }`,
    fragmentShader: "uniform float near; varying float a; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.96, 0.97, 0.95), a * near * 0.07 * smoothstep(0.5, 0.0, d)); }" }));
  steam.frustumCulled = false; steam.renderOrder = 3; loose.add(steam);

  const eye = new V(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), up = new V(0, 1, 0);
  return {
    group: all, loose, lookers: lookers.length,
    update(t: number, dt: number, cam: THREE.Vector3) {
      const d = Math.hypot(cam.x - G.x, cam.z - G.z); tick.value = t; near.value = 1 - THREE.MathUtils.smoothstep(d, 10, 22); steam.visible = near.value > 0;
      if (d > 26) return; loose.worldToLocal(eye.copy(cam));
      const calm = kit.calm(), k = 1 - Math.exp(-dt * (calm ? 0.8 : 2.2));
      for (const l of lookers) {
        const dx = eye.x - l.x, dz = eye.z - l.z, close = Math.hypot(dx, dz) < 5.5;
        if (close) m4.lookAt(new V(l.x, l.y, l.z), eye, up); else m4.makeRotationY(l.turn + Math.sin(t * 0.2 + l.turn) * 0.6);
        if (close) { q.setFromRotationMatrix(m4); q.multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.PI)); } else q.setFromRotationMatrix(m4);
        l.head.quaternion.slerp(q, k);
      }
    },
    wipe() { for (const g of [all, loose]) { g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.Points).isPoints) m.geometry.dispose(); }); g.removeFromParent(); } },
  };
}
