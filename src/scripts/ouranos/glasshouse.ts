/*
 * The glasshouse among the violet trees: a long house of white iron and misted glass on a low brick wall, warm and damp inside. In its beds
 * grow plants from Life World, bulbs and fans and towers of soft caps, and some of them turn to look at whoever walks down the aisle.
 * The Life World paintings stand among them.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GLASS_AISLE, GLASS_BEDS, GLASS_POTS, GLASS_ROUND, GLASS_STANDS, GLASSHOUSE as G, outOfGlass } from "./below-map";
import { slim } from "./lean";
import type { Kit } from "./kit";

const V = THREE.Vector3, box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** The roof's outline across the house: a half ellipse from the eaves to the ridge. */
const vault = (a: number) => [Math.cos(a) * (G.w / 2), G.eave + Math.sin(a) * (G.ridge - G.eave)] as const;

export function makeGlasshouse(to: THREE.Object3D, kit: Kit, eager = false) {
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
  // the great pots along the back walls, glazed a deep green, with soil to their brims
  { const glaze = nm("glaze", new THREE.MeshStandardMaterial({ color: 0x2f4a3c, roughness: 0.25, metalness: 0.05 })), pot = new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.33, 0.04], [0.42, 0.3], [0.44, 0.56], [0.41, 0.66], [0.43, 0.7], [0.4, 0.72], [0.38, 0.66]].map(([a, b]) => new THREE.Vector2(a, b)), fancy ? 28 : 16);
    for (const [u, v, r] of GLASS_POTS) { put(pot, glaze, u, F, v).scale.setScalar(r / 0.42); put(new THREE.CircleGeometry(0.38, 20).rotateX(-Math.PI / 2), soil, u, F + 0.65 * (r / 0.42), v); const [x, z] = outOfGlass(u, v); kit.circs.push({ x, z, r: r + 0.02 }); } }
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
  const doors = [-1, 1].map((s) => { const leaf = new THREE.Group(); leaf.position.set(s * door, F, D); leaf.rotation.y = s * 1.9; loose.add(leaf); put(box(door - 0.04, 2.55, 0.05), white, -s * (door / 2), 1.28, 0, 0, leaf); put(box(door - 0.2, 1.6, 0.02), new THREE.MeshStandardMaterial({ color: 0xe6f2ea, transparent: true, opacity: 0.35, roughness: 0.15 }), -s * (door / 2), 1.6, 0, 0, leaf); return { leaf, s }; }); // glazed doors, which open once the jungle is in
  kit.shadowed(all);

  /* the glass, misted: more towards the bottom and in drifts where the warm air rises */
  const mist = kit.picture(fancy ? 1024 : 256, (c, s) => {
    c.fillStyle = "#000"; c.fillRect(0, 0, s, s); const g = c.createLinearGradient(0, 0, 0, s); g.addColorStop(0, "rgba(255,255,255,0.86)"); g.addColorStop(0.5, "rgba(255,255,255,0.93)"); g.addColorStop(1, "rgba(255,255,255,0.98)"); c.fillStyle = g; c.fillRect(0, 0, s, s); // steamed right up, thickest low down
    const r = kit.dice(182);
    for (let i = 0; i < 70; i++) { const x = r() * s, y = r() * s, q = s * (0.04 + r() * 0.1), h = c.createRadialGradient(x, y, 0, x, y, q); h.addColorStop(0, "rgba(255,255,255,0.16)"); h.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = h; c.fillRect(x - q, y - q, 2 * q, 2 * q); } // drifts where the warm air rises
    c.globalCompositeOperation = "destination-out"; // runnels: where a drop has run, the glass shows clear
    for (let i = 0; i < (fancy ? 150 : 60); i++) { let x = r() * s, y = r() * s * 0.85; const l = s * (0.05 + r() * 0.3), w = (1 + r() * 2.2) * s / 1024; c.strokeStyle = `rgba(0,0,0,${0.25 + r() * 0.3})`; c.lineWidth = w * 2; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 10; k++) { x += (r() - 0.5) * w * 4; y += l / 10; c.lineTo(x, y); } c.stroke(); c.fillStyle = "rgba(0,0,0,0.6)"; c.beginPath(); c.arc(x, y, w * 2.2, 0, 7); c.fill(); }
    c.globalCompositeOperation = "source-over";
    for (let i = 0; i < (fancy ? 2600 : 500); i++) { const x = r() * s, y = r() * s, q = (0.6 + r() * r() * 3) * s / 1024; c.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.3})`; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); } // beads standing on the steam
  });
  mist.wrapS = mist.wrapT = THREE.RepeatWrapping; mist.colorSpace = THREE.NoColorSpace; // read as painted: an alpha map is not a colour
  const glass = nm("mistedglass", new THREE.MeshStandardMaterial({ color: 0xdfece4, emissive: 0x2c3a30, alphaMap: mist, transparent: true, opacity: 1, roughness: 0.55, metalness: 0, envMapIntensity: 1.2, depthWrite: false, side: THREE.DoubleSide }));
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

  /* the plants are a jungle of their own, fetched when somebody comes to the door (jungle.ts); until then the doors stay shut */
  let jungle: { group: THREE.Group; update: (dt: number, cam: THREE.Vector3) => void; wipe: () => void } | null = null, coming = false, open = 0, alive = true;
  const fetchJungle = () => { if (jungle || coming) return; coming = true; const grow = async () => { const { makeJungle } = await import("./jungle"), j = await makeJungle(kit, F); if (!alive) { j.wipe(); return; } if (!fancy) slim(j.group); jungle = j; loose.add(jungle.group); kit.reshade(); };
    void (eager ? grow() : kit.alone(grow)).catch((e) => console.warn("Ouranos: no jungle in the glasshouse", e)).finally(() => { coming = false; }); };
  if (eager) fetchJungle();
  const ready = new Promise<void>((done) => { if (!eager) return done(); const wait = () => (jungle || !coming ? done() : setTimeout(wait, 50)); wait(); });

  /* steam, rising slowly and thinning towards the roof */
  const N = fancy ? 220 : 110, pos = new Float32Array(N * 3), own = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos.set([(rnd() - 0.5) * (G.w - 0.8), F + rnd() * 4.5, (rnd() - 0.5) * (G.d - 0.8)], i * 3); own[i] = rnd(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); sg.setAttribute("own", new THREE.BufferAttribute(own, 1));
  const tick = { value: 0 }, near = { value: 0 };
  const steam = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: { tick, near }, transparent: true, depthWrite: false,
    vertexShader: `attribute float own; uniform float tick; varying float a; void main() { vec3 p = position; float t = fract(own + tick * (0.02 + 0.02 * own)); p.y = ${F.toFixed(2)} + t * 5.2; p.x += sin(tick * 0.3 + own * 30.0) * 0.4; p.z += cos(tick * 0.25 + own * 20.0) * 0.4; vec4 v = modelViewMatrix * vec4(p, 1.0); a = sin(t * 3.1416) * smoothstep(0.3, 1.5, -v.z); gl_PointSize = (90.0 + 120.0 * own) / max(0.5, -v.z); gl_Position = projectionMatrix * v; }`,
    fragmentShader: "uniform float near; varying float a; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.96, 0.97, 0.95), a * near * 0.07 * smoothstep(0.5, 0.0, d)); }" }));
  steam.frustumCulled = false; steam.renderOrder = 3; loose.add(steam);

  const eye = new V();
  return {
    group: all, loose, ready,
    update(t: number, dt: number, cam: THREE.Vector3) {
      const d = Math.hypot(cam.x - G.x, cam.z - G.z); tick.value = t; near.value = 1 - THREE.MathUtils.smoothstep(d, 10, 22); steam.visible = near.value > 0;
      if (d < 20) fetchJungle(); else if (d > 34 && jungle && !eager) { jungle.wipe(); jungle = null; }
      open += ((jungle ? 1 : 0) - open) * Math.min(1, dt * 1.5); for (const { leaf, s } of doors) leaf.rotation.y = s * 1.9 * open;
      if (d > 26 || !jungle) return; loose.worldToLocal(eye.copy(cam)); jungle.update(dt, eye);
    },
    wipe() { alive = false; jungle?.wipe(); jungle = null; for (const g of [all, loose]) { g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.Points).isPoints) m.geometry.dispose(); }); g.removeFromParent(); } },
  };
}
