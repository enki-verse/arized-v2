/*
 * Two things to look through. An empty frame stands behind the chapel: from one spot the house on the hill sits in it just as Ari painted
 * it, and "Ouranous" comes up over the real view. And from the telescope on the far shore, "Floating Castle" can be found among the clouds.
 */
import * as THREE from "three";
import { groundLit } from "./baked";
import type { Kit } from "./kit";
import { CASTLE } from "./shelters";
import { HOUSE } from "./house-map";

const S = THREE.MathUtils.smoothstep;
/** Where one stands: the eye, `off` metres before a frame `wide` across. In the painting the house's drum is 0.227 of its width, 0.357 from its left edge. */
export const FRAME = (() => {
  const x = 9.5, z = -62.5, wide = 1.25, far = Math.hypot(HOUSE.x - x, HOUSE.z - z), off = (wide * 0.227 * far) / 31.5, bearing = Math.atan2(HOUSE.x - x, HOUSE.z - z) - Math.atan(((0.5 - 0.357) * wide) / off); // the house stands left of the middle
  return { x, z, wide, tall: wide / 0.805, off, bearing, at: { x: x + Math.sin(bearing) * off, z: z + Math.cos(bearing) * off }, far };
})();

export function makeFrame(to: THREE.Object3D, kit: Kit, picture: string) {
  const F = FRAME, g = new THREE.Group(), y = kit.homeGround(F.x, F.z), eye = y + 1.65, gy = kit.homeGround(F.at.x, F.at.z), box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  // its height, so that the top of the dome is where it is in the painting
  const top = ((56.7 - eye) / F.far) * F.off, mid = eye + top - (0.5 - 0.2875) * F.tall; g.position.set(F.at.x, mid, F.at.z); g.rotation.y = F.bearing + Math.PI; to.add(g);
  const gilt = groundLit(new THREE.MeshStandardMaterial({ color: 0xc8963c, roughness: 0.42, metalness: 0.65 })), oak = groundLit(new THREE.MeshStandardMaterial({ map: kit.scan("old_planks_02_col", true), color: new THREE.Color(1.5, 1.3, 1.1), roughness: 0.9 })), add = (geo: THREE.BufferGeometry, m: THREE.Material, px: number, py: number, pz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(px, py, pz); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  { // a moulding all the way round, mitred
    const w = F.wide / 2, h = F.tall / 2, prof: [number, number][] = [[0, -0.03], [0, 0.02], [0.015, 0.03], [0.03, 0.026], [0.05, 0.05], [0.085, 0.058], [0.105, 0.045], [0.11, 0.0], [0.11, -0.03]], P: number[] = [], I: number[] = [], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4], k = P.length / 3; for (const [o, d] of prof) P.push(a[0] * (w + o), a[1] * (h + o), d, b[0] * (w + o), b[1] * (h + o), d); for (let j = 0; j + 1 < prof.length; j++) { const q = k + j * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4], k = P.length / 3; P.push(a[0] * w, a[1] * h, -0.03, b[0] * w, b[1] * h, -0.03, b[0] * (w + 0.11), b[1] * (h + 0.11), -0.03, a[0] * (w + 0.11), a[1] * (h + 0.11), -0.03); I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); const flat = geo.toNonIndexed(); flat.computeVertexNormals(); (gilt as THREE.MeshStandardMaterial).side = THREE.DoubleSide; add(flat, gilt, 0, 0);
  }
  const foot = gy - 0.4 - mid, side = F.wide / 2 + 0.16;
  for (const e of [-1, 1]) add(box(0.09, F.tall / 2 + 0.2 - foot, 0.09), oak, e * side, (F.tall / 2 + 0.2 + foot) / 2, -0.02);
  add(box(2 * side + 0.3, 0.08, 0.1), oak, 0, -F.tall / 2 - 0.17, -0.02);
  // where to stand: a stone with two hollows that many feet have worn
  const slab = new THREE.CylinderGeometry(0.46, 0.5, 0.16, 40, 1), rock = groundLit(kit.surface(new THREE.MeshStandardMaterial({ color: 0xcdbba0, roughness: 0.9 }), "marble")), s = new THREE.Mesh(slab, rock), hollow = groundLit(new THREE.MeshStandardMaterial({ color: 0x9c8a70, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
  s.position.set(F.x, y + 0.0, F.z); s.receiveShadow = true; to.add(s);
  for (const e of [-1, 1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.06, 20).scale(1, 2.1, 1).rotateX(-Math.PI / 2), hollow); f.position.set(F.x + Math.cos(F.bearing) * e * 0.11, y + 0.082, F.z - Math.sin(F.bearing) * e * 0.11); f.rotation.y = F.bearing + e * 0.1; f.receiveShadow = true; to.add(f); }
  { const c = Math.cos(F.bearing), n = Math.sin(F.bearing); kit.segs.push({ ax: F.at.x - c * side, az: F.at.z + n * side, bx: F.at.x + c * side, bz: F.at.z - n * side, r: 0.12 }); }

  /* the painting, once somebody stands there */
  const glass = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), sheet = new THREE.Mesh(new THREE.PlaneGeometry(F.wide, F.tall), glass), way = new THREE.Vector3(Math.sin(F.bearing), 0, Math.cos(F.bearing)), v = new THREE.Vector3(); sheet.visible = false; sheet.renderOrder = 5; g.add(sheet); let asked = false;
  return {
    /** How much of the painting shows, from 0 to 1. */
    get shown() { return glass.opacity; },
    update(dt: number, cam: THREE.Vector3) {
      v.copy(g.position).sub(cam); const d = v.length(); if (d > 14) { sheet.visible = false; glass.opacity = 0; return; }
      if (!asked && d < 12) { asked = true; new THREE.TextureLoader().load(picture, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; glass.map = t; glass.needsUpdate = true; }); }
      const flat = v.y; v.y = 0; const fore = v.dot(way), aside = Math.hypot(v.x - way.x * fore, v.z - way.z * fore) / Math.max(0.3, fore); void flat;
      const want = glass.map && fore > 0.45 ? (1 - S(aside, 0.09, 0.26)) * (1 - S(fore, F.off * 1.9, F.off * 3)) : 0;
      glass.opacity += (want - glass.opacity) * Math.min(1, dt * (want > glass.opacity ? 0.9 : 2.4)); if (dt === 0) glass.opacity = want; sheet.visible = glass.opacity > 0.004;
    },
  };
}

