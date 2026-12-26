/*
 * The turf of the second land: soft patches of green like the first island's, and over them what each kind of country lies on:
 * paths worn down to the earth, fallen needles under the pines, bare dust on the dry ridge, mud around the pond.
 * Where they lie comes from one small picture of the land; their ragged edges are worked out where they are seen.
 */
import * as THREE from "three";
import { FAR_GROUND, groundLit } from "./baked";
import { country, type Country, farGround, gold, MID, offDirt, offStone, POND, shore } from "./far-map";
import { byStream, ledge, pondEdge, PONDS } from "./garden-map";
import type { Kit } from "./kit";
import { nextFrame } from "./scanned";

const S = THREE.MathUtils.smoothstep;
/** Each country's green, over the common one: a share of it, and the colour itself. */
const GREEN: Partial<Record<Country, [number, number, number, number]>> = { wood: [0.7, 0.17, 0.21, 0.07], wet: [0.75, 0.13, 0.31, 0.07], scrub: [0.6, 0.43, 0.41, 0.2], heath: [0.6, 0.27, 0.37, 0.12], blossom: [0.6, 0.18, 0.34, 0.12], grove: [0.5, 0.34, 0.37, 0.12] };

/** Dirt (distance to its edge, from -1 to 3 metres; a crumbling line of it runs along the paving too), needles, dust and mud, over the whole square of the land. */
async function landPicture(fancy: boolean) {
  const n = fancy ? 704 : 440, data = new Uint8Array(n * n * 4), cell = FAR_GROUND.span / n;
  for (let j = 0; j < n; j++) {
    if (j % 44 === 43) await nextFrame();
    for (let i = 0; i < n; i++) {
      const x = FAR_GROUND.x - FAR_GROUND.span / 2 + (i + 0.5) * cell, z = FAR_GROUND.z - FAR_GROUND.span / 2 + (j + 0.5) * cell;
      const near = Math.hypot(x - POND.x, z - POND.z) < 28, brook = byStream(x, z)[0] - 0.9, hill = Math.abs(x + 68) < 22 && Math.abs(z + 158) < 26 ? Math.min(...PONDS.map((_, i) => pondEdge(i, x, z))) : 9, w = Math.min(near ? shore(x, z) : 9, 2 * Math.max(-0.4, brook), 2.4 * Math.max(-0.4, hill), ledge(x, z) ? 0.4 : 9);
      data.set([Math.min(1, Math.max(0, (Math.min(offDirt(x, z), offStone(x, z) + 0.25) + 1) / 4)) * 255, country("wood", x, z) * 255, country("scrub", x, z) * 255, (1 - S(w, -0.4, 2.6)) * 255], (j * n + i) * 4);
    }
  }
  const t = new THREE.DataTexture(data, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export async function makeFarGround(geo: THREE.BufferGeometry, kit: Kit) {
  const pos = geo.attributes.position as THREE.BufferAttribute, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    if (i % 12000 === 11999) await nextFrame();
    const x = pos.getX(i) + MID.x, z = pos.getZ(i) + MID.z, n = Math.sin(x * 0.37) * Math.cos(z * 0.29) * 0.5 + Math.sin(x * 1.3 + z * 0.8) * 0.25;
    const patch = 0.5 + 0.5 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) * Math.cos(z * 0.13 - x * 0.05), dry = Math.min(1, Math.max(0, farGround(x, z) * 0.03 + patch * 0.45 - 0.1));
    const c = [0.19 + dry * 0.16 + n * 0.03, 0.33 + dry * 0.07 + n * 0.04, 0.09 + dry * 0.05 + n * 0.02];
    for (const [k, [share, ...to]] of Object.entries(GREEN)) { const w = share * country(k as Country, x, z); if (w > 0) for (let q = 0; q < 3; q++) c[q] += (to[q] * (0.95 + n * 0.12) - c[q]) * w; }
    const g = gold(x, z) * 0.75; if (g > 0) for (let q = 0; q < 3; q++) c[q] += ([0.42, 0.35, 0.12][q] * (0.95 + n * 0.12) - c[q]) * g;
    col.set(c, i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));

  const mat = kit.surface(kit.nm("ground", new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })), "ground");
  const land = await landPicture(kit.fancy), earth = kit.scan("earth_col", true), needles = kit.scan("needles_col", true), before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r);
    Object.assign(sh.uniforms, { tLand: { value: land }, tEarth: { value: earth }, tNeedles: { value: needles } });
    sh.fragmentShader = "uniform sampler2D tLand, tEarth, tNeedles;\n" + sh.fragmentShader.replace("#include <roughnessmap_fragment>", `{
        vec4 on = texture2D(tLand, (vSWP.xz - vec2(${FAR_GROUND.x.toFixed(1)}, ${FAR_GROUND.z.toFixed(1)})) / ${FAR_GROUND.span.toFixed(1)} + 0.5);
        float broad = fbm3(vec3(vSWP.xz * 0.21, 3.0)) - 0.5, ragged = fbm3(vec3(vSWP.xz * 1.15, 1.0)) - 0.5, fine = n3(vec3(vSWP.xz * 9.0, 2.0)) - 0.5;
        vec3 soil = texture2D(tEarth, vSWP.xz * 0.42).rgb, coarse = texture2D(tEarth, vSWP.zx * 0.11 + 0.3).rgb;
        soil = mix(soil, coarse * dot(soil, vec3(0.33)) / max(dot(coarse, vec3(0.33)), 0.02), 0.35) * (0.85 + 0.3 * dot(coarse, vec3(0.33)) / 0.12);
        float lump = dot(soil, vec3(0.33));
        // dust between the plants of the dry ridge
        float dust = smoothstep(0.56, 0.95, on.b * 0.72 + broad * 1.6 + ragged * 0.7) * smoothstep(0.02, 0.3, on.b) * 0.8;
        diffuseColor.rgb = mix(diffuseColor.rgb, soil * vec3(1.45, 1.6, 1.85), dust);
        // needles, cones and twigs under the pines
        float bed = smoothstep(0.3, 0.62, on.g * 0.9 + broad * 0.7 + ragged * 0.4) * smoothstep(0.02, 0.3, on.g) * 0.92;
        vec3 fallen = texture2D(tNeedles, vSWP.xz * 0.36).rgb * 0.75 + texture2D(tNeedles, vSWP.zx * 0.14 + 0.21).rgb * 0.25;
        diffuseColor.rgb = mix(diffuseColor.rgb, fallen * vec3(0.62, 0.6, 0.55), bed);
        // wet earth at the water's edge
        float wet = smoothstep(0.25, 0.8, on.a + ragged * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, soil * vec3(0.5, 0.52, 0.5), wet);
        // a path: trodden pale in the middle, crumbling into the grass on either side
        float away = on.r * 4.0 - 1.0 + ragged * 0.95 + broad * 0.5 + fine * 0.16, worn = 1.0 - smoothstep(-0.16, 0.16, away);
        diffuseColor.rgb = mix(diffuseColor.rgb, soil * mix(vec3(0.85, 0.8, 0.74), vec3(1.5, 1.5, 1.48), smoothstep(0.1, -0.75, away)), worn);
        bumpH = mix(bumpH, lump * 0.06, max(max(worn, dust), wet)); bumpH = mix(bumpH, dot(fallen, vec3(0.33)) * 0.05, bed * (1.0 - worn));
        bumpH += -0.03 * worn * smoothstep(0.16, -0.5, away); // feet have lowered it a little
      }
      #include <roughnessmap_fragment>`);
  };
  mat.customProgramCacheKey = () => key + "|land";
  const m = new THREE.Mesh(geo, groundLit(mat, FAR_GROUND));
  m.receiveShadow = true; m.userData.area = FAR_GROUND.name;
  return m;
}
