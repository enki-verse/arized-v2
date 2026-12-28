/*
 * Phones: one small shared set of simple materials in place of the many fine ones. A phone has to prepare a shader for every kind
 * of material it draws, and the fine materials come in well over a hundred kinds; these come in a few dozen. Each keeps its colour,
 * picture, baked light, transparency and sides. A material marked `userData.keep` (the paintings, whose pictures change) stays as it is,
 * and so does everything in a group marked `userData.fine` (the places underground, which are built one at a time).
 */
import * as THREE from "three";

const shared = new Map<string, THREE.Material>();
/** These are painted by their own shader, so a simple material would leave them blank: the turf, the library's vault, the caverns' rock. */
const PAINTED = new Set(["ground", "vault", "caverock"]);
/**
 * The same for every simple material, so it adds no kind of shader. Leaves and blades are lit alike from both sides, as the fine ones
 * are, and whatever has no baked light of its own gets a little of the sky's, or it would be black wherever the sun is behind it.
 */
function softly(m: THREE.MeshLambertMaterial) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0"))
      .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>
      #ifndef USE_LIGHTMAP
        #ifdef DOUBLE_SIDED
          irradiance += vec3(0.3, 0.32, 0.3);
        #else
          irradiance += vec3(0.1, 0.09, 0.08);
        #endif
      #endif`);
  };
  m.customProgramCacheKey = () => "plain";
  return m;
}
const id = (t: THREE.Texture | null | undefined) => t?.uuid ?? "-";
/** The simple material that stands for `m`, made once for every material that looks the same. */
export function plainOf(m: THREE.Material): THREE.Material {
  const s = m as THREE.MeshStandardMaterial;
  if (!s.isMeshStandardMaterial || m.userData.keep || PAINTED.has(m.name)) return m;
  const key = [id(s.map), id(s.lightMap), s.lightMapIntensity.toFixed(2), s.color.getHexString(), s.emissive.getHexString(), s.emissiveIntensity.toFixed(2), id(s.emissiveMap), id(s.alphaMap), s.vertexColors, s.transparent, s.opacity.toFixed(2), s.alphaTest, s.side, s.depthWrite, s.depthTest, s.colorWrite, s.visible, s.polygonOffset, s.polygonOffsetFactor, s.polygonOffsetUnits, s.blending, s.toneMapped, s.fog].join("|");
  let p = shared.get(key);
  if (!p) {
    p = softly(new THREE.MeshLambertMaterial({
      color: s.color, map: s.map, lightMap: s.lightMap, lightMapIntensity: s.lightMapIntensity * 0.75, emissive: s.emissive, emissiveIntensity: s.emissiveIntensity, emissiveMap: s.emissiveMap, alphaMap: s.alphaMap,
      vertexColors: s.vertexColors, transparent: s.transparent, opacity: s.opacity, alphaTest: s.alphaTest, side: s.side === THREE.BackSide ? THREE.FrontSide : s.side, depthWrite: s.depthWrite, fog: s.fog,
    }));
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
    const visit = (o: THREE.Object3D) => {
      if (!o.visible || o.userData.fine) return; // a group marked fine keeps its full materials, all the way down
      const m = o as THREE.Mesh;
      if (m.isMesh) { const f = m.material; lent.push([m, f]); m.material = Array.isArray(f) ? f.map(plainOf) : plainOf(f); }
      for (const c of o.children) visit(c);
    };
    visit(scene);
    try { draw(scene, camera); } finally { for (const [m, f] of lent) m.material = f; lent.length = 0; }
  };
}
