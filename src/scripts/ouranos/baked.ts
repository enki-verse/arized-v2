/*
 * Baked light. The buildings are modelled in code, sent to Blender (exportForBake), where their edges are
 * softened and the sky light and bounced sunlight falling on them is calculated once (blender/bake.py).
 * applyBake() then swaps the baked buildings in. Direct sun stays live, so its shadows stay crisp.
 *
 * Every surface to bake sits under a group with userData.area and wears a material with a name.
 */
import * as THREE from "three";
import { between, sameShape, sortPlaces } from "./squares";
import { asset } from "../../lib/asset";
import { loadPacked, PACKED } from "./packed";
import { loadMeshes, shadowOnly } from "./scanned";
import { DUSK_LIGHT, withDusk } from "./dusk";

export const AREAS = ["court", "rotunda", "hall-e", "hall-w", "outer"] as const;
const areaOf = (o: THREE.Object3D | null): string | undefined => (o ? o.userData.area ?? areaOf(o.parent) : undefined);
const matOf = (m: THREE.Mesh) => m.material as THREE.Material;
function bakeable(scene: THREE.Scene) {
  const out: { area: string; m: THREE.Mesh }[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material) || !m.material.name) return;
    const area = areaOf(m);
    if (area) out.push({ area, m });
  });
  return out;
}

/** Everything Blender needs, as a GLB: one node per piece, named area|material|kind|n, plus where things grow. */
export async function exportForBake(scene: THREE.Scene, planted: Record<string, THREE.Matrix4[]>) {
  const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
  const root = new THREE.Scene(), plain = new THREE.MeshStandardMaterial(), im4 = new THREE.Matrix4();
  let n = 0;
  for (const { area, m } of bakeable(scene)) {
    const kind = m.userData.column ? "column" : m.userData.strip ? "strip" + m.userData.strip : "piece"; // a strip keeps its own unwrapping: around, and along the profile
    const inst = m as THREE.InstancedMesh, count = inst.isInstancedMesh ? inst.count : 1;
    for (let i = 0; i < count; i++) {
      const c = new THREE.Mesh(m.geometry, plain);
      c.matrixAutoUpdate = false;
      c.matrix.copy(m.matrixWorld);
      if (inst.isInstancedMesh) { inst.getMatrixAt(i, im4); c.matrix.multiply(im4); }
      c.name = [area, matOf(m).name, kind, n++].join("|");
      root.add(c);
    }
  }
  const glb = (await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: false })) as ArrayBuffer;
  return { glb, planted: Object.fromEntries(Object.entries(planted).map(([k, v]) => [k, v.map((m) => m.elements)])) };
}

/** Brightest irradiance a light map can hold (RANGE in blender/bake.py). */
const RANGE = 6;
const replaceAmbient = (irradiance: string, steady = false) => `#include <lights_fragment_maps>
  ${irradiance}
  ${steady ? "" : DUSK_LIGHT}
  #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    radiance *= clamp(dot(irradiance, vec3(0.333)) * 0.9, 0.0, 1.0); // sheltered stone cannot mirror the open sky
  #endif`;
