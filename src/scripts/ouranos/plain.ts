/*
 * Phones: one small shared set of simple materials in place of the many fine ones. A phone has to prepare a shader for every kind
 * of material it draws, and the fine materials come in well over a hundred kinds; these come in a few dozen. Each keeps its colour,
 * picture, baked light, transparency and sides. A material marked `userData.keep` (the paintings, whose pictures change) stays as it is.
 */
import * as THREE from "three";

const shared = new Map<string, THREE.Material>();
const id = (t: THREE.Texture | null | undefined) => t?.uuid ?? "-";
/** The simple material that stands for `m`, made once for every material that looks the same. */
export function plainOf(m: THREE.Material): THREE.Material {
  const s = m as THREE.MeshStandardMaterial;
  if (!s.isMeshStandardMaterial || m.userData.keep || m.name === "ground") return m; // the turf keeps its fine colouring: it is the land itself
  const key = [id(s.map), id(s.lightMap), s.lightMapIntensity.toFixed(2), s.color.getHexString(), s.emissive.getHexString(), s.emissiveIntensity.toFixed(2), id(s.emissiveMap), id(s.alphaMap), s.vertexColors, s.transparent, s.opacity.toFixed(2), s.alphaTest, s.side, s.depthWrite, s.depthTest, s.colorWrite, s.visible, s.polygonOffset, s.polygonOffsetFactor, s.polygonOffsetUnits, s.blending, s.toneMapped, s.fog].join("|");
  let p = shared.get(key);
  if (!p) {
    p = new THREE.MeshLambertMaterial({
      color: s.color, map: s.map, lightMap: s.lightMap, lightMapIntensity: s.lightMapIntensity * 0.75, emissive: s.emissive, emissiveIntensity: s.emissiveIntensity, emissiveMap: s.emissiveMap, alphaMap: s.alphaMap,
      vertexColors: s.vertexColors, transparent: s.transparent, opacity: s.opacity, alphaTest: s.alphaTest, side: s.side === THREE.BackSide ? THREE.FrontSide : s.side, depthWrite: s.depthWrite, fog: s.fog,
    });
    Object.assign(p, { depthTest: s.depthTest, colorWrite: s.colorWrite, visible: s.visible, polygonOffset: s.polygonOffset, polygonOffsetFactor: s.polygonOffsetFactor, polygonOffsetUnits: s.polygonOffsetUnits, blending: s.blending, toneMapped: s.toneMapped });
    p.name = s.name; shared.set(key, p);
  }
  return p;
}
/**
 * From now on the renderer draws every mesh with its simple material, and puts the fine one back as soon as it has drawn, so that
 * everything else (the baked light that finds pieces by their material, the paintings, the lamps) still sees the material it made.
 * The fine materials are never drawn, so their shaders are never made.
 */
export function usePlain(renderer: THREE.WebGLRenderer) {
  const draw = renderer.render.bind(renderer), lent: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
  renderer.render = (scene: THREE.Object3D, camera: THREE.Camera) => {
    scene.traverseVisible((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const f = m.material; lent.push([m, f]); m.material = Array.isArray(f) ? f.map(plainOf) : plainOf(f); });
    try { draw(scene, camera); } finally { for (const [m, f] of lent) m.material = f; lent.length = 0; }
  };
}