/** The castle far out among the clouds: a speck to the naked eye, cut out of the painting; the whole painting comes up round it once it has been found. */
export function makeCastle(to: THREE.Object3D, from: THREE.Vector3, small: string, whole: string) {
  const C = CASTLE, g = new THREE.Group(), IN = { x0: 0.257, x1: 0.7907, y0: 0.0558, y1: 0.5483, tall: 1.2436 }; // where the castle is in the painting, and the painting's height for a width of 1
  const dir = new THREE.Vector3(-Math.sin(C.yaw) * Math.cos(C.pitch), Math.sin(C.pitch), -Math.cos(C.yaw) * Math.cos(C.pitch)); g.position.copy(from).addScaledVector(dir, C.far); g.lookAt(from); to.add(g);
  const W = C.wide / (IN.x1 - IN.x0), H = W * IN.tall, load = (u: string, m: THREE.MeshBasicMaterial) => new THREE.TextureLoader().load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; m.map = t; m.needsUpdate = true; m.visible = true; });
  const far = new THREE.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false, visible: false, color: 0xe8ecf6 }), near = new THREE.Mesh(new THREE.PlaneGeometry(C.wide, H * (IN.y1 - IN.y0)), far); near.renderOrder = 2; g.add(near); load(small, far);
  const all = new THREE.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false, depthTest: false, visible: false, opacity: 0, toneMapped: false }), paper = new THREE.Mesh(new THREE.PlaneGeometry(W, H), all); paper.renderOrder = 6; paper.position.set((0.5 - (IN.x0 + IN.x1) / 2) * W, -(0.5 - (IN.y0 + IN.y1) / 2) * H, 0.5); g.add(paper); let asked = false;
  return {
    /** Fetch the painting itself: somebody has gone up to the telescope. */
    fetch() { if (!asked) { asked = true; load(whole, all); } },
    /** Drift a little; `found` from 0 to 1. */
    update(t: number, found: number) { near.position.y = 0.6 * Math.sin(t * 0.21) * (1 - found); all.opacity = found; paper.visible = found > 0.004; },
  };
}