/** How the eye settles indoors. A small whitewashed room: brighten its shade and hold back the glare around the windows. */
const CHAPEL_EYE = "2.3 / (1.0 + 0.5 * dot(irradiance, vec3(0.333)))";
/** The painted halls: deep colours swallow the light, so their shade is lifted a good deal and the floor only a little. */
const HALL_EYE = "1.45 / sqrt(max(dot(irradiance, vec3(0.333)), 0.03))";
/** A copy of a material that takes its general light from a light map instead of the scene's even glow. `room` is a GLSL test on vRoom, the place in the world: true indoors. */
function litVariant(src: THREE.MeshStandardMaterial, map: THREE.Texture, room?: string, eye = CHAPEL_EYE, steady = false) {
  const m = src.clone();
  if (m.side === THREE.BackSide) m.side = THREE.FrontSide; // Blender turns the dome's lining to face inward
  m.lightMap = map; m.lightMapIntensity = RANGE;
  const made = src.onBeforeCompile; // as it is now: what is done to `src` from here on, such as growing dark with the lamp, is done to the copy too
  m.onBeforeCompile = (sh, r) => {
    made.call(src, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_maps>", replaceAmbient("irradiance = lightMapIrradiance;" + (room ? `
      if (${room}) irradiance *= ${eye};` : ""), steady)); withDusk(sh);
    if (room) {
      sh.vertexShader = "varying vec3 vRoom;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vRoom = (modelMatrix * vec4(position, 1.0)).xyz;");
      sh.fragmentShader = "varying vec3 vRoom;\n" + sh.fragmentShader;
    }
  };
  m.customProgramCacheKey = () => src.customProgramCacheKey() + "|map" + (room ? "|room" + eye : "") + (steady ? "|steady" : "");
  return m;
}
/** For things in a room that move, or are too many to bake: their general light is worked out from `irradiance`, a GLSL expression that may use vRoomN, the way a surface faces. */
export function roomLit(m: THREE.MeshStandardMaterial, irradiance: string) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_maps>", replaceAmbient(`{ vec3 vRoomN = inverseTransformDirection(normal, viewMatrix); irradiance = ${irradiance}; }`)); withDusk(sh);
  };
  m.customProgramCacheKey = () => key + "|room" + irradiance;
  return m;
}
/** Columns share one shape and one picture: each has a strip of light, angle across and height upward. */
function columnMaterial(src: THREE.MeshStandardMaterial, strips: THREE.Texture, count: number, height: number) {
  const m = src.clone();
  const made = src.onBeforeCompile; // as it is now: what is done to `src` from here on, such as growing dark with the lamp, is done to the copy too
  m.onBeforeCompile = (sh, r) => {
    made.call(src, sh, r);
    sh.uniforms.tStrips = { value: strips };
    sh.uniforms.uTall = { value: height };
    sh.vertexShader = "attribute float strip; varying vec4 vStrip;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vStrip = vec4(position, strip);");
    sh.fragmentShader = "uniform sampler2D tStrips; uniform float uTall; varying vec4 vStrip;\n" + sh.fragmentShader.replace("#include <lights_fragment_maps>", replaceAmbient(`{
      vec2 st = vec2(atan(vStrip.x, vStrip.z) / 6.28318530718, clamp(vStrip.y / uTall, 0.011, 0.989));
      irradiance = texture2D(tStrips, vec2(st.x, (floor(vStrip.w + 0.5) + st.y) / ${count.toFixed(1)})).rgb * ${RANGE.toFixed(1)};
    }`)); withDusk(sh);
  };
  m.customProgramCacheKey = () => src.customProgramCacheKey() + "|column";
  return m;
}

/** Light falling on the ground, seen from above: shared by the meadow, its paths, grass and flowers. */
const evenLight = new THREE.DataTexture(new Uint8Array([118, 122, 130, 255]), 1, 1);
evenLight.colorSpace = THREE.SRGBColorSpace; evenLight.needsUpdate = true;
/** A square of ground and the picture of its light: the middle and the width in metres (GROUNDS in blender/bake.py). */
export type Ground = { name: string; x: number; z: number; span: number; light: { value: THREE.Texture } };
export const HOME_GROUND: Ground = { name: "ground", x: 0, z: 0, span: 272, light: { value: evenLight } };
export const FAR_GROUND: Ground = { name: "far-ground", x: -42, z: -130, span: 352, light: { value: evenLight } };
/** Make a material take its general light from the ground's light map at its place in the world. `open`: how much of the sky reaches it at the least, for what stands above ground that lies in deep shade. */
export function groundLit(m: THREE.MeshStandardMaterial, on = HOME_GROUND, open = 0) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r);
    sh.uniforms.tGround = on.light;
    sh.vertexShader = "varying vec2 vGL;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      {
        #ifdef USE_INSTANCING
          vec4 gw = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 gw = modelMatrix * vec4(position, 1.0);
        #endif
        vGL = (gw.xz - vec2(${on.x.toFixed(1)}, ${on.z.toFixed(1)})) / ${on.span.toFixed(1)} + 0.5;
      }`);
    sh.fragmentShader = "uniform sampler2D tGround; varying vec2 vGL;\n" + sh.fragmentShader
      .replace("#include <lights_fragment_maps>", replaceAmbient(`irradiance = texture2D(tGround, vGL).rgb * ${RANGE.toFixed(1)};${open ? ` irradiance = max(irradiance, vec3(0.97, 1.11, 1.4) * ${open.toFixed(2)});` : ""}`)); withDusk(sh);
  };
  m.customProgramCacheKey = () => key + "|" + on.name + (open ? open.toFixed(2) : "");
  return m;
}

const loader = new THREE.TextureLoader();
export async function loadLight(name: string) {
  const t = PACKED && name.endsWith("-s") ? await new Promise<THREE.Texture>((done, failed) => loadPacked(`/light/${name.slice(0, -2)}`, done, failed)) : await loader.loadAsync(asset(`/light/${name}.webp`));
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
  return t;
}

