/*
 * The weeping willow by the pond (blender/willow.py): every leaf is modelled, and its shoots hang free. A leaf's UV says how far
 * down its shoot it hangs and which shoot it is on, so that each tress swings from its top, a little after the one beside it.
 */
import * as THREE from "three";
import { plantScanned } from "./scanned";

/** `foliage` is the shared leaf material: thin, and glowing when the sun is behind it. */
export async function plantWillow(scene: THREE.Scene, ms: THREE.Matrix4[], o: { fancy: boolean; foliage: (map: THREE.Texture, sway: number) => THREE.MeshStandardMaterial; white: THREE.Texture; bark: THREE.MeshStandardMaterial }) {
  const leaf = o.foliage(o.white, 0), before = leaf.onBeforeCompile;
  leaf.alphaTest = 0; leaf.vertexColors = true; leaf.roughness = 0.52; leaf.color.setRGB(0.225, 0.335, 0.085);
  leaf.onBeforeCompile = (sh, r) => {
    before.call(leaf, sh, r);
    sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      {
        float hang = uv.x * 8.0, own = uv.y * 6.2832, k = 0.03 * hang + 0.022 * hang * hang;
        float gust = 0.5 + 0.5 * sin(uTime * 0.21 + position.x * 0.12) * sin(uTime * 0.13 + 1.7);
        vec2 way = position.xz * vec2(0.42, 0.31);
        float a = sin(uTime * 0.85 + way.x + way.y - hang * 0.32 + own * 0.12), b = sin(uTime * 1.35 - way.x + own - hang * 0.5);
        transformed.xz += k * (vec2(0.30, 0.16) * (0.35 + a) * gust + vec2(-0.05, 0.09) * b * (0.4 + gust));
        transformed.y += k * k * 0.05 * gust;
        transformed.xz += 0.010 * gust * sin(uTime * vec2(5.3, 6.1) + own * 7.0 + position.y * 11.0);
      }`);
  };
  leaf.customProgramCacheKey = () => "willow";
  const bark = o.bark.clone(); bark.color.setRGB(2.0, 1.9, 1.75);
  const t = await plantScanned(scene, { model: "scan-willow", ms, leaf, bark, radius: 6, finest: 2 }, o.fancy ? 48 : 0, o.fancy ? 95 : 26, o.fancy ? 200 : 90);
  if (o.fancy) void t.refine().catch((e) => console.warn("Ouranos: finer willow missing", e));
  return t;
}
