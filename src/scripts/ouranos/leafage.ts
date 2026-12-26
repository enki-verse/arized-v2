/* Leaves drawn here rather than scanned: a thick covering for clipped hedges and for the crown of the arch, laid on in small sprays. */
import * as THREE from "three";
import { FAR_GROUND, groundLit } from "./baked";
import type { Kit } from "./kit";

/** One pointed leaf: a lit half and a darker half either side of a pale rib. `tone`: from deep in the hedge (0) to its outside (1). */
function leaf(c: CanvasRenderingContext2D, x: number, y: number, l: number, turn: number, tone: number, r: () => number) {
  const w = l * (0.34 + r() * 0.1), h = 80 + r() * 24 - tone * 6, s = 27 + r() * 13, b = 14 + tone * 17 + r() * 5, half = (up: number, k: number) => { c.fillStyle = `hsl(${h} ${s}% ${b * k}%)`; c.beginPath(); c.moveTo(-l / 2, 0); c.bezierCurveTo(-l * 0.22, w * 0.72 * up, l * 0.22, w * 0.55 * up, l / 2, 0); c.closePath(); c.fill(); };
  c.save(); c.translate(x, y); c.rotate(turn); half(-1, 1.18); half(1, 0.84);
  c.strokeStyle = `hsl(${h - 6} ${s}% ${b * 1.5}% / 0.55)`; c.lineWidth = Math.max(0.6, l * 0.025); c.beginPath(); c.moveTo(-l / 2, 0); c.lineTo(l * 0.42, 0); c.stroke(); c.restore();
}
export function makeLeafage(kit: Kit) {
  const S = kit.fancy ? 512 : 256, k = S / 512;
  const thick = kit.picture(S, (c, D) => { const r = kit.dice(141); c.fillStyle = "#10150a"; c.fillRect(0, 0, D, D); for (let i = 0; i < 2600; i++) { const x = r() * D, y = r() * D, l = (26 + r() * 20) * k, a = r() * 6.28, t = (i / 2600) * (0.3 + 0.6 * r()); for (const u of [-D, 0, D]) for (const v of [-D, 0, D]) if (x + u > -50 && x + u < D + 50 && y + v > -50 && y + v < D + 50) leaf(c, x + u, y + v, l, a, t, r); } });
  thick.wrapS = thick.wrapT = THREE.RepeatWrapping; thick.anisotropy = 4;
  const spray = kit.picture(S, (c, D) => { // a few twigs from one corner, each with leaves in pairs
    const r = kit.dice(142); c.clearRect(0, 0, D, D); c.lineCap = "round";
    for (let q = 0; q < 7; q++) {
      let x = D * (0.36 + r() * 0.28), y = D * (0.62 + r() * 0.3), a = -Math.PI / 2 + (q - 3) * 0.44 + (r() - 0.5) * 0.4; const n = 6 + Math.floor(r() * 3), step = (D * (0.5 + r() * 0.16)) / n;
      for (let i = 0; i < n; i++) { const nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step, t = i / n, l = (64 - 26 * t + r() * 12) * k; c.strokeStyle = "#4a3f24"; c.lineWidth = (3.2 - 2 * t) * k; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); for (const e of [-1, 1]) { const b = a + e * (0.75 + r() * 0.35); leaf(c, nx + Math.cos(b) * l * 0.46, ny + Math.sin(b) * l * 0.46, l, b, 0.3 + 0.7 * t * (0.6 + 0.4 * r()), r); } x = nx; y = ny; a += (r() - 0.5) * 0.35; }
      leaf(c, x + Math.cos(a) * 14 * k, y + Math.sin(a) * 14 * k, 34 * k, a, 1, r);
    }
  });
  spray.anisotropy = 4;
  /** Lit by the ground's light map, but as leaves are: never quite black on the far side of the sun. */
  const leafy = (m: THREE.MeshStandardMaterial) => {
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0")).replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * 0.07;"); };
    m.customProgramCacheKey = () => "leafy"; return groundLit(m, FAR_GROUND, 0.95);
  };
  const core = leafy(new THREE.MeshStandardMaterial({ map: thick, vertexColors: true, roughness: 0.9, envMapIntensity: 0.5 })), cards = leafy(kit.sway(new THREE.MeshStandardMaterial({ map: spray, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.8, envMapIntensity: 0.5 }), 0.012, 0.6));
  const card = new THREE.PlaneGeometry(1, 1, 2, 1); { const p = card.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -0.55 * p.getX(i) ** 2); const n = card.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, p.getX(i) * 0.5, p.getY(i) * 0.5, 0.86); }
  return {
    core,
    /** Sprays at these places, each facing its way: `size` across, tinted a little differently. */
    lay(list: { p: THREE.Vector3; n: THREE.Vector3; s: number; k: number }[], seed: number, tilt = 0.75) {
      const im = new THREE.InstancedMesh(card, cards, list.length), r = kit.dice(seed), m = new THREE.Matrix4(), o = new THREE.Object3D(), c = new THREE.Color(), v = new THREE.Vector3();
      list.forEach((q, i) => { o.position.copy(q.p); v.set(q.n.x + (r() - 0.5) * tilt, q.n.y + (r() - 0.35) * tilt, q.n.z + (r() - 0.5) * tilt).add(q.p); o.lookAt(v); o.rotateZ((r() - 0.5) * 2.6); o.scale.setScalar(q.s * (0.8 + r() * 0.45)); o.updateMatrix(); im.setMatrixAt(i, m.copy(o.matrix)); im.setColorAt(i, c.setRGB(1.0 + r() * 0.35, 1.0 + r() * 0.2, 0.85 + r() * 0.2).multiplyScalar(q.k)); });
      im.receiveShadow = true; im.castShadow = false; im.computeBoundingSphere(); return im;
    },
  };
}
export type Leafage = ReturnType<typeof makeLeafage>;