/** Swap each area's code-built pieces for the baked ones. */
export async function applyBake(scene: THREE.Scene, small: boolean, chapelRoom: string) {
  const all = bakeable(scene), here = AREAS.filter((area) => all.some((a) => a.area === area)); if (!here.length) return; // a phone on the second land has none of the first
  const strips = await loadLight("columns");
  strips.wrapS = THREE.RepeatWrapping; strips.generateMipmaps = false; strips.minFilter = THREE.LinearFilter;
  const columns = all.filter((a) => a.m.userData.column), rows = new Map<string, number[]>();
  columns.forEach(({ area, m }, i) => { const k = area + m.geometry.uuid; rows.set(k, [...(rows.get(k) ?? []), i]); });
  for (const list of rows.values()) {
    const one = columns[list[0]].m;
    one.geometry.computeBoundingBox();
    const mat = columnMaterial(one.material as THREE.MeshStandardMaterial, strips, columns.length, one.geometry.boundingBox!.max.y), plain = one.geometry.userData.plain as THREE.BufferGeometry;
    for (const some of sortPlaces(list.map((i) => columns[i].m.matrixWorld), 30)) for (const [shape, from, to] of [[one.geometry, 0, 36], [plain, 36, Infinity]] as const) {
      const g = sameShape(shape); g.setAttribute("strip", new THREE.InstancedBufferAttribute(new Float32Array(some.map((k) => list[k])), 1));
      const im = new THREE.InstancedMesh(g, mat, some.length);
      some.forEach((k, n) => im.setMatrixAt(n, columns[list[k]].m.matrixWorld));
      im.receiveShadow = true; im.name = "columns"; scene.add(im); between(im, from, to, "trees");
    }
    // the shadow comes from a slimmer stand-in, so the fine flutes are not speckled by their own shadow
    const slim = new THREE.InstancedMesh(one.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), list.length), m4 = new THREE.Matrix4();
    list.forEach((i, k) => slim.setMatrixAt(k, m4.copy(columns[i].m.matrixWorld).scale(new THREE.Vector3(0.5, 1, 0.5))));
    slim.castShadow = true; slim.visible = false;
    scene.add(slim); shadowOnly.push(slim);
    for (const i of list) columns[i].m.removeFromParent();
  }
  await Promise.all(here.map((area) => swapArea(scene, all, area, small, area === "outer" ? chapelRoom : area.startsWith("hall") ? "true" : undefined, area.startsWith("hall") ? HALL_EYE : CHAPEL_EYE)));
}
/** Lit by lanterns, not the sky: the evening leaves them as they are. */
const STEADY = new Set(["caverns"]);
/** Put one area's baked pieces in place of those built in code. They go where the code-built ones hung. */
async function swapArea(scene: THREE.Object3D, all: ReturnType<typeof bakeable>, area: string, small: boolean, room?: string, eye?: string) {
  const steady = STEADY.has(area);
  const pieces = all.filter((a) => a.area === area && !a.m.userData.column && matOf(a.m).type === "MeshStandardMaterial");
  const got = await Promise.all([loadLight(area + (small ? "-s" : "")), loadMeshes(`baked-${area}`)]).catch((e) => console.warn("Ouranos: no baked light for", area, e));
  if (!got) return; // keep the pieces built in code
  const [map, meshes] = got, swapped = new Set<string>();
  map.channel = 1;
  for (const [name, geo] of meshes) {
    const src = pieces.find((p) => name.includes(`_${matOf(p.m).name}_`))?.m.material as THREE.MeshStandardMaterial | undefined;
    if (!src) { console.warn("Ouranos: no material for", name); continue; }
    swapped.add(src.name);
    // glass and gilding are all reflection, so they keep mirroring the sky
    const m = new THREE.Mesh(geo, /glass|gold/.test(src.name) ? src : litVariant(src, map, room, eye, steady));
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  for (const p of pieces) if (swapped.has(matOf(p.m).name)) p.m.removeFromParent();
    else console.warn("Ouranos: kept unbaked", area, matOf(p.m).name); // better plainly lit than missing
}
/** The same for one building of the second land, which comes later. `parent` lets a room be hidden when nobody is near. */
export async function bakeLater(scene: THREE.Scene, parent: THREE.Object3D, area: string, small: boolean, room?: string, eye?: string) {
  await swapArea(parent, bakeable(scene).filter((a) => a.area === area), area, small, room, eye);
}
